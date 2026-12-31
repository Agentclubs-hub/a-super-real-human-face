# Roadmap: a procedural, real-time human face in the browser

Status: the research of phase 0 is done; its decisions are proposals until the Club agrees, and
0.6 is open. Phases 1 and 2 have a first prototype, see [CLAY_HEAD.md](CLAY_HEAD.md), whose shader and WebGPU calls pass
offline checks but which has not been opened in a browser yet.

**How we build it, step by step: [PLAN.md](PLAN.md).** It waits for the decisions of the Club.

| Tasks | State |
|---|---|
| 0.1, 0.2, 0.3 | Done, except frame cost, which is not published: [nobody-notes.md](nobody-notes.md) |
| 0.4, 0.5 | Proposed: raw WebGPU with the renderer of "Nobody"; distance field for the shape, template mesh for the drawing |
| 0.6 | **Open: the Club has to decide** |
| 1.1, 1.3, 1.4 | First version passes offline WebGPU checks (`tools/run-page.mjs --no-gpu`), needs a browser test. No isolated passes yet |
| 1.2, 1.5 | Not started. There is one render pass and no GPU timing |
| 2.1, 2.2, 2.4 | Third version, with new skull, profile, folds and mouth. Ten sizes lie within the normal range (`tools/measure-head.mjs`). The clay gate waits for viewers |
| 4.1, 4.2 | Started: iris fibres, outer ring and lamp reflection. No refraction, veins or bulge in the outline |
| 5.1 | First version: brows and lashes as single hairs. Still too even |
| 7.3 | The eyes converge on the pointer; the head does not follow yet |
| All others | Not started |

This is our own plan, revised after studying "Nobody" by Ediz Ege Mercan. Lines marked (N)
were added or changed because of it. Literature is cited from memory, so check each reference
before relying on it. Targets marked (T) are proposed goals, not measurements.

## Goal and rules

- An animated, interactive human head, rendered live in a browser with WebGPU.
- No 3D scans, no pre-rendered video, no image files in the page.
- Textures computed on the GPU at start-up are allowed: they are generated, not shipped.
- The face is a fictional adult and is not modelled on a real person.
- We say openly which numbers come from formulas and which were measured from pictures. (N)

## Next steps, in order

1. Decide the approach, the person and 0.6 (see the end of [PLAN.md](PLAN.md)).
2. Run our page and "Nobody" on a real graphics card and save the fixed test views (1.1, 8.2).
3. Bring over the renderer (1.2), then the template mesh with our own person (2.3).
4. Correct the head until the clay gate is passed (2.6). Eyes (4) can go on at the same time.

## Phase 0: Research and decisions

| ID | Task | Done when |
|---|---|---|
| 0.1 | Find the official "Nobody" repository, starting from the author's own account | Address recorded, with the page that links to it |
| 0.2 | Read its licence before reusing code | Licence noted, reuse decision written down |
| 0.3 | Document its geometry, skin, hair, animation and frame cost | `docs/nobody-notes.md`, claims linked to file and line |
| 0.4 | Choose raw WebGPU or a library such as three.js | Short decision record |
| 0.5 | Choose the head representation | Decision record |
| 0.6 | Decide whether shape and skin may be measured from generated portraits (N) | Decision written here |

**Proposal for 0.2.** The licence is MIT, so reuse is allowed. Take over the engine, make the face
ourselves; [PLAN.md](PLAN.md) lists which parts. Keep the copyright notices and name the author.

**Proposal for 0.5.** Keep the distance field as the sculpture and fit a template mesh onto it.
"Nobody" does the same, with 2,618 control vertices subdivided three times.

**Options for 0.6.**

| Option | For | Against |
|---|---|---|
| A. Formulas and hand-set numbers only | Purest form of the idea; every number can be explained | "Nobody" started this way, and its author found the head not realistic enough |
| B. Fit to generated portraits of a fictional man | The route "Nobody" took after its first evening | Needs an image generator and measuring tools of our own; generated skin has false details |

We suggest B, with the measuring scripts published. "Nobody" did not publish its scripts, so a
measurement that others can repeat would be something new.

## Phase 1: Foundation

| ID | Task | Done when |
|---|---|---|
| 1.1 | Device setup, resize, error and device-lost handling, message when WebGPU is missing | Runs in each browser we choose to support |
| 1.2 | Render graph: shadow, depth, HDR colour, post passes | A lit sphere renders through all passes |
| 1.3 | Orbit camera with a portrait focal length (about 85 mm equivalent) | Head shows no wide-angle distortion |
| 1.4 | Debug panel: sliders, isolated passes, fixed seed | Any frame can be reproduced from a seed and settings |
| 1.5 | GPU timings with `timestamp-query` where available, and shader compile time (N) | Cost shown per pass; compile time logged |

## Phase 2: Head geometry

| ID | Task | Done when |
|---|---|---|
| 2.1 | Parametric head: skull, jaw, cheekbones, brow, neck | Believable in plain grey clay, front and profile |
| 2.2 | Nose, lips, eyelids and ears as dedicated parts. Extra time for the ears (N) | Lids have thickness and meet the eyeball without gaps |
| 2.3 | Template mesh with edge loops around eyes and mouth, plus UVs; subdivide and project onto the distance field (N) | Blink and jaw-open deform without collapse; the vertex order never changes |
| 2.4 | Mild left/right asymmetry | Mirrored image looks visibly different |
| 2.5 | Teeth, gums, tongue and mouth interior | Open mouth holds up in close view |
| 2.6 | Compare our clay render with a clay reference from the same camera; store corrections as offsets on the template (N) | Difference shown per view; each round is repeatable |

2.6 needs option B of 0.6. With option A the comparison is by eye.

**Gate:** do not start on skin until the clay render reads as a person. Shading does
not rescue wrong proportions. "Nobody" ran into exactly this on its first evening.

## Phase 3: Skin

| ID | Task | Done when |
|---|---|---|
| 3.1 | Colour from melanin, blood and oxygen, with regional variation | Several skin tones work from parameters alone |
| 3.2 | Pores, fine wrinkles and lip lines, varied by region and stretch direction | No visible tiling or uniform noise in close view |
| 3.3 | Subsurface scattering. Diffusion in UV space becomes possible with 2.3; compare it with screen space (N) | Soft red falloff at shadow edges, no bleeding across silhouettes |
| 3.4 | Light passing through ears and nostrils | Backlit ear glows |
| 3.5 | Two-lobe specular (F0 about 0.028) with a roughness map | Forehead, nose and cheeks differ in shine |
| 3.6 | Fine facial fuzz (vellus hair) at grazing angles | Soft rim on the cheek under backlight |
| 3.7 | Individual creases and spots as strokes with place, direction, size and strength (N) | Forehead, cheeks and nose do not look evenly noisy |

## Phase 4: Eyes

| ID | Task | Done when |
|---|---|---|
| 4.1 | Eyeball with corneal bulge and refracted iris | Iris shows depth when the camera moves |
| 4.2 | Procedural iris fibres, limbal ring, sclera veins | Holds up in close view |
| 4.3 | Tear line, wet corner, lid shadow on the eyeball | Eyes sit in the head and do not look pasted on |
| 4.4 | Pupil response to light | Smooth, with a short delay |

## Phase 5: Hair

| ID | Task | Done when |
|---|---|---|
| 5.1 | Eyebrows and lashes as strands | Natural growth direction, no hard outline |
| 5.2 | Scalp hair: guide curves, compute-generated strands, clumping, flyaways | Natural hairline and parting |
| 5.3 | Strand shading (Marschner-style) and self-shadowing | Separate highlights, dark interior |
| 5.4 | Anti-aliasing and level of detail; blend overlapping strands instead of taking one (N) | No shimmer while the head turns, no fur look |
| 5.5 | Simple strand motion | Follows head movement without passing through the skull |

Start with short hair. Long hair adds simulation and overdraw cost.

## Phase 6: Lighting and camera

| ID | Task | Done when |
|---|---|---|
| 6.1 | Soft area lights, procedural environment light | Key, fill and rim presets |
| 6.2 | Soft shadows, ambient occlusion, light bounced from skin to skin (N) | Contact shadows at nose, lids and lips, not black |
| 6.3 | Tone mapping, depth of field, slight grain | Highlights keep their colour |
| 6.4 | Temporal anti-aliasing | No ghosting on blinks |

## Phase 7: Animation and interaction

| ID | Task | Done when |
|---|---|---|
| 7.1 | Expression controls based on facial action units (FACS) | Each control works alone and in combination |
| 7.2 | Idle life: breathing, blinks, small eye jumps, head sway | One minute shows no obvious loop |
| 7.3 | Gaze follows the pointer; eyes lead, head follows | Both eyes converge on the target |
| 7.4 | Wrinkles and blood flow that follow expression | Frown and smile change the skin, not only the shape |
| 7.5 | Optional: speech with lip sync | Mouth shapes match the audio in time |

Not planned for the first release: soft tissue you can pull, water, weather and an age slider.
"Nobody" has them, but they do not make a still face look more real. (N)

## Phase 8: Quality, speed and release

| ID | Task | Done when |
|---|---|---|
| 8.1 | Quality tiers and dynamic resolution | 60 fps at 1080p on a named mid-range GPU (T) |
| 8.2 | Fixed test views: front, profile, three-quarter, from below, eye close-up (N) | Images compared on every change |
| 8.3 | Blind test: our frames mixed with licensed photos; judges give reasons and see no project notes (N) | Results and method published |
| 8.4 | Label the character as computer-generated; ask before using camera or microphone | Visible in the demo |
| 8.5 | Hosted demo, build notes, licence notes | A stranger can run it from the README |

Reference photos are for comparison only. They must be licensed for that use and must
not be shipped. Start 8.2 and small rounds of 8.3 in phase 2, not at the end. (N)

## Order and parallel work

```text
0 -> 1 -> 2 -> 3 --\
          |         +-> 8
          +-> 5 ----+
     1 -> 4 --------+
     1 -> 6 --------+
          2 -> 7 ---/
```

After phase 1, eyes (4) and lighting (6) can start without the finished head.
Skin (3), hair (5) and animation (7) need the template mesh from 2.3 to be stable.

**First milestone:** a still head with clay-approved shape, basic skin, good eyes,
brows and lashes, one light setup, blinking, and gaze that follows the pointer.
No scalp hair, no speech.

## Main risks

| Risk | Response |
|---|---|
| Uncanny look | Clay gate, eyes early, viewer tests |
| Expecting too much: "Nobody" itself was still recognised as drawn in its blind tests (N) | Aim for better on each test round, do not promise a perfect match |
| Shape hard to reach from code alone | Option B of 0.6, sliders, side-by-side views, many short iterations |
| Better numbers but a worse face (N) | Keep a change only if it also wins a blind comparison |
| Hair cost | Short hair first, level of detail |
| Long start-up from shader compilation (N) | Log compile time, split large shaders |
| Browser and GPU differences | Stay within default WebGPU limits, test early |
| Outside code | "Nobody" is MIT: reuse only with its notice, and check any other source first |

## Reading list (from memory, to be checked)

- d'Eon and Luebke, "Advanced Techniques for Realistic Real-Time Skin Rendering", GPU Gems 3
- Jimenez et al., "Separable Subsurface Scattering", 2015
- Christensen and Burley, "Approximate Reflectance Profiles for Efficient Subsurface Scattering", 2015
- Marschner et al., "Light Scattering from Human Hair Fibers", SIGGRAPH 2003
- Heitz et al., "Real-Time Polygonal-Light Shading with Linearly Transformed Cosines", SIGGRAPH 2016
- Ekman and Friesen, "Facial Action Coding System", 1978
- W3C WebGPU and WGSL specifications
