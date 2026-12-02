#!/usr/bin/env node
// A sheet for a native Arabic reader to review the parts catalogue's Arabic, one row for each English/Arabic pair a reader sees:
//
//   node 09_book_figures/review/arabic_review.mjs arabic-review.csv        (opens in Excel or Google Sheets; UTF-8)
//   node 09_book_figures/review/arabic_review.mjs                          (prints the counts only)
//
// It reads the same files the page is built from, so it cannot drift: the part names (parts.json), the page (index.html) and the
// strings in the scripts. Columns: where it is, the English, the Arabic draft, and two for the reviewer (the Arabic they would write,
// and a comment). Nothing here changes the Arabic: corrections go back into the source files by hand, then the sheet is made again.
// The Arabic is a draft until a native reader has reviewed it (CLAUDE.md); the part and system names come from the Phase 8
// viewer's strings where it has them, so a correction to those belongs in 08_realistic_digital_twin/js/i18n.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(here(p), 'utf8');
const ARABIC = /[؀-ۿ]/;
const STR = String.raw`'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|\x60(?:[^\x60\\]|\\.)*\x60`;
const unquote = (s) => s.slice(1, -1).replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
const clean = (s) => s.replace(/\s+/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

/** The scripts whose strings a reader sees, with a name for the sheet. */
export const SCRIPTS = [
  ['parts.js', 'Page (parts.js)'], ['motions.js', 'Controls (motions.js)'], ['trainer.js', 'Trainer (trainer.js)'],
  ['quiz.js', 'Quiz (quiz.js)'], ['names.js', 'System names (names.js)'], ['offline.js', 'Offline copy (offline.js)'], ['link.js', 'Links (link.js)'],
];

/** Every Arabic string literal in a script, to check that none is left off the sheet. */
export const arabicLiterals = (source) => [...source.matchAll(new RegExp(STR, 'g'))].map((m) => unquote(m[0])).filter((s) => ARABIC.test(s));

/** The English/Arabic pairs in a script: `en: '…', ar: '…'`, or two literals side by side where the second is Arabic. */
export function pairsInScript(source, area) {
  const out = [], seen = new Set();
  const add = (en, ar) => { en = clean(en); ar = clean(ar); if (!en || !ARABIC.test(ar) || ARABIC.test(en) || seen.has(`${en}|${ar}`)) return; seen.add(`${en}|${ar}`); out.push({ area, en, ar }); };
  for (const m of source.matchAll(new RegExp(`\\ben:\\s*(${STR})\\s*,\\s*ar:\\s*(${STR})`, 'g'))) add(unquote(m[1]), unquote(m[2]));
  for (const m of source.matchAll(new RegExp(`(${STR})\\s*,\\s*(${STR})`, 'g'))) add(unquote(m[1]), unquote(m[2]));
  return out.concat(leftovers(arabicLiterals(source), out, area));
}

/** What the pairing missed: a label written "English · العربية" in one string, and Arabic with no English beside it. */
function leftovers(strings, found, area) {
  const covered = new Set(found.map((r) => r.ar)), out = [];
  for (const raw of strings) {
    const text = clean(raw);
    if (covered.has(text) || [...covered].some((a) => text === a)) continue;
    const parts = text.split(/\s*·\s*/);
    const split = parts.length === 2 && !ARABIC.test(parts[0]) && ARABIC.test(parts[1]);
    const row = split ? { area, en: parts[0], ar: parts[1] } : { area, en: '', ar: text };
    if (!out.some((r) => r.en === row.en && r.ar === row.ar) && !covered.has(row.ar)) out.push(row);
  }
  return out;
}

/** The pairs in the page: the English and Arabic spans, and labels written "English · العربية". */
export function pairsInPage(html) {
  const out = [], seen = new Set();
  const add = (en, ar, area) => { en = clean(en); ar = clean(ar); if (!en || !ARABIC.test(ar) || seen.has(`${en}|${ar}`)) return; seen.add(`${en}|${ar}`); out.push({ area, en, ar }); };
  for (const m of html.matchAll(/<span class="ufuq-en">([\s\S]*?)<\/span>\s*<span class="ufuq-ar"[^>]*>([\s\S]*?)<\/span>/g)) add(m[1].replace(/<[^>]+>/g, ''), m[2].replace(/<[^>]+>/g, ''), 'Page (index.html)');
  for (const m of html.matchAll(/<p lang="en"[^>]*>([\s\S]*?)<\/p>\s*<p lang="ar"[^>]*>([\s\S]*?)<\/p>/g)) add(m[1].replace(/<[^>]+>/g, ''), m[2].replace(/<[^>]+>/g, ''), 'Page (index.html)');
  for (const m of html.matchAll(/(?:aria-label|placeholder|title|alt)="([^"]*·[^"]*)"/g)) { const [en, ar] = m[1].split(/\s*·\s*/); if (en && ar) add(en, ar, 'Page labels (index.html)'); }
  for (const m of html.matchAll(/<option[^>]*>([^<]*·[^<]*)<\/option>/g)) { const [en, ar] = m[1].split(/\s*·\s*/); if (en && ar) add(en, ar, 'Page labels (index.html)'); }
  const texts = [...html.matchAll(/>([^<]*[\u0600-\u06FF][^<]*)</g)].map((m) => m[1]);
  return out.concat(leftovers(texts, out, 'Page (index.html)'));
}

/** Part names: the catalogue's own list, with the parts drawn together under one entry. */
export function pairsInParts(data) {
  const out = [];
  for (const p of data.parts) {
    out.push({ area: 'Part names (parts.json)', id: p.id, en: p.en, ar: p.ar });
    for (const m of p.more) out.push({ area: 'Part names (parts.json)', id: m[0], en: m[1], ar: m[2] });
  }
  return out;
}

export function collect() {
  const rows = [];
  for (const [file, area] of SCRIPTS) rows.push(...pairsInScript(read(`../parts/${file}`), area));
  rows.push(...pairsInPage(read('../parts/index.html')));
  rows.push(...pairsInParts(JSON.parse(read('../parts/parts.json'))));
  return rows;
}

/** Wording the owner has fixed: a reviewer is told so on the sheet instead of finding out by changing it. */
export function lockedNote(row) {
  if (/not affiliated with GACA/i.test(row.en)) return 'Approved independence notice: word for word, the owner’s wording. Do not change.';
  if (/^(Fly GACA|Captain Adel)\b/i.test(row.en) && row.en.length < 24) return 'Brand name: the Arabic spelling was chosen by the owner. Do not change.';
  return '';
}

const cell = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
export const toCsv = (rows) => '﻿' + [['Where', 'Part id', 'English', 'Arabic (draft)', 'Arabic (reviewer)', 'Comment'], ...rows.map((r) => [r.area, r.id ?? '', r.en, r.ar, '', lockedNote(r)])].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = collect(), by = new Map();
  for (const r of rows) by.set(r.area, (by.get(r.area) ?? 0) + 1);
  const out = process.argv[2];
  if (out) writeFileSync(out, toCsv(rows));
  console.log(`${rows.length} English/Arabic pairs${out ? `, written to ${out}` : ''}:`);
  for (const [a, n] of by) console.log(`  ${String(n).padStart(5)}  ${a}`);
}
