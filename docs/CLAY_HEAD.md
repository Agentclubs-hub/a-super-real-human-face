# Clay head: third version

A grey head with eyebrows and lashes, made only from code and shown with WebGPU. The eyes follow the pointer. It covers
parts of phases 1 and 2 of the [roadmap](ROADMAP.md). It is our own design and does not
use or describe the code of "Nobody".

![Clay head from the front, at three-quarter view and in profile](images/clay.png)

![Close view of eyes, nose and mouth](images/clay-close.png)

These images come from the CPU renderer in `tools/`, not from a browser.

**Tested without a browser:** the mesh, the hairs, the gaze and the camera matrix. The shader and the
WebGPU calls pass the checks of Dawn, the WebGPU engine in Chrome (npm package `webgpu` 0.6.2).
Dragging, zoom, a slider and a change of window size also run without a WebGPU error.

**Not tested yet:** the page in a real browser, its picture on a graphics card, and its speed.

## Run it

From the root of the repository:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000> in a browser with WebGPU. Opening the file directly does
not work, because browsers block modules on `file://`.

Drag to turn, scroll to zoom, open "Face shape" for the sliders. The address bar stores the
face and the view, so a copied link reproduces them.

With Node (tested with version 25.5):

```sh
node tools/test-head.mjs                                    # tests, shared out over up to 6 processes
node tools/measure-head.mjs                                 # compares the head with measured averages
node tools/render-clay.mjs out.png 0,40,90                  # image without a GPU; angles in degrees
node tools/render-clay.mjs out.png 0,30 2.2 -3 lips=1.3     # zoom, height of the centre, face shape

npm install --no-save webgpu                                # needed once for the next two
node tools/run-page.mjs --no-gpu                            # checks shader, WebGPU calls and controls
node tools/run-page.mjs page-test                           # the same on a graphics card, with pictures and frame time
```

The last command has not been run on a graphics card yet, so its picture checks may need adjusting.

## Files

| File | Content |
|---|---|
| `src/head.js` | Head shape, meshing, baked occlusion, eyeballs, gaze |
| `src/hair.js` | Eyebrows and lashes, hair by hair |
| `src/head-worker.js` | Builds the meshes off the main thread |
| `src/camera.js` | Camera with a long lens |
| `src/shader.js` | WGSL clay, eye and hair shading |
| `src/main.js`, `index.html` | The page |
| `tools/` | Tests, measurements and CPU renderer |

## Decisions (roadmap 0.4 and 0.5)

**Raw WebGPU, no library.** The code so far needs one render pass and three pipelines, and has
no build step or dependencies. Reconsider if shadows, post-processing and hair make our own
plumbing larger than the face code.

**Distance field for the shape, mesh for the drawing.** Smooth blending suits a face and is
easy to adjust with a few numbers. The mesh is made once per shape change, so a frame only
draws triangles. The two options were not compared by frame time.

The price: the mesh has no edge loops around the eyes and mouth, and no UVs. Task 2.3 needs
them for blinking and speech. Two ways forward: fit a hand-planned template mesh onto this
distance field, or rebuild the eye and mouth regions separately. We suggest the template,
because every face then has the same vertices.

## What changed in the third version

| Part | Change |
|---|---|
| Skull | Braincase, forehead and back of the head are separate masses, instead of one egg |
| Profile | A ridge between the brows, a set-back nose root, a straighter nose; the upper lip juts out less |
| Face | Cheekbone with an arch to the ear, jaw angle, chewing muscle, outer rim of the eye socket |
| Folds | Smile line, tear trough, folds of both lids, two ridges below the nose, faint chin cleft |
| Mouth | Fuller lips that meet without a step, corners no longer turned down |
| Hair | 520 hairs per brow, 100 upper and 40 lower lashes per eye. They follow every face shape |
| Cost | The median build in Node on an Apple M2 Pro went from 2.7 s to 3.7 s. 323,268 triangles, of which 39,600 are hair |

The parting line and the nostrils are darkened by formula, because the occlusion probes are
coarser than these details.

## Proportions against measured people

`tools/measure-head.mjs` compares ten sizes with the averages of about 2,540 men (neck: 1,024), from Table 8 of
[Anthrotech's 2004 survey for NIOSH](https://nap.nationalacademies.org/resource/11815/Anthrotech_report.pdf).
Only published averages are used, no scan and no picture of a person.

| Size in mm | Ours | Average | Standard deviations away |
|---|---:|---:|---:|
| Head breadth | 149.0 | 153.0 | -0.7 |
| Head length | 196.2 | 197.3 | -0.1 |
| Cheekbone breadth | 146.0 | 143.5 | +0.4 |
| Jaw angle breadth | 131.6 | 120.4 | +1.1 |
| Chin to nose root | 117.5 | 122.7 | -0.7 |
| Nose length | 53.1 | 52.0 | +0.3 |
| Nose protrusion | 17.1 | 21.1 | -1.5 |
| Nose breadth | 40.7 | 36.6 | +1.0 |
| Pupil distance | 63.0 | 64.5 | -0.4 |
| Neck circumference | 370.3 | 406.7 | -1.1 |

Our landmarks are found by simple rules and only approximate those of the survey. Normal sizes do
not prove that a face looks real: they rule out gross errors, nothing more.

## Known flaws in the shape

- The surface has no pores and no fine lines, so close views still look like a sculpture.
- The jaw is broad and the nose is broad and rather flat (see the table).
- The lips are large, smooth and have a hard dark line between them.
- The back of the neck is straight like a column in profile, and there are no shoulders.
- The lashes are too even, and the brows are dense with a hard lower edge.
- The smile line is a straight groove, the same on both sides.
- The corner tissue of the eye is grey, the cornea bulges only in its reflection, not in its outline.
- The lower edge of the ear is slightly rough in close view, and faint streaks of shade lie above it.
- At the widest face the cheeks cover part of the ear; at the narrowest the jaw is wider than the cheekbones.
- There is no mouth interior, and the eyes cannot blink.

The clay gate of phase 2 asks that people who do not know the project call the head a person. **Nobody
has judged it yet**, so the gate is still open.
