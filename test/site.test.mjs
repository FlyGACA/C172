// The site's front door: the root index.html and what it loads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, build, partCount, partNames, phases } from '../scripts/build_site.mjs';
import { PART_NAME } from '../08_realistic_digital_twin/js/deeplink.js';

const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const home = read('index.html');
const data = JSON.parse(read('site/home-data.js').replace(/^[\s\S]*?window\.HOME=/, '').replace(/;\s*$/, ''));

test('site/home-data.js is current', async () => {
  assert.equal(read('site/home-data.js'), await build(), 'run `npm run build:site`');
});

test('the home page opens the Phase 8 aircraft, not an archived phase', () => {
  assert.doesNotMatch(home, /http-equiv="refresh"/i, 'the front door must not redirect');
  assert.match(home, /href="08_realistic_digital_twin\/index\.html"/);
  for (const [, href] of home.matchAll(/class="ufuq-btn ufuq-btn--primary" href="([^"]+)"/g)) assert.ok(href.startsWith('08_realistic_digital_twin/'), `${href} is a primary action that leaves Phase 8`);
});

test('everything the home page loads or links to exists in the repository', () => {
  const refs = [...home.matchAll(/\b(?:href|src)="([^"#]+)"/g)].map((m) => m[1]).filter((r) => !/^https?:/.test(r));
  assert.ok(refs.length > 10);
  for (const ref of refs) {
    assert.ok(!ref.startsWith('..') && !ref.startsWith('/'), `${ref} points outside the site`);
    assert.ok(existsSync(join(ROOT, ref.split('?')[0])), `${ref} does not exist`);
  }
  for (const p of data.phases) if (p.page) assert.ok(existsSync(join(ROOT, p.page)), `${p.page} does not exist`);
});

test('the page carries the notice in both languages and says what the model is not', () => {
  assert.ok(home.includes('Not affiliated with GACA'));
  assert.ok(home.includes('غير تابعة'));
  assert.match(home, /no certified fidelity/);
  assert.match(home, /not a flight training device/);
});

test('facts on the page come from their sources', () => {
  assert.equal(data.parts, partCount(read('08_realistic_digital_twin/docs/06_parts_index.md')));
  assert.ok(data.parts > 0);
  assert.doesNotMatch(home, /\b1,?198\b/, 'the part count is read from the parts index, not typed into the page');
  assert.deepEqual(data.lessons.map((l) => l.id), ['stall_recovery', 'go_around', 'engine_failure_after_takeoff']);
  assert.deepEqual(phases('07 — Kinematic twin (2026-11-06):\n- x\n\n01 — First.\n').map((p) => [p.id, p.title, p.date]), [['07', 'Kinematic twin', '2026-11-06'], ['01', 'First', null]]);
});

test('the hero plate names real parts, read from the parts index', () => {
  const names = partNames(read('08_realistic_digital_twin/docs/06_parts_index.md'));
  assert.equal(names.get('EMPENNAGE.rudder').en, 'Rudder');
  assert.equal(names.get('EMPENNAGE.rudder').ar, 'الدفة');
  assert.equal(data.plate.length, 6, 'the plate calls out six parts; a dropped callout is a change to make on purpose');
  assert.equal(new Set(data.plate.map((c) => c.part)).size, data.plate.length, 'a part is called out once');
  for (const c of data.plate) {
    assert.match(c.part, PART_NAME, `${c.part} is not a name the viewer's ?part= link accepts`);
    const n = names.get(c.part);
    assert.ok(n, `${c.part} is not in the parts index`);
    assert.deepEqual([c.en, c.ar], [n.en, n.ar], `${c.part} is named as the parts index names it`);
    for (const v of [c.x, c.y, c.lx, c.ly]) assert.ok(v >= 0 && v <= 100, `${c.part} is placed outside the picture`);
    assert.ok(c.side === 'left' || c.side === 'right');
    assert.ok(!home.includes(c.en) && !home.includes(c.ar), `${c.en} is read from the parts index, not typed into the page`);
  }
});

test('the home page is one plate and four ways in', () => {
  assert.equal((home.match(/<h1[\s>]/g) || []).length, 1);
  assert.match(home, /<figure class="plate"/, 'the aircraft is shown as a parts plate');
  assert.match(home, /<ol class="plate-parts" id="plate-parts"/, 'the callouts are a list the page fills from site/home-data.js');
  assert.match(home, /<ol class="plate-parts" id="plate-parts" role="list"/, 'the key stays a list for a screen reader although it has no markers');
  assert.doesNotMatch(read('site/site.css'), /\.plate-parts\s*>\s*li\s*\{[^}]*display:\s*contents/, 'a list item with display: contents can drop out of the accessibility tree');
  assert.match(home, /hover \|\| focus/, 'a callout stays marked while it is hovered or focused, whichever ends first');
  assert.match(home, /<img src="site\/hero\.webp"/);
  const ways = [...home.matchAll(/<article class="way"[\s\S]*?<h2[^>]*><span class="ufuq-en">([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(ways, ['The aircraft', 'Fly it', "The pilot's seat", 'Parts and figures']);
  assert.doesNotMatch(home, /ufuq-eyebrow/, 'no label sits above a heading');
  assert.equal((home.match(/ufuq-btn--primary/g) || []).length, 1, 'one primary action: open the aircraft');
});
