# A pose from the catalogue, in Blender

The [parts catalogue](../parts/index.html) puts the posed aircraft in its link (`&pose=flaps:30,doorL:1,crank:90`, and
`&moved=PART:x:y:z` for a dragged part). These two files apply that pose to the Blender file of the twin, so the same flaps, doors
and engine position can be rendered or modelled further.

```bash
# 1. Turn the link (or just its query, or one of the catalogue's scenes) into numbers. No dependencies; Node 20 or later.
node 09_book_figures/pose/pose_to_json.mjs "https://c172.flygaca.com/09_book_figures/parts/index.html?view=3d&pose=flaps:30,doorL:1,crank:90" pose.json
node 09_book_figures/pose/pose_to_json.mjs --scene takeoff pose.json

# 2. Apply it to the file, in Blender (the .blend is in 08_realistic_digital_twin/models/)
blender 08_realistic_digital_twin/models/C172N_realistic.blend --python 09_book_figures/pose/apply_pose.py -- pose.json
```

In Blender's own window, open `apply_pose.py` in the Text Editor, set `POSE_FILE` at the top to the path of `pose.json`, and run
the script. The scene is changed, not the file on disk: save it under another name if you want to keep the pose.

The numbers come from `parts/motions.js`, the code the page uses, so the two cannot drift apart. `apply_pose.py` only turns them
into Blender's frame (the models' +Y up, +Z forward becomes Blender's +Z up, -Y forward) and applies them: hinged parts about their
hinge, the engine and instruments about their spin axes, rods about the parent's z axis, sliding parts along their move, and dragged
parts by the shift in the link.

## What it does not do

- Lamps and spark plugs do not light: the glow is a property of the web page's materials, not of the Blender file.
- The scene is left posed. Running the script twice applies the pose twice; open the file again to start from rest.
- Poses are the catalogue's illustrative values, not figures from the POH.

## Checked

- `npm test` runs `tests/pose-tool.test.mjs`, which checks the converter against the page's own numbers and that `apply_pose.py` is
  valid Python. It needs no Blender.
- `python3 09_book_figures/pose/check_blender.py` opens the real `.blend` with Blender's Python module (`pip install bpy`) and measures
  the result: the elevator and left aileron trailing edges rise, the right aileron and the flaps fall, the rudder swings to the right,
  the door opens, a piston slides one stroke, the throttle knob comes toward the pilot, and the airspeed needle turns. It was run
  once, with bpy 5.3 on Python 3.13, on 2026-12-01: all of those passed. Nothing has been looked at in Blender's window.
