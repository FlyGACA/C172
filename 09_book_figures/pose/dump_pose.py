"""Measures how far the parts in the open Blender file have moved from the pristine file, for pose_from_blender.mjs.

In Blender with the posed aircraft open (the pose may come from apply_pose.py or from your own hand), either
  * Scripting workspace > open this file > set OUT_FILE below > Run Script, or
  * from a terminal:  blender posed.blend --python dump_pose.py -- measured.json [pristine.blend]
then turn it into a catalogue link:
    node 09_book_figures/pose/pose_from_blender.mjs measured.json

The pristine file is read (not changed) to find where every part started: by default 08_realistic_digital_twin/models/C172N_realistic.blend
next to this repository. A part is matched by its `id` custom property. For each part that moved this writes, in the web viewer's frame
and units, how far it turned about its own hinge axis (degrees), about its spin axis (radians) and how far it shifted in its parent's
frame (metres); pose_from_blender.mjs decides which control that was. It reads world positions, so a part that moved only because
its parent did is reported too; the solver ignores what no control explains.
"""
import json
import math
import os
import shutil
import sys
import tempfile

import bpy
from mathutils import Matrix, Vector

OUT_FILE = ""      # set this if you run the script from Blender's text editor; from a terminal pass it after "--"
HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
PRISTINE = os.path.join(HERE, "..", "..", "08_realistic_digital_twin", "models", "C172N_realistic.blend")
MIN_DEG, MIN_RAD, MIN_M = 0.02, 0.0004, 0.0003   # smaller than this is the file's own rounding, not a pose

# glTF letters to Blender's axes, as in apply_pose.py: glTF (x, y, z) is Blender (x, -z, y).
AXIS = {"x": Vector((1, 0, 0)), "y": Vector((0, 0, 1)), "z": Vector((0, -1, 0))}


def to_gltf(v):
    return [v[0], v[2], -v[1]]


def read_rest(path):
    """{id: (world matrix, parent id)} of the pristine file, read without keeping any of its objects."""
    copy = None
    if bpy.data.filepath and os.path.samefile(path, bpy.data.filepath):
        # Blender will not read the file that is open: when you posed the original, read a copy of it from disk instead.
        copy = os.path.join(tempfile.mkdtemp(), "pristine.blend")
        shutil.copyfile(path, copy)
        path = copy
    try:
        with bpy.data.libraries.load(path, link=False) as (src, dst):
            dst.objects = list(src.objects)
    finally:
        if copy:
            shutil.rmtree(os.path.dirname(copy), ignore_errors=True)
    loaded = [o for o in dst.objects if o is not None]
    ids = {o: o.get("id") for o in loaded}
    # Objects read from a file are in no scene, so their matrix_world is not worked out: build it from the stored local
    # transforms, parent first (world = parent world @ parent inverse @ local).
    world = {}

    def world_of(o):
        if o not in world:
            local = o.matrix_parent_inverse @ o.matrix_basis
            world[o] = (world_of(o.parent) @ local) if o.parent in ids else local
        return world[o]

    rest = {ids[o]: (world_of(o).copy(), ids.get(o.parent)) for o in loaded if ids[o]}
    for o in loaded:
        bpy.data.objects.remove(o)
    return rest


def turned_about(delta, axis):
    """The signed angle of the rotation in `delta` (a 4x4) about `axis`, in radians."""
    q = delta.to_quaternion()
    angle_axis, angle = q.axis, q.angle
    if angle > math.pi:
        angle -= 2 * math.pi
    return angle * angle_axis.dot(axis)


def measure(rest):
    bpy.context.view_layer.update()
    parts = {}
    for ob in bpy.data.objects:
        oid = ob.get("id")
        if oid not in rest:
            continue
        rest_world, parent_id = rest[oid]
        delta = rest_world.inverted() @ ob.matrix_world
        entry = {}
        for kind, unit, floor in (("hinge", math.degrees, MIN_DEG), ("spin", lambda r: r, MIN_RAD)):
            axis_name = ob.get(f"{kind}_axis")
            if axis_name in AXIS:
                value = unit(turned_about(delta, AXIS[axis_name])) * ob.get(f"{kind}_sign", 1)
                if abs(value) >= floor:
                    entry[kind] = round(value, 6)
        shift = ob.matrix_world.translation - rest_world.translation
        if shift.length >= MIN_M:
            parent_rot = rest[parent_id][0].to_3x3().normalized() if parent_id in rest else Matrix.Identity(3)
            entry["move"] = [round(x, 6) for x in to_gltf(parent_rot.inverted() @ shift)]
        if entry:
            parts[oid] = entry
    return parts


def args():
    out, pristine = OUT_FILE, PRISTINE
    if "--" in sys.argv:
        rest = sys.argv[sys.argv.index("--") + 1:]
        if rest:
            out = rest[0]
        if len(rest) > 1:
            pristine = rest[1]
    return out, pristine


if __name__ == "__main__":
    out, pristine = args()
    if not out:
        raise SystemExit("No output file: pass it after '--' or set OUT_FILE at the top of this script.")
    parts = measure(read_rest(pristine))
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"version": 1, "frame": "glTF (+Y up, +Z forward, +X to the left wing); degrees for hinge, radians for spin, metres for move", "parts": parts}, f, indent=1)
        f.write("\n")
    print(f"Measured {len(parts)} parts that have moved; wrote {out}.")
