"""Checks apply_pose.py against the real Blender file, with Blender's Python module (`pip install bpy`, Python 3.11 to 3.13).

    python3 09_book_figures/pose/check_blender.py

It opens ../../08_realistic_digital_twin/models/C172N_realistic.blend once for every case (about four seconds each), applies a
pose made by pose_to_json.mjs, and measures where the geometry went. Prints OK or WRONG for each and exits 1 on any WRONG.
Without `bpy` it says so and exits 0: `npm test` does not need Blender.
"""
import importlib.util, json, math, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(HERE, "..", "..", "08_realistic_digital_twin", "models", "C172N_realistic.blend")
try:
    import bpy
    from mathutils import Vector
except ImportError:
    print("bpy is not installed: nothing checked (pip install bpy).")
    sys.exit(0)

spec = importlib.util.spec_from_file_location("apply_pose", os.path.join(HERE, "apply_pose.py"))
ap = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ap)


def pose_json(query, *flags):
    out = subprocess.run(["node", os.path.join(HERE, "pose_to_json.mjs"), *flags, query], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def load():
    bpy.ops.wm.open_mainfile(filepath=BLEND)


def verts(ob):
    bpy.context.view_layer.update()
    return [ob.matrix_world @ v.co for v in ob.data.vertices]


def centre(ob):
    vs = verts(ob)
    return sum(vs, Vector()) / len(vs)


failures = 0


def report(ok, text):
    global failures
    failures += 0 if ok else 1
    print(("OK    " if ok else "WRONG ") + text)


# Blender: +X left wing, -Y forward (so aft is +Y), +Z up. The trailing edge is the vertex furthest aft.
hinges = [
    ("EMPENNAGE.elevator", "pose=elevator:1", "z", +1, "elevator up: trailing edge rises"),
    ("WING_L.aileron", "pose=aileron:1", "z", +1, "left aileron up"),
    ("WING_R.aileron", "pose=aileron:1", "z", -1, "right aileron down"),
    ("EMPENNAGE.rudder", "pose=rudder:1", "x", -1, "rudder to the right (-X is the right wing)"),
    ("WING_L.flap", "pose=flaps:40", "z", -1, "left flap down"),
    ("WING_R.flap", "pose=flaps:40", "z", -1, "right flap down"),
]
for oid, query, axis, sign, what in hinges:
    load()
    ob = bpy.data.objects[oid]
    before = max(verts(ob), key=lambda v: v.y)
    _, problems = ap.apply(pose_json(query))
    after = max(verts(ob), key=lambda v: v.y)
    d = getattr(after, axis) - getattr(before, axis)
    report(d * sign > 0.01 and not problems, f"{oid} {query}: trailing edge {axis} {d:+.3f} m, {what}")

load()
door = bpy.data.objects["AIRFRAME.door_L"]
c0 = centre(door)
ap.apply(pose_json("pose=doorL:1"))
report((centre(door) - c0).length > 0.2, f"door_L swings open ({(centre(door) - c0).length:.2f} m)")

load()
piston = bpy.data.objects["ENGINE.piston_1"]
p0 = piston.matrix_world.translation.copy()
ap.apply(pose_json("pose=crank:180"))
stroke = (piston.matrix_world.translation - p0).length
report(abs(stroke - 0.0984) < 0.005, f"piston_1 slides one stroke ({stroke:.4f} m, the catalogue gives 0.0984)")

load()
knob = bpy.data.objects["PANEL.throttle"]
k0 = knob.matrix_world.translation.copy()
ap.apply(pose_json("pose=throttle:1"))
k = knob.matrix_world.translation - k0
report(k.y > 0.08 and abs(k.x) < 0.005, f"throttle knob comes toward the pilot ({k.y:+.3f} m aft, +Y)")

load()
needle = bpy.data.objects["PANEL.ASI.needle_ASI"]
m0 = needle.matrix_world.to_3x3()
ap.apply(pose_json("pose=asi:120"))
turn = math.degrees((needle.matrix_world.to_3x3() @ m0.inverted()).to_quaternion().angle)
report(abs(turn - 140) < 1 or abs(turn - 220) < 1, f"ASI needle turns for 120 kt ({turn:.0f} degrees; 220 one way is 140 the other)")

load()
count, problems = ap.apply(pose_json("", "--scene", "takeoff"))
report(count > 0 and not problems, f"takeoff scene applied to {count} parts, problems: {problems}")

# The way back: pose the aircraft with apply_pose.py, measure it against the pristine file with dump_pose.py, and ask
# pose_from_blender.mjs which controls that was. The link that comes out must be the link that went in.
spec = importlib.util.spec_from_file_location("dump_pose", os.path.join(HERE, "dump_pose.py"))
dp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dp)


def solve(measured):
    path = os.path.join(os.environ.get("TMPDIR", "/tmp"), "check_blender_measured.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"parts": measured}, f)
    out = subprocess.run(["node", os.path.join(HERE, "pose_from_blender.mjs"), path], capture_output=True, text=True, check=True)
    os.remove(path)
    return out.stdout.strip().removeprefix("pose="), out.stderr


def pairs(query):
    return sorted(query.split(",")) if query else []


for query in ("pose=flaps:30,doorL:1", "pose=elevator:-0.6,aileron:-1,rudder:0.5,trim:0.3,flaps:25,doorR:0.5,baggage:1,cowl:0.7",
              "pose=crank:200,throttle:0.4,mixture:0.9,ignition:1,fuelSel:-1,swBat:1,swNav:-1,swStrobe:1"):
    load()
    rest = dp.read_rest(os.path.abspath(dp.PRISTINE))
    before = dp.measure(rest)
    ap.apply(pose_json(query))
    measured = dp.measure(rest)
    got, note = solve(measured)
    report(not before and pairs(got) == pairs(query.removeprefix("pose=")), f"round trip {query.removeprefix('pose=')} -> {got or '(nothing)'} | {note.strip().splitlines()[-1] if note.strip() else ''}")

sys.exit(1 if failures else 0)
