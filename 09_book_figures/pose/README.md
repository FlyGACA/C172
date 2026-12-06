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

## And back: from Blender to a link

Pose the aircraft in Blender (with `apply_pose.py`, or by hand), then turn it into a catalogue link:

```bash
# in Blender, with the posed aircraft open: measures how far every part has moved from the pristine file
blender posed.blend --python 09_book_figures/pose/dump_pose.py -- measured.json
# anywhere with Node 20: works out which controls that was
node 09_book_figures/pose/pose_from_blender.mjs measured.json                       # prints  flaps:30,doorL:1,...
node 09_book_figures/pose/pose_from_blender.mjs measured.json "<your catalogue link>"   # adds it to a link of yours
```

`dump_pose.py` compares each part with the pristine `C172N_realistic.blend` (matched by the `id` property) and writes how far it turned about
its hinge or spin axis and how far it shifted; `pose_from_blender.mjs` finds, for each control, a part that only that control moves, and
reads the control's setting from it, using the same numbers as the page. It then checks that the link it made reproduces what was measured.

- Parts that no control explains (something you moved by hand, a dragged part, an instrument needle) are listed on the screen and left out.
  Dragged parts (`&moved=`) and instruments are not read back.
- A turn is only known to half a revolution, so the crank is read from the camshaft too; a whole engine cycle (crank 720) looks like rest.
- A part that moved only because its parent did is measured too; the solver ignores it unless a control explains it.
- It works if you move a part by hand to exactly the page's amount; a part left halfway reads as the nearest setting of its control.

## What it does not do

- Lamps and spark plugs do not light: the glow is a property of the web page's materials, not of the Blender file.
- The scene is left posed. Running the script twice applies the pose twice; open the file again to start from rest.
- Poses are the catalogue's illustrative values, not figures from the POH.

## Checked

- `npm test` runs `tests/pose-tool.test.mjs`, which checks the converter against the page's own numbers and that `apply_pose.py` is
  valid Python, and `tests/pose-back.test.mjs` that the way back gives the same link from the page's own numbers. Neither needs Blender.
- `python3 09_book_figures/pose/check_blender.py` opens the real `.blend` with Blender's Python module (`pip install bpy`) and measures
  the result, and takes three poses all the way back to the link that made them: the elevator and left aileron trailing edges rise, the right aileron and the flaps fall, the rudder swings to the right,
  the door opens, a piston slides one stroke, the throttle knob comes toward the pilot, and the airspeed needle turns. It was run
  once, with bpy 5.3 on Python 3.13, on 2026-12-01: all of those passed. Nothing has been looked at in Blender's window.

---

🇸🇦 صنع في المملكة العربية السعودية

A single pose of the aircraft seen from the pilot's window, one of the small details that make a Saudi-made handbook feel real, in the craftsmanship spirit of Vision 2030.
