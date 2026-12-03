// Browser check of the parts catalogue on phone-sized screens (real Chromium, touch emulation, WebGL through SwiftShader).
// Usage: npm run test:e2e:phone   (E2E_SHOTS=dir keeps a screenshot of each screen; PLAYWRIGHT_MODULE uses a preinstalled Playwright)
// Not in `npm test`: it needs a browser, like the other e2e checks. It checks, on four phone sizes and four screens of the catalogue:
//   - the page does not scroll sideways;
//   - no control of the catalogue's own is cut off at the screen's edge (a strip that scrolls by itself is fine);
//   - every control of the catalogue's own is at least 40 css pixels wide and high to touch (sliders and checkboxes excepted);
//   - each group of view buttons stays on one row;
//   - the page raises no error (a missing favicon is not one).
// The shared Ufuq header is not checked: it is copied unchanged from FlyGACA/UFUQ and not this repository's to change.
// What it cannot do: say how it feels on a real phone, or how fast it is. A software renderer and emulated touch stand in for both.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium, devices } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SHOTS = process.env.E2E_SHOTS;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  if (path.includes('..')) { res.writeHead(400).end(); return; }
  let body; try { body = await readFile(join(ROOT, path)); } catch { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' }).end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/09_book_figures/parts/index.html?lang=en`;

const PHONES = {
  'iPhone SE': devices['iPhone SE'], 'iPhone 13': devices['iPhone 13'], 'Pixel 5': devices['Pixel 5'],
  'Small 320': { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone SE'].userAgent },
};
const SCREENS = {
  list: '', part: '&part=ENGINE.piston_1', 'three-d': '&part=ENGINE.piston_1&view=3d&scope=aircraft', hangar: '&part=ENGINE.piston_1&view=3d&scope=aircraft&setting=hangar',
};

/** Runs in the page. */
function audit() {
  const vw = innerWidth, out = { overflow: document.documentElement.scrollWidth - vw, cut: [], small: [], wrapped: [] };
  const own = (e) => !e.closest('.ufuq-shell');
  const shown = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]') && !e.closest('dialog:not([open])'); };
  const scrollsByItself = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth) return true; } return false; };
  const label = (e) => `${e.id ? `#${e.id} ` : ''}${(e.getAttribute('aria-label') || e.textContent || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 30)}`;
  for (const e of document.querySelectorAll('a[href],button,select,input,summary,textarea,[role=button]')) {
    if (!own(e) || !shown(e)) continue;
    const r = e.getBoundingClientRect(), slider = e.tagName === 'INPUT' && ['range', 'checkbox', 'radio'].includes(e.type);
    if ((r.right > vw + 1 || r.left < -1) && !scrollsByItself(e)) out.cut.push(`${label(e)} [${Math.round(r.left)}..${Math.round(r.right)}] of ${vw}`);
    if ((r.width < 40 || r.height < 40) && !slider && !scrollsByItself(e) && r.top < innerHeight * 3) out.small.push(`${label(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const g of document.querySelectorAll('.parts-tools .ufuq-tabs')) {
    if (!shown(g)) continue;
    const tops = new Set([...g.querySelectorAll('.ufuq-tab')].filter(shown).map((t) => Math.round(t.getBoundingClientRect().top)));
    if (tops.size > 1) out.wrapped.push(label(g.querySelector('.ufuq-tab')));
  }
  return out;
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
try {
  for (const [phone, profile] of Object.entries(PHONES)) for (const [screen, query] of Object.entries(SCREENS)) {
    const ctx = await browser.newContext({ ...profile }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text().slice(0, 120)); });
    await page.goto(base + query, { waitUntil: 'load' });
    if (query.includes('view=3d')) {
      await page.waitForSelector('#d-3d:not([hidden])', { timeout: 90000 });
      await page.waitForFunction(() => /Drag|Click/.test(document.getElementById('d-msg').textContent), null, { timeout: 120000 });
      await page.waitForTimeout(1200);
    } else await page.waitForTimeout(600);
    const r = await page.evaluate(audit), problems = [];
    if (r.overflow > 0) problems.push(`the page scrolls sideways by ${r.overflow}px`);
    for (const k of ['cut', 'small', 'wrapped']) for (const x of r[k]) problems.push(`${{ cut: 'cut off', small: 'too small to touch', wrapped: 'wraps onto two rows' }[k]}: ${x}`);
    for (const e of errors) problems.push(`page error: ${e}`);
    if (SHOTS) { await mkdir(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `${phone.replace(/\W/g, '')}-${screen}.png`) }); }
    console.log(`${problems.length ? 'not ok' : 'ok'} - ${phone}, ${screen}${problems.map((p) => `\n    ${p}`).join('')}`);
    failed += problems.length ? 1 : 0;
    await ctx.close();
  }
} finally { await browser.close(); server.close(); }
console.log(failed ? `\n${failed} screen(s) have problems.` : '\nAll screens pass.');
process.exit(failed ? 1 : 0);
