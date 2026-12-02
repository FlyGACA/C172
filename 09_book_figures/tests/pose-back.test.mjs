// The way back from Blender: what dump_pose.py measures turns into the catalogue link that made the pose. The measurements here are
// made from the page's own numbers, with turns wrapped to half a revolution as a matrix would give them, so no Blender is needed;
// pose/check_blender.py does the same on the real file. `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { poseToJson, queryOf } from '../pose/pose_to_json.mjs';
import { signatures, solvePose } from '../pose/pose_from_blender.mjs';

const wrap = (r) => ((r + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
/** What dump_pose.py would write for a pose: the page's numbers per part, turns known to half a revolution and rounded to six decimals. */
function measure(query) {
  const j = poseToJson(queryOf(query)), parts = {};
  for (const kind of ['hinge', 'spin', 'move']) for (const [id, v] of Object.entries(j[kind])) {
    const x = kind === 'spin' ? wrap(v) : v;
    (parts[id] ??= {})[kind] = Array.isArray(x) ? x.map((y) => Math.round(y * 1e6) / 1e6) : Math.round(x * 1e6) / 1e6;
  }
  return { parts };
}
const back = (query) => solvePose(measure(query));
const sorted = (q) => q.replace(/^pose=/, '').split(',').filter(Boolean).sort();

test('every control that can be read back is read back, at both ends and in the middle', () => {
  const sigs = signatures();
  assert.ok(sigs.length >= 28, `${sigs.length} controls have a part that tells them`);
  for (const { control: c } of sigs) {
    // a full cycle of the engine (crank 720) puts every part back where it started: it cannot be told from rest, see below
    const vals = c.toggle ? [1, -1] : [c.min, c.max, (c.min + c.max) / 2].filter((v) => v !== (c.home ?? 0) && !(c.key === 'crank' && v === 720));
    for (const v of vals) {
      const k = 10 ** (String(c.step).split('.')[1] || '').length, w = Math.round(v * k) / k;
      assert.deepEqual(sorted(back(`pose=${c.key}:${w}`).query), [`${c.key}:${w}`], `${c.key} at ${w}`);
    }
  }
});

test('a posed aircraft gives back its link, however many controls are set', () => {
  for (const q of ['pose=flaps:30,doorL:1', 'pose=elevator:-0.6,aileron:-1,rudder:0.5,trim:0.3,flaps:25,doorR:0.5,baggage:1,cowl:0.7',
    'pose=crank:200,throttle:0.4,mixture:0.9,ignition:1,fuelSel:-1,swBat:1,swNav:-1,swStrobe:1']) {
    const r = back(q);
    assert.deepEqual(sorted(r.query), sorted(q), q);
    assert.deepEqual(r.unexplained, [], 'every measured part is explained');
  }
});

test('the crank is read over its whole range, though a matrix only holds half a turn', () => {
  for (const crank of [1, 90, 179, 181, 200, 359, 360, 361, 540, 719]) assert.deepEqual(sorted(back(`pose=crank:${crank}`).query), [`crank:${crank}`], `crank ${crank}`);
});

test('a whole cycle of the engine looks like rest, because every part is back where it started', () => {
  assert.equal(back('pose=crank:720').query, '');
});

test('a part that no control explains is listed and does not change the link', () => {
  const m = measure('pose=flaps:30');
  m.parts['AIRFRAME.door_handle_L'] = { hinge: 12.5 };       // moved by hand in Blender
  m.parts['PANEL.ASI.needle_ASI'] = { spin: 1.1 };             // instrument needles are not read back
  const r = solvePose(m);
  assert.deepEqual(sorted(r.query), ['flaps:30']);
  assert.deepEqual(r.unexplained.sort(), ['AIRFRAME.door_handle_L', 'PANEL.ASI.needle_ASI']);
});

test('nothing moved gives no link, and noise inside the file’s own rounding is not a pose', () => {
  assert.equal(solvePose({ parts: {} }).query, '');
  assert.equal(solvePose({ parts: { 'WING_L.flap': { hinge: 0.02 } } }).query, '');
});

test('the command line prints the query, or adds it to a link', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pose-back-')), file = join(dir, 'measured.json');
  try {
    writeFileSync(file, JSON.stringify(measure('pose=flaps:30,doorL:1')));
    const run = (...a) => spawnSync('node', [fileURLToPath(new URL('../pose/pose_from_blender.mjs', import.meta.url)), ...a], { encoding: 'utf8' });
    const plain = run(file);
    assert.equal(plain.status, 0);
    assert.deepEqual(sorted(plain.stdout.trim()), ['doorL:1', 'flaps:30']);
    const link = new URL(run(file, 'https://example.test/09_book_figures/parts/index.html?part=AIRFRAME.fuselage&view=3d&scope=aircraft').stdout.trim());
    assert.equal(link.searchParams.get('part'), 'AIRFRAME.fuselage');
    assert.deepEqual(sorted(link.searchParams.get('pose')), ['doorL:1', 'flaps:30']);
    assert.equal(run().status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('dump_pose.py is valid Python and writes what the solver reads', async () => {
  const { readFileSync } = await import('node:fs');
  const py = readFileSync(fileURLToPath(new URL('../pose/dump_pose.py', import.meta.url)), 'utf8');
  for (const key of ['"parts"', '"hinge"', '"spin"', '"move"']) assert.ok(py.includes(key) || py.includes(key.replace(/"/g, "'")) || py.includes(key.slice(1, -1)), `writes ${key}`);
  const r = spawnSync('python3', ['-c', 'import ast,sys;ast.parse(open(sys.argv[1]).read())', fileURLToPath(new URL('../pose/dump_pose.py', import.meta.url))]);
  assert.equal(r.status, 0);
});
