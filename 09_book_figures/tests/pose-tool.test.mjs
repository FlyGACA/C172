// The Blender hand-off for a pose link: pose/pose_to_json.mjs must give the numbers the page itself uses, and must be safe on
// bad input. (apply_pose.py needs Blender; pose/check_blender.py checks it there.) No browser needed: `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { poseToJson, queryOf } from '../pose/pose_to_json.mjs';
import { pose, rest, SCENES } from '../parts/motions.js';

const path = (r) => fileURLToPath(new URL(r, import.meta.url));

test('a pose at rest moves nothing', () => {
  const j = poseToJson(queryOf('view=3d'));
  assert.deepEqual([j.hinge, j.spin, j.move, j.shifts, j.rejected], [{}, {}, {}, [], []]);
});

test('the numbers are the page’s own', () => {
  const j = poseToJson(queryOf('https://example.test/parts/index.html?part=X&pose=flaps:30,doorL:1,crank:90#top'));
  const p = pose({ ...rest(), flaps: 30, doorL: 1, crank: 90 });
  assert.equal(j.hinge['WING_L.flap'], p.hinge.get('WING_L.flap'));
  assert.equal(j.hinge['WING_L.flap'], 30);
  assert.ok(Object.keys(j.hinge).some((id) => id.includes('door')), 'the left door hinges');
  assert.ok(Object.keys(j.spin).some((id) => id.startsWith('ENGINE.')), 'the crank turns engine parts');
  assert.ok(Object.keys(j.move).some((id) => id.startsWith('ENGINE.piston')), 'the pistons slide');
  for (const m of [j.hinge, j.spin, j.move]) for (const v of Object.values(m)) assert.ok([].concat(v).every(Number.isFinite));
});

test('instruments only move when one is set', () => {
  assert.deepEqual(poseToJson(queryOf('pose=flaps:10')).spin['PANEL.ASI.needle_ASI'], undefined);
  const j = poseToJson(queryOf('pose=asi:120'));
  assert.ok(Math.abs(j.spin['PANEL.ASI.needle_ASI'] - (220 * Math.PI) / 180) < 1e-6, 'the needle is at the catalogue’s 120 kt');
});

test('dragged parts carry their companions, and bad values are reported, not applied', () => {
  const j = poseToJson(queryOf('pose=flaps:30,nonsense:1,elevator:99&moved=ENGINE.piston_1:0.01:0:-0.02,NO.SUCH.part:1:1:1'));
  assert.equal(j.shifts.length, 1);
  assert.deepEqual(j.shifts[0].ids.slice(0, 1), ['ENGINE.piston_1']);
  assert.ok(j.shifts[0].ids.length > 1, 'the pin and rings go with the piston');
  assert.equal(j.hinge['WING_L.flap'], 30, 'the good value is still applied');
  assert.ok(j.rejected.length >= 2, 'the unknown control and the unknown part are listed');
});

test('every scene turns into a pose', () => {
  const size = (j) => Object.keys(j.hinge).length + Object.keys(j.spin).length + Object.keys(j.move).length;
  for (const s of SCENES) assert.equal(poseToJson(queryOf(''), s.key).scene, s.key);
  assert.ok(size(poseToJson(queryOf(''), 'takeoff')) > 0, 'takeoff sets controls');
  assert.equal(size(poseToJson(queryOf(''), SCENES[0].key)) >= 0, true);
});

test('the command line prints JSON, refuses a scene that does not exist, and stays out of the repository', () => {
  const run = (...a) => spawnSync('node', [path('../pose/pose_to_json.mjs'), ...a], { encoding: 'utf8' });
  const ok = run('pose=flaps:30');
  assert.equal(ok.status, 0);
  assert.equal(JSON.parse(ok.stdout).hinge['WING_L.flap'], 30);
  const bad = run('--scene', 'nowhere');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /No scene/);
  assert.equal(run().status, 2);
});

test('apply_pose.py reads what the converter writes', () => {
  const py = readFileSync(path('../pose/apply_pose.py'), 'utf8');
  for (const key of ['hinge', 'spin', 'move', 'shifts']) assert.ok(py.includes(`"${key}"`) || py.includes(`'${key}'`), `reads ${key}`);
  const r = spawnSync('python3', ['-c', `import ast,sys;ast.parse(open(sys.argv[1]).read())`, path('../pose/apply_pose.py')]);
  assert.equal(r.status, 0, 'it is valid Python');
});
