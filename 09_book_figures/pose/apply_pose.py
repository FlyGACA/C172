"""Applies a pose from the Fly GACA parts catalogue to the aircraft in Blender.

Make the pose file first (any machine with Node 20):
    node 09_book_figures/pose/pose_to_json.mjs "<catalogue link, or its pose=... part>" pose.json
    node 09_book_figures/pose/pose_to_json.mjs --scene takeoff pose.json

Then, in Blender with C172N_realistic.blend open, either
  * Scripting workspace > open this file > set POSE_FILE below > Run Script, or
  * from a terminal:  blender C172N_realistic.blend --python apply_pose.py -- pose.json
                      (add  --python-exit-code 1  to see failures; add  -b  and a save step of your own for headless use)

The numbers are the catalogue's own, so this matches the page. What it does and does not do:
  * Hinged and turning parts (ailerons, flaps, doors, yokes, pedals, switches, the engine's crank, rods and cam, the propeller,
    instrument needles) turn about their own origin and axis, which the .blend keeps as custom properties
    (hinge_axis, hinge_sign, spin_axis, spin_sign: the glTF axes the web viewer uses, converted here to Blender's).
  * Pistons, valves, pull knobs, yoke shafts and the cowl are shifted; parts the reader dragged are moved.
  * The lamps and spark plugs that glow on the page are NOT lit: that is a material, not a pose.
Run it on a fresh copy of the file: it moves things and does not remember where they were (File > Revert puts them back).
"""
import math
import re
import sys
import json

import bpy
from mathutils import Matrix, Vector

POSE_FILE = ""     # set this if you run the script from Blender's text editor; from a terminal pass it after "--"

# glTF is +Y up, +Z forward; Blender is +Z up, -Y forward. The exporter turns one into the other, so an axis or a shift
# written in glTF letters is turned back here: glTF (x, y, z) is Blender (x, -z, y).
AXIS = {"x": Vector((1, 0, 0)), "y": Vector((0, 0, 1)), "z": Vector((0, -1, 0))}


def to_blender(v):
    return Vector((v[0], -v[2], v[1]))


def pose_path():
    if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1:
        return sys.argv[sys.argv.index("--") + 1]
    if POSE_FILE:
        return POSE_FILE
    raise SystemExit("No pose file: pass it after '--' or set POSE_FILE at the top of this script.")


def depth(ob):
    d = 0
    while ob.parent:
        ob, d = ob.parent, d + 1
    return d


def parent_rotation(ob):
    """The parent's rotation in the world: what a shift written in the parent's frame is turned by."""
    return ob.parent.matrix_world.to_3x3().normalized() if ob.parent else Matrix.Identity(3)


def turn_about_own_axis(ob, kind, radians):
    axis_name, sign = ob.get(f"{kind}_axis"), ob.get(f"{kind}_sign", 1)
    if axis_name not in AXIS:
        return f"{ob.name}: no {kind}_axis"
    ob.matrix_basis = ob.matrix_basis @ Matrix.Rotation(radians * sign, 4, AXIS[axis_name])


def turn_about_parent_z(ob, radians):
    """The connecting rods turn about the z axis of the frame they hang in, about their own origin."""
    axis_world = parent_rotation(ob) @ AXIS["z"]
    origin = ob.matrix_world.translation.copy()
    ob.matrix_world = Matrix.Translation(origin) @ Matrix.Rotation(radians, 4, axis_world) @ Matrix.Translation(-origin) @ ob.matrix_world


def shift_in_parent_frame(ob, delta):
    ob.matrix_world = Matrix.Translation(parent_rotation(ob) @ to_blender(delta)) @ ob.matrix_world


def apply(pose):
    problems, done = [], 0
    objs = bpy.data.objects
    work = {}
    for kind in ("hinge", "spin", "move"):
        for oid, value in pose.get(kind, {}).items():
            ob = objs.get(oid)
            if ob is None:
                problems.append(f"{oid}: no such object in this file")
                continue
            work.setdefault(oid, {})[kind] = value
    # Parents first, so that a part's own movement is made in the frame its parent has already been moved to.
    for oid in sorted(work, key=lambda i: depth(objs[i])):
        ob, w = objs[oid], work[oid]
        bpy.context.view_layer.update()
        if "hinge" in w:
            problems.append(turn_about_own_axis(ob, "hinge", math.radians(w["hinge"])))
        if "spin" in w:
            problems.append(turn_about_parent_z(ob, w["spin"]) if re.fullmatch(r"ENGINE\.rod_\d", oid) else turn_about_own_axis(ob, "spin", w["spin"]))
        if "move" in w:
            bpy.context.view_layer.update()
            shift_in_parent_frame(ob, w["move"])
        done += 1
    # Parts the reader dragged on the page: shifts in the aircraft's own frame (the world, here).
    for shift in pose.get("shifts", []):
        for oid in shift["ids"]:
            ob = objs.get(oid)
            if ob is None:
                problems.append(f"{oid}: no such object in this file")
                continue
            bpy.context.view_layer.update()
            ob.matrix_world = Matrix.Translation(to_blender((shift["x"], shift["y"], shift["z"]))) @ ob.matrix_world
            done += 1
    bpy.context.view_layer.update()
    return done, [p for p in problems if p]


if __name__ == "__main__":
    with open(pose_path(), encoding="utf-8") as f:
        pose = json.load(f)
    count, problems = apply(pose)
    print(f"Pose applied to {count} parts.")
    for p in problems:
        print("  note:", p)
