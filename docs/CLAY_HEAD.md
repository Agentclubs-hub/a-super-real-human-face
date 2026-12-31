# Clay head: first prototype

A grey head made only from code, shown with WebGPU. The eyes follow the pointer. It covers
parts of phases 1 and 2 of the [roadmap](ROADMAP.md). It is our own design and does not
use or describe the code of "Nobody".

![Clay head from the front, at three-quarter view and in profile](images/clay.png)

This image comes from the CPU renderer in `tools/`, not from a browser.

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
node tools/test-head.mjs                                    # tests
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

## Known flaws in the shape

- The lips are thin, the lower lip comes to a point, and the line between them is ragged in close view.
- The lid edges and the rim of the ear are slightly rough in close view.
- The eye corners have no pink corner tissue, and the eyes have no corneal bulge.
- The ear is simplified. There are no neck muscles, collarbones or shoulders.
- The sides of the forehead have a visible bump at the end of the brow.
- There is no mouth interior, and the eyes cannot blink.

So the clay gate of phase 2 is **not passed yet**. Fix these before starting on skin.
