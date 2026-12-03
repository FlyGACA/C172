// What to do with the Arabic review sheet once the reviewer sends it back: safe corrections, stale ones, owner-fixed wording, rows
// that changed or are new. The sheets here are made from the page and edited the way a reviewer or time would. `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect, toCsv } from '../review/arabic_review.mjs';
import { compare, correctionsCsv, needsAPerson, parseCsv, readSheet, report } from '../review/arabic_review_check.mjs';

const HEAD = ['Where', 'Part id', 'English', 'Arabic (draft)', 'Arabic (reviewer)', 'Comment'];
const cell = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const write = (rows) => '﻿' + [HEAD, ...rows.map((r) => [r.area, r.id ?? '', r.en, r.ar, r.reviewer ?? '', r.comment ?? ''])].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
/** The sheet as it went out, as plain rows to edit. */
const sent = () => readSheet(toCsv(collect()));
const pick = (rows, test) => rows.find(test);

test('the sheet as it went out reads back with nothing to do', () => {
  const r = compare(sent(), collect());
  assert.deepEqual([r.safe, r.stale, r.locked, r.gone, r.added].map((x) => x.length), [0, 0, 0, 0, 0]);
  assert.equal(r.rows, collect().length);
  assert.equal(needsAPerson(r), false);
});

test('a CSV is read as a spreadsheet writes it', () => {
  assert.deepEqual(parseCsv('﻿a,"b,c","say ""hi""","x\ny"\r\nd,e,f,g\r\n'), [['a', 'b,c', 'say "hi"', 'x\ny'], ['d', 'e', 'f', 'g']]);
  assert.deepEqual(parseCsv('a,b\nc,d'), [['a', 'b'], ['c', 'd']], 'LF and no final newline');
  assert.deepEqual(parseCsv('a,,c\r\n,,\r\ne,f,g'), [['a', '', 'c'], ['e', 'f', 'g']], 'empty cells stay, a row of nothing goes');
  assert.throws(() => readSheet('x,y\r\n1,2\r\n'), /Not the review sheet/);
});

test('corrections are sorted by whether they can be applied', () => {
  const rows = sent(), now = collect();
  const part = pick(rows, (r) => r.id === 'ENGINE.piston_1');
  const notice = pick(rows, (r) => /Not affiliated with GACA/.test(r.en));
  const drifting = pick(rows, (r) => r.id === 'WING_L.flap');
  const removed = pick(rows, (r) => r.id === 'WING_R.flap');
  const renamed = pick(rows, (r) => r.id === 'PANEL.throttle');
  part.reviewer = 'مكبس الأسطوانة الأولى'; part.comment = 'clearer';
  notice.reviewer = 'نص آخر';
  drifting.ar = 'مسودة قديمة'; drifting.reviewer = 'تصحيح'; // the draft the reviewer saw is not the draft now
  renamed.en = 'Throttle knob, old name'; renamed.reviewer = 'تصحيح ثانٍ';
  const returned = rows.filter((r) => r !== removed);
  const added = rows.length - returned.length;
  const sheet = readSheet(write(returned)), r = compare(sheet, now);
  assert.deepEqual(r.safe.map((x) => x.id), ['ENGINE.piston_1']);
  assert.deepEqual(r.stale.map((x) => x.id), ['WING_L.flap']);
  assert.equal(r.locked.length, 1);
  assert.match(r.locked[0].note, /independence notice|Do not change/);
  assert.ok(r.gone.some((g) => g.id === 'PANEL.throttle' && /English is now/.test(g.why)), 'the changed name is named');
  assert.ok(r.added.some((x) => x.id === 'WING_R.flap'), 'the row that was taken out reads as new');
  assert.equal(added, 1);
  assert.equal(needsAPerson(r), true);
  const text = report(r);
  assert.match(text, /Safe to apply/); assert.match(text, /Stale/); assert.match(text, /Owner-fixed/); assert.match(text, /not reviewed yet/);
});

test('a row with no correction, or the same Arabic back, is not a correction', () => {
  const rows = sent();
  pick(rows, (r) => r.id === 'ENGINE.piston_2').reviewer = pick(rows, (r) => r.id === 'ENGINE.piston_2').ar;
  pick(rows, (r) => r.id === 'ENGINE.piston_3').comment = 'fine as it is';
  const r = compare(readSheet(write(rows)), collect());
  assert.equal(r.reviewed, 1);
  assert.equal(r.safe.length + r.stale.length + r.locked.length, 0);
});

test('the corrections file holds the corrections and their status, nothing else', () => {
  const rows = sent();
  pick(rows, (r) => r.id === 'ENGINE.piston_1').reviewer = 'مكبس';
  const csv = correctionsCsv(compare(readSheet(write(rows)), collect()));
  const out = parseCsv(csv);
  assert.deepEqual(out[0], ['Status', 'Where', 'Part id', 'English', 'Arabic (draft)', 'Arabic (reviewer)', 'Comment']);
  assert.equal(out.length, 2);
  assert.deepEqual([out[1][0], out[1][2], out[1][5]], ['safe', 'ENGINE.piston_1', 'مكبس']);
});

test('the command line reports, writes the corrections and sets the exit status', () => {
  const dir = mkdtempSync(join(tmpdir(), 'review-check-')), run = (...a) => spawnSync('node', [fileURLToPath(new URL('../review/arabic_review_check.mjs', import.meta.url)), ...a], { encoding: 'utf8' });
  try {
    const clean = join(dir, 'clean.csv'); writeFileSync(clean, toCsv(collect()));
    const ok = run(clean); assert.equal(ok.status, 0); assert.match(ok.stdout, /rows came back; 0 have/);
    const rows = sent(); pick(rows, (r) => r.id === 'ENGINE.piston_1').reviewer = 'مكبس';
    pick(rows, (r) => /Not affiliated with GACA/.test(r.en)).reviewer = 'نص آخر';
    const file = join(dir, 'returned.csv'), out = join(dir, 'corrections.csv'); writeFileSync(file, write(rows));
    const r = run(file, out); assert.equal(r.status, 1, 'an owner-fixed row with a correction needs a person');
    assert.match(r.stdout, /Safe to apply: .* \(1\)/);
    assert.equal(parseCsv(readFileSync(out, 'utf8')).length, 3);
    assert.equal(run().status, 2);
    writeFileSync(join(dir, 'other.csv'), 'a,b\n1,2\n'); assert.equal(run(join(dir, 'other.csv')).status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
