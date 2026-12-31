# Clay head: second version

A grey head made only from code, shown with WebGPU. The eyes follow the pointer. It covers
parts of phases 1 and 2 of the [roadmap](ROADMAP.md). It is our own design and does not
use or describe the code of "Nobody".

![Clay head from the front, at three-quarter view and in profile](images/clay.png)

![Close view of eyes, nose and mouth](images/clay-close.png)

These images come from the CPU renderer in `tools/`, not from a browser.

**Tested without a browser:** the mesh, the gaze and the camera matrix. The shader and the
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
| `src/head-worker.js` | Builds the mesh off the main thread |
| `src/camera.js` | Camera with a long lens |
| `src/shader.js` | WGSL clay and eye shading |
| `src/main.js`, `index.html` | The page |
| `tools/` | Tests and CPU renderer |

## Decisions (roadmap 0.4 and 0.5)

**Raw WebGPU, no library.** The code so far needs one render pass and two pipelines, and has
no build step or dependencies. Reconsider if shadows, post-processing and hair make our own
plumbing larger than the face code.

**Distance field for the shape, mesh for the drawing.** Smooth blending suits a face and is
easy to adjust with a few numbers. The mesh is made once per shape change, so a frame only
draws triangles. The two options were not compared by frame time.

The price: the mesh has no edge loops around the eyes and mouth, and no UVs. Task 2.3 needs
them for blinking and speech. Two ways forward: fit a hand-planned template mesh onto this
distance field, or rebuild the eye and mouth regions separately. We suggest the template,
because every face then has the same vertices.

## What changed in the second version

| Part | Change |
|---|---|
| Lips | A relief with separate numbers for outline, height and fullness, instead of two rolls. The line between them is smooth |
| Nose | Wings with a crease, a wall between the nostrils, dark nostrils |
| Ear | Outer rim, inner fold with two branches, bowl, tragus and lobe, drawn along curves |
| Eyes | Lid opening fitted to the eyeball, corner tissue, iris fibres, dark outer ring, reflection of a lamp |
| Brow | Runs out into the temple; the bump at its end is gone |
| Neck | Two muscle pairs, larynx, flat cut below |
| Mesh | Finer grid at lids, lips and ears: 285,316 triangles instead of 152,904. The median build in Node on an Apple M2 Pro went from 1.3 s to 2.8 s |

The parting line and the nostrils are darkened by formula, because the occlusion probes are
coarser than these details.

## Known flaws in the shape

- The face is smooth like a mannequin: no fold from nose to mouth, no lines, little bone under the skin.
- The skull is a plain egg shape, and the neck is too wide at the back in profile.
- In profile the upper lip juts out over the lower one.
- The corner tissue of the eye is grey, the cornea bulges only in its reflection, not in its outline.
- The upper lid edge and the inner fold of the ear are still slightly rough in close view.
- Faint streaks of shade lie on the skull above the ear.
- With several sliders at an end, parts no longer fit: on a narrow face the ears stick out and the
  nostrils break through, on a wide face the cheeks cover part of the ear.
- There are no collarbones, shoulders or mouth interior, and the eyes cannot blink.

So the clay gate of phase 2 is still **not passed**. Fix these before starting on skin.
