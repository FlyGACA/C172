// The phone layout of the catalogue's view buttons, guarded without a browser; `npm run test:e2e:phone` checks the real thing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const css = read('../parts/parts.css');

/** The text of every @media block that starts with the given condition, braces matched. */
function blocks(source, condition) {
  const out = []; let at = source.indexOf(`@media ${condition}`);
  while (at >= 0) {
    let depth = 0, i = source.indexOf('{', at);
    const start = i + 1;
    for (; i < source.length; i++) { if (source[i] === '{') depth++; else if (source[i] === '}' && --depth === 0) break; }
    out.push(source.slice(start, i)); at = source.indexOf(`@media ${condition}`, i);
  }
  return out;
}

test('on a phone each group of view buttons stays on one row, its buttons sharing the width', () => {
  const rule = blocks(css, '(max-width: 40rem)').find((b) => b.includes('.parts-tools .ufuq-tabs'));
  assert.ok(rule, 'a phone rule for the view button groups');
  assert.match(rule, /\.parts-tools \.ufuq-tabs\s*\{[^}]*flex-wrap:\s*nowrap/);
  assert.match(rule, /\.ufuq-tab\s*\{[^}]*flex:\s*1 1 0/);
  assert.match(rule, /\.ufuq-tab\s*\{[^}]*min-inline-size:\s*0/, 'the buttons may shrink below their text');
});

test('the rule follows the stylesheet rules: tokens and logical properties only', () => {
  const rule = blocks(css, '(max-width: 40rem)').find((b) => b.includes('.parts-tools .ufuq-tabs'));
  assert.doesNotMatch(rule, /#[0-9a-f]{3,8}\b|\brgb\(|!important/i, 'no literal colour, no !important');
  assert.doesNotMatch(rule, /(^|[;{\s])(width|height|left|right|margin-left|margin-right|padding-left|padding-right)\s*:/, 'logical properties only');
});

test('the phone check is wired up and is not part of the unit tests', () => {
  const pkg = JSON.parse(read('../../package.json'));
  assert.equal(pkg.scripts['test:e2e:phone'], 'node 09_book_figures/tests/phone.e2e.mjs');
  assert.ok(!pkg.scripts.test.includes('.e2e.'), 'it needs a browser');
  const e2e = read('./phone.e2e.mjs');
  for (const phone of ['iPhone SE', 'iPhone 13', 'Pixel 5', 'Small 320']) assert.ok(e2e.includes(phone), phone);
  for (const screen of ['list', 'part', 'three-d', 'hangar']) assert.ok(e2e.includes(`'${screen}'`) || e2e.includes(` ${screen}:`), screen);
});
