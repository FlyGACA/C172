#!/usr/bin/env node
// Turns a pose from the parts catalogue (a link, or just its query) into a JSON file that apply_pose.py applies to the Blender
// file. The numbers are the catalogue's own (parts/motions.js), so the Blender pose and the one on the page cannot drift apart.
//
//   node 09_book_figures/pose/pose_to_json.mjs "https://c172.flygaca.com/09_book_figures/parts/index.html?part=AIRFRAME.fuselage&view=3d&scope=aircraft&pose=flaps:30,doorL:1,crank:90" pose.json
//   node 09_book_figures/pose/pose_to_json.mjs "pose=flaps:30,doorL:1" > pose.json        (no file name: the JSON is printed)
//   node 09_book_figures/pose/pose_to_json.mjs --scene takeoff pose.json                   (one of the catalogue's scenes)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTROLS, SCENES, pose, rest, setScales } from '../parts/motions.js';
import { parsePose } from '../parts/link.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const catalogue = JSON.parse(readFileSync(here('../parts/parts.json'), 'utf8')).parts;
setScales(JSON.parse(readFileSync(here('../../08_realistic_digital_twin/data/instruments.json'), 'utf8')).instruments);

/** The query of a link or of a bare "a=b&c=d" string. */
export function queryOf(text) {
  const q = text.includes('?') ? text.slice(text.indexOf('?') + 1).split('#')[0] : text.replace(/^[?#]/, '');
  return new URLSearchParams(q);
}

/** Every catalogue part, by the name a pose uses, to the whole entry (a part drawn together with others moves them too). */
const entries = new Map();
for (const p of catalogue) for (const m of p.more) entries.set(m[0], p);
for (const p of catalogue) entries.set(p.id, p);

/** @returns {{ version: number, hinge: object, spin: object, move: object, shifts: object[], rejected: object[], source: string }} */
export function poseToJson(params, scene) {
  const read = parsePose(params, CONTROLS, (id) => entries.has(id));
  const values = { ...rest(), ...(scene ? SCENES.find((s) => s.key === scene)?.set : {}), ...read.values };
  values.inst = CONTROLS.some((c) => c.group === 'instruments' && c.key in { ...(scene ? SCENES.find((s) => s.key === scene)?.set : {}), ...read.values }) ? 1 : 0;
  const p = pose(values), nonzero = (v) => [].concat(v).some((x) => Math.abs(x) > 1e-9);
  const pick = (m) => Object.fromEntries([...m].filter(([, v]) => nonzero(v)));
  const shifts = read.shifts.map((s) => { const e = entries.get(s.piece); return { ids: [e.id, ...e.more.map((m) => m[0])], x: s.x, y: s.y, z: s.z }; });
  return { version: 1, frame: 'glTF (+Y up, +Z forward, +X to the left wing); metres, degrees for hinge, radians for spin', hinge: pick(p.hinge), spin: pick(p.spin), move: pick(p.move), shifts, rejected: read.rejected, scene: scene ?? null };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2); let scene = null;
  const at = args.indexOf('--scene'); if (at >= 0) { scene = args[at + 1]; args.splice(at, 2); if (!SCENES.some((s) => s.key === scene)) { console.error(`No scene "${scene}". The scenes are: ${SCENES.map((s) => s.key).join(', ')}`); process.exit(2); } }
  const [text = '', out] = args;
  if (!text && !scene) { console.error('Usage: pose_to_json.mjs "<catalogue link or query>" [out.json]   or   --scene <name> [out.json]'); process.exit(2); }
  const json = poseToJson(queryOf(scene && !text.includes('=') ? '' : text), scene), body = JSON.stringify(json, null, 1) + '\n';
  if (json.rejected.length) console.error('Left out: ' + json.rejected.map((r) => `${r.key} ${r.value} (${r.reason})`).join('; '));
  if (out) { writeFileSync(out, body); console.error(`Wrote ${out}: ${Object.keys(json.hinge).length} hinged, ${Object.keys(json.spin).length} turned, ${Object.keys(json.move).length} shifted parts, ${json.shifts.length} dragged.`); } else process.stdout.write(body);
}
