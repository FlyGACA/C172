#!/usr/bin/env node
// Reads the sheet a native Arabic reader sent back and says what to do with it, before anyone changes a file:
//
//   node 09_book_figures/review/arabic_review_check.mjs returned.csv                    (the report)
//   node 09_book_figures/review/arabic_review_check.mjs returned.csv corrections.csv    (also writes the corrections alone)
//
// The sheet was made from the page on one day; the page may have changed since. For each row this compares what the reviewer saw
// with what the page says now, and sorts the reviewer's corrections into those that are safe to apply (the Arabic draft is still
// what they reviewed), those that are stale (the draft or the English has changed since, so look again), and those on rows the owner
// has fixed (the independence notice, the brand names), which are the owner's decision. Nothing is changed: corrections go into the
// source files by hand, as the sheet's README says. Exit status 1 when anything needs a person to look.
import { readFileSync, writeFileSync } from 'node:fs';
import { collect, lockedNote } from './arabic_review.mjs';

const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const HEADER = ['Where', 'Part id', 'English', 'Arabic (draft)', 'Arabic (reviewer)', 'Comment'];

/** A CSV as spreadsheets write it: quoted cells, doubled quotes, CRLF or LF, an optional UTF-8 mark. */
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some((x) => x !== '')) rows.push(row); }
  return rows;
}

/** @returns {{ area: string, id: string, en: string, ar: string, reviewer: string, comment: string }[]} */
export function readSheet(text) {
  const [head, ...body] = parseCsv(text);
  if (!head || HEADER.some((h, i) => norm(head[i]) !== h)) throw new Error(`Not the review sheet: the columns should be ${HEADER.join(', ')}.`);
  return body.map((r) => ({ area: norm(r[0]), id: norm(r[1]), en: norm(r[2]), ar: norm(r[3]), reviewer: norm(r[4]), comment: norm(r[5]) }));
}

const keyOf = (r) => `${r.area}\u0001${r.id}\u0001${r.en || `ar:${r.ar}`}`;
const idKey = (r) => `${r.area}\u0001${r.id}`;

/**
 * @param {ReturnType<typeof readSheet>} sheet  what came back
 * @param {{ area: string, id?: string, en: string, ar: string }[]} current  the page now (collect())
 */
export function compare(sheet, current) {
  const now = new Map(current.map((r) => [keyOf({ ...r, id: r.id ?? '' }), r]));
  const byId = new Map(current.filter((r) => r.id).map((r) => [idKey({ ...r }), r]));
  const seen = new Set(), out = { safe: [], stale: [], locked: [], gone: [], added: [], reviewed: 0, rows: sheet.length };
  for (const row of sheet) {
    const hit = now.get(keyOf(row)); if (hit) seen.add(keyOf(row));
    const correction = row.reviewer && row.reviewer !== row.ar;
    if (row.reviewer) out.reviewed++;
    if (!hit) {
      const moved = row.id ? byId.get(idKey(row)) : null;      // the same part with other English: the name changed under the reviewer
      if (moved) seen.add(keyOf({ ...moved, id: moved.id }));
      out.gone.push({ ...row, why: moved ? `the English is now "${norm(moved.en)}"` : 'no longer on the page' });
      continue;
    }
    const locked = lockedNote({ en: hit.en }) || (/do not change/i.test(row.comment) ? row.comment : '');
    const changed = norm(hit.ar) !== row.ar;
    if (!correction) continue;
    if (locked) out.locked.push({ ...row, note: locked });
    else if (changed) out.stale.push({ ...row, now: norm(hit.ar), why: 'the Arabic draft has changed since the sheet was made' });
    else out.safe.push(row);
  }
  for (const r of current) if (!seen.has(keyOf({ ...r, id: r.id ?? '' })) && !out.gone.some((g) => g.id && g.id === r.id)) out.added.push(r);
  return out;
}

export function report(result) {
  const line = (r, extra = '') => `  - ${r.area}${r.id ? ` [${r.id}]` : ''}: ${r.en ? `"${r.en}"` : '(Arabic only)'}\n      draft:    ${r.ar}\n      reviewer: ${r.reviewer}${r.comment ? `\n      comment:  ${r.comment}` : ''}${extra}`;
  const out = [`${result.rows} rows came back; ${result.reviewed} have the reviewer's Arabic filled in.`];
  const section = (title, rows, f) => { if (rows.length) out.push('', `${title} (${rows.length})`, ...rows.map(f)); };
  section('Safe to apply: the draft is still what the reviewer saw', result.safe, (r) => line(r));
  section('Stale: the page has changed since the sheet was made; look again before applying', result.stale, (r) => line(r, `\n      now:      ${r.now}`));
  section('Owner-fixed wording with a correction: the owner decides, nothing to apply', result.locked, (r) => line(r, `\n      note:     ${r.note}`));
  section('Rows the page no longer has as they were: any correction on them is stale', result.gone, (r) => `  - ${r.area}${r.id ? ` [${r.id}]` : ''}: "${r.en}" (${r.why})${r.reviewer ? `, with a correction: ${r.reviewer}` : ''}`);
  section('New on the page since the sheet was made: not reviewed yet', result.added, (r) => `  - ${r.area}${r.id ? ` [${r.id}]` : ''}: "${norm(r.en)}" / ${norm(r.ar)}`);
  return out.join('\n');
}

const cell = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
export const correctionsCsv = (result) => '﻿' + [['Status', 'Where', 'Part id', 'English', 'Arabic (draft)', 'Arabic (reviewer)', 'Comment'],
  ...[['safe', result.safe], ['stale', result.stale], ['owner-fixed', result.locked]].flatMap(([s, rows]) => rows.map((r) => [s, r.area, r.id, r.en, r.ar, r.reviewer, r.comment]))]
  .map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

export const needsAPerson = (r) => r.stale.length > 0 || r.locked.length > 0 || r.gone.some((g) => g.reviewer);

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, out] = process.argv.slice(2);
  if (!file) { console.error('Usage: arabic_review_check.mjs returned.csv [corrections.csv]'); process.exit(2); }
  let result;
  try { result = compare(readSheet(readFileSync(file, 'utf8')), collect()); } catch (e) { console.error(e.message); process.exit(2); }
  console.log(report(result));
  if (out) { writeFileSync(out, correctionsCsv(result)); console.log(`\nCorrections written to ${out}.`); }
  process.exit(needsAPerson(result) ? 1 : 0);
}
