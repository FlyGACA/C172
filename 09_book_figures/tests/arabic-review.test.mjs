// The sheet for the native Arabic review must hold every English/Arabic pair of the parts catalogue, so that nothing is left
// unreviewed when the sheet goes out; and the page must not show English with no Arabic beside it. No browser: `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SCRIPTS, arabicLiterals, collect, lockedNote, toCsv } from '../review/arabic_review.mjs';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const rows = collect();

test('every part name is on the sheet, with its id', () => {
  const data = JSON.parse(read('../parts/parts.json')), want = data.parts.length + data.parts.reduce((n, p) => n + p.more.length, 0);
  assert.equal(rows.filter((r) => r.id).length, want);
  assert.ok(rows.find((r) => r.id === 'ENGINE.piston_1'));
});

test('every Arabic string in the page and its scripts is on the sheet', () => {
  const have = rows.map((r) => r.ar), both = rows.map((r) => `${r.en} · ${r.ar}`);
  const onSheet = (t) => have.includes(t) || both.includes(t);
  for (const [file] of SCRIPTS) for (const literal of arabicLiterals(read(`../parts/${file}`))) assert.ok(onSheet(squash(literal)), `${file}: ${literal}`);
  const html = read('../parts/index.html');
  for (const m of html.matchAll(/>([^<]*[؀-ۿ][^<]*)</g)) assert.ok(onSheet(squash(m[1])) || rows.some((r) => squash(m[1]).includes(r.ar)), `index.html: ${m[1]}`);
});

test('the page never shows English without Arabic beside it', () => {
  const html = read('../parts/index.html');
  assert.equal([...html.matchAll(/class="ufuq-en"/g)].length, [...html.matchAll(/class="ufuq-ar"/g)].length, 'each English span has an Arabic span');
  for (const m of html.matchAll(/<span class="ufuq-en">([^<]*)<\/span>/g)) {
    const after = html.slice(m.index + m[0].length).trimStart();
    assert.ok(after.startsWith('<span class="ufuq-ar"'), `English with no Arabic after it: ${m[1]}`);
  }
  for (const r of rows.filter((x) => x.id)) assert.ok(r.en && r.ar, `${r.id} has both names`);
});

test('wording the owner has fixed is marked on the sheet, and nothing else is', () => {
  const locked = rows.filter((r) => lockedNote(r));
  assert.ok(locked.some((r) => /Not affiliated with GACA/.test(r.en)), 'the independence notice');
  assert.ok(locked.some((r) => r.en === 'Fly GACA'), 'the brand name');
  assert.ok(locked.length <= 6, `${locked.length} rows are marked: only notices and brand names`);
});

test('the sheet is a CSV that a spreadsheet opens: UTF-8 with a mark, quoted, one row for each pair', () => {
  const csv = toCsv(rows);
  assert.equal(csv.charCodeAt(0), 0xFEFF);
  assert.ok(csv.startsWith('﻿"Where","Part id","English","Arabic (draft)","Arabic (reviewer)","Comment"'));
  assert.equal(csv.trimEnd().split('\r\n').length, rows.length + 1, 'one line for each row and one for the heading');
  assert.ok(toCsv([{ area: 'x', en: 'say "hi"', ar: 'مرحبا' }]).includes('"say ""hi"""'), 'quotes are doubled');
  assert.ok(rows.length > 1500);
});
