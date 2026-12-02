#!/usr/bin/env node
// Turns what dump_pose.py measured in Blender back into a catalogue link: which controls, set how far, give this aircraft.
//
//   node 09_book_figures/pose/pose_from_blender.mjs measured.json                       (prints the pose= query)
//   node 09_book_figures/pose/pose_from_blender.mjs measured.json "https://c172.flygaca.com/09_book_figures/parts/index.html?part=AIRFRAME.fuselage&view=3d&scope=aircraft"
//                                                                                        (adds it to a link of yours)
// The controls are the catalogue's own (parts/motions.js), so what is solved here is what the page would do with the link. A part that
// no control explains (one you moved by hand, a part dragged out of place, an instrument needle) is listed and left out.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTROLS, pose, rest } from '../parts/motions.js';
import { posePairs } from '../parts/link.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const DEG_TOL = 0.3, RAD_TOL = 0.006, M_TOL = 0.002;     // how closely the solved pose must reproduce a measured part
const solvable = CONTROLS.filter((c) => c.group !== 'instruments' && c.group !== 'trainer' && c.group !== 'scene');
const decimals = (step) => (String(step).split('.')[1] || '').length;
const response = (p) => ({ hinge: p.hinge, spin: p.spin, move: p.move });
const at = (control, v) => response(pose({ ...rest(), [control.key]: v }));
const size = (x) => (Array.isArray(x) ? Math.hypot(...x) : Math.abs(x));
const unitsOf = (x, v) => (Array.isArray(x) ? x.map((y) => y / v) : x / v);

/**
 * For each control the part that tells how far it is set: a part that only this control moves, the one that moves most. `pos` and
 * `neg` are the part's response per unit of the control, above and below its resting value (the elevator is not the same both ways).
 */
export function signatures() {
  const probes = new Map();
  for (const c of solvable) {
    const hi = c.max - (c.home ?? 0), lo = c.min - (c.home ?? 0);
    probes.set(c.key, { hi: hi ? at(c, c.max) : null, lo: lo ? at(c, c.min) : null, hiV: hi, loV: lo });
  }
  const movedBy = new Map();     // part -> controls that move it
  for (const [key, p] of probes) for (const r of [p.hi, p.lo]) for (const kind of ['hinge', 'spin', 'move']) for (const [id, x] of r?.[kind] ?? []) {
    if (size(x) > 1e-9) { const k = `${kind}:${id}`; if (!movedBy.has(k)) movedBy.set(k, new Set()); movedBy.get(k).add(key); }
  }
  const out = [];
  for (const c of solvable) {
    const p = probes.get(c.key), best = { score: 0 };
    for (const kind of ['hinge', 'spin', 'move']) for (const [id, x] of p.hi?.[kind] ?? p.lo?.[kind] ?? []) {
      if ((movedBy.get(`${kind}:${id}`)?.size ?? 0) !== 1 || size(x) < 1e-9) continue;
      const bias = kind === 'move' ? 0.5 : 1;                                   // a turn tells more than a slide
      const score = bias * size(x) / (kind === 'hinge' ? 10 : kind === 'spin' ? 0.2 : 0.02);
      if (score > best.score) Object.assign(best, { score, kind, id });
    }
    if (!best.kind) continue;
    const side = (r, v) => (r && v ? unitsOf(r[best.kind].get(best.id), v) : null);
    out.push({ control: c, kind: best.kind, id: best.id, pos: side(p.hi, p.hiV), neg: side(p.lo, p.loV) });
  }
  return out;
}

/** How far apart two readings of one part are. A turn is only known up to whole revolutions, so spins are compared that way. */
const distance = (kind, a, b) => {
  if (Array.isArray(a)) return Math.hypot(...a.map((x, i) => x - b[i]));
  const d = Math.abs(a - b);
  return kind === 'spin' ? Math.abs(((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) : d;
};
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

/** @returns {{ values: Record<string, number>, pairs: string[][], query: string, explained: string[], unexplained: string[] }} */
export function solvePose(measured) {
  const parts = measured.parts ?? {}, values = {};
  for (const s of signatures()) {
    const m = parts[s.id]?.[s.kind]; if (m === undefined) continue;
    const c = s.control, home = c.home ?? 0;
    // along the response the part shows per unit: the sign of the measurement says which side of rest the control is on
    const along = (u) => (Array.isArray(u) ? dot(m, u) / dot(u, u) : m / u);
    const sides = [s.pos && [along(s.pos), 1], s.neg && [along(s.neg), -1]].filter(Boolean);
    const unit = s.pos ?? s.neg, scalar = !Array.isArray(unit);
    // A turn of more than half a revolution cannot be told from the matrix (200 degrees looks like -160): try every whole turn that
    // fits the control's range and keep the value the other measured parts agree with (the camshaft turns at half speed).
    const turn = s.kind === 'spin' && scalar ? (2 * Math.PI) / Math.abs(unit) : 0;
    const options = [];
    for (const [w0, side] of sides) for (let k = turn ? -8 : 0; k <= (turn ? 8 : 0); k++) {
      const r = 10 ** decimals(c.step), w = Math.round((home + w0 + k * turn) * r) / r;   // the file keeps six decimals: -1.0000004 is -1
      if (w >= c.min - 1e-9 && w <= c.max + 1e-9 && (turn || w0 * side > 0)) options.push(w);
    }
    if (!options.length) continue;
    const miss = (w) => {
      const q = pose({ ...rest(), ...values, [c.key]: w }); let e = 0;
      for (const [id, mm] of Object.entries(parts)) for (const kind of ['hinge', 'spin', 'move']) {
        const got = q[kind].get(id); if (mm[kind] === undefined || got === undefined) continue;
        e += distance(kind, got, mm[kind]) / { hinge: DEG_TOL, spin: RAD_TOL, move: M_TOL }[kind];
      }
      return e;
    };
    let v = options.reduce((best, w) => (miss(w) < miss(best) ? w : best), options[0]);
    v = Math.min(c.max, Math.max(c.min, v));
    if (c.toggle) v = v >= 0 ? 1 : -1;
    const k = 10 ** decimals(c.step); v = Math.round(v * k) / k;
    if (v !== home) values[c.key] = v;
  }
  // Does the pose that was solved give back what was measured? A part is explained when one of its measurements matches; a part can
  // be read as a hinge and as a spin, and only the reading that belongs to it will fit. Whatever does not fit is listed.
  const solved = pose({ ...rest(), ...values }), tol = { hinge: DEG_TOL, spin: RAD_TOL, move: M_TOL };
  const explained = [], unexplained = [];
  for (const [id, m] of Object.entries(parts)) {
    const fits = ['hinge', 'spin', 'move'].some((kind) => m[kind] !== undefined && solved[kind].has(id) && distance(kind, m[kind], solved[kind].get(id)) <= tol[kind]);
    (fits ? explained : unexplained).push(id);
  }
  const pairs = posePairs({ ...rest(), ...values }, CONTROLS);
  return { values, pairs, query: new URLSearchParams(pairs).toString().replace(/%3A/g, ':').replace(/%2C/g, ','), explained, unexplained };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, base] = process.argv.slice(2);
  if (!file) { console.error('Usage: pose_from_blender.mjs measured.json [catalogue link to add the pose to]'); process.exit(2); }
  const r = solvePose(JSON.parse(readFileSync(file, 'utf8')));
  if (r.unexplained.length) console.error(`Not explained by any control (left out), ${r.unexplained.length}: ${r.unexplained.slice(0, 12).join(', ')}${r.unexplained.length > 12 ? ', ...' : ''}`);
  console.error(`${Object.keys(r.values).length} control(s) set; ${r.explained.length} measured parts explained.`);
  if (!base) console.log(r.query || '(nothing is off its resting position)');
  else { const u = new URL(base); for (const [k, v] of r.pairs) u.searchParams.set(k, v); console.log(u.toString().replace(/%3A/g, ':').replace(/%2C/g, ',')); }
}
