# Roadmap: a procedural, real-time human face in the browser

Status: phases 1 and 2 have a first prototype, see [CLAY_HEAD.md](CLAY_HEAD.md). It has not
been opened in a browser yet. Task 0.1 is still open, so 0.2 and 0.3 are too.

| Tasks | State |
|---|---|
| 0.4, 0.5 | Proposed: raw WebGPU; distance field turned into a mesh |
| 1.1, 1.3, 1.4 | First version written, needs a browser test. No isolated passes yet |
| 1.2, 1.5 | Not started. There is one render pass and no GPU timing |
| 2.1, 2.2, 2.4 | First version. The clay gate is not passed |
| 7.3 | The eyes converge on the pointer; the head does not follow yet |
| All others | Not started |

This plan was written without network access. It is a design of our own, not a
description of how the "Nobody" project works. Literature is cited from memory,
so check each reference before relying on it. Targets marked (T) are proposed
goals, not measurements.

## Goal and rules

- An animated, interactive human head, rendered live in a browser with WebGPU.
- No 3D scans, no pre-rendered video, no image files. Everything comes from code.
- Textures computed on the GPU at start-up are allowed: they are generated, not shipped.
- The face is a fictional adult and is not modelled on a real person.

## Phase 0: Research and decisions

| ID | Task | Done when |
|---|---|---|
| 0.1 | Find the official "Nobody" repository or demo, starting from the author's own account | Address recorded, with the page that links to it |
| 0.2 | Read its licence before reading or reusing code | Licence noted, reuse decision written down |
| 0.3 | If source is public, document its geometry, skin, hair, animation and frame cost | `docs/nobody-notes.md`, each claim linked to a file and line |
| 0.4 | Choose raw WebGPU or a library such as three.js | Short decision record |
| 0.5 | Choose the head representation: mesh or signed distance field | Decision record with a small test of each |

Suggested default for 0.5: a mesh. It rasterises cheaply, deforms predictably and
gives stable UVs for skin detail. Distance fields are good for sculpting, and can be
converted to a mesh at start-up.

## Phase 1: Foundation

| ID | Task | Done when |
|---|---|---|
| 1.1 | Device setup, resize, error and device-lost handling, message when WebGPU is missing | Runs in each browser we choose to support |
| 1.2 | Render graph: shadow, depth, HDR colour, post passes | A lit sphere renders through all passes |
| 1.3 | Orbit camera with a portrait focal length (about 85 mm equivalent) | Head shows no wide-angle distortion |
| 1.4 | Debug panel: sliders, isolated passes, fixed seed | Any frame can be reproduced from a seed and settings |
| 1.5 | GPU timings with `timestamp-query` where available (it is optional) | Cost shown per pass |

## Phase 2: Head geometry

| ID | Task | Done when |
|---|---|---|
| 2.1 | Parametric head: skull, jaw, cheekbones, brow, neck | Believable in plain grey clay, front and profile |
| 2.2 | Nose, lips, eyelids and ears as dedicated parts | Lids have thickness and meet the eyeball without gaps |
| 2.3 | Clean edge loops around eyes and mouth, plus UVs | Blink and jaw-open deform without collapse |
| 2.4 | Mild left/right asymmetry | Mirrored image looks visibly different |
| 2.5 | Teeth, gums, tongue and mouth interior | Open mouth holds up in close view |

**Gate:** do not start on skin until the clay render reads as a person. Shading does
not rescue wrong proportions.

## Phase 3: Skin

| ID | Task | Done when |
|---|---|---|
| 3.1 | Colour from melanin and haemoglobin maps, with regional variation | Several skin tones work from parameters alone |
| 3.2 | Pores, fine wrinkles and lip lines, varied by region and stretch direction | No visible tiling or uniform noise in close view |
| 3.3 | Subsurface scattering, screen-space diffusion as first choice | Soft red falloff at shadow edges, no bleeding across silhouettes |
| 3.4 | Light passing through ears and nostrils | Backlit ear glows |
| 3.5 | Two-lobe specular (F0 about 0.028) with a roughness map | Forehead, nose and cheeks differ in shine |
| 3.6 | Fine facial fuzz (vellus hair) at grazing angles | Soft rim on the cheek under backlight |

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
| 5.4 | Anti-aliasing and level of detail | No shimmer while the head turns |
| 5.5 | Simple strand motion | Follows head movement without passing through the skull |

Start with short hair. Long hair adds simulation and overdraw cost.

## Phase 6: Lighting and camera

| ID | Task | Done when |
|---|---|---|
| 6.1 | Soft area lights, procedural environment light | Key, fill and rim presets |
| 6.2 | Soft shadows and ambient occlusion | Contact shadows at nose, lids and lips |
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

## Phase 8: Quality, speed and release

| ID | Task | Done when |
|---|---|---|
| 8.1 | Quality tiers and dynamic resolution | 60 fps at 1080p on a named mid-range GPU (T) |
| 8.2 | Fixed test views: front, profile, three-quarter, eye close-up | Images compared on every change |
| 8.3 | Blind viewer test against licensed reference photos | Results and method published |
| 8.4 | Label the character as computer-generated; ask before using camera or microphone | Visible in the demo |
| 8.5 | Hosted demo, build notes, licence notes | A stranger can run it from the README |

Reference photos are for comparison only. They must be licensed for that use and must
not be shipped.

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
Skin (3), hair (5) and animation (7) need the head topology from phase 2 to be stable.

**First milestone:** a still head with clay-approved shape, basic skin, good eyes,
brows and lashes, one light setup, blinking, and gaze that follows the pointer.
No scalp hair, no speech.

## Main risks

| Risk | Response |
|---|---|
| Uncanny look | Clay gate, eyes early, viewer tests |
| Shape hard to reach from code alone | Sliders, side-by-side views, many short iterations |
| Hair cost | Short hair first, level of detail |
| Browser and GPU differences | Stay within default WebGPU limits, test early |
| Unclear licence of outside code | Write our own code unless the licence allows reuse |

## Reading list (from memory, to be checked)

- d'Eon and Luebke, "Advanced Techniques for Realistic Real-Time Skin Rendering", GPU Gems 3
- Jimenez et al., "Separable Subsurface Scattering", 2015
- Christensen and Burley, "Approximate Reflectance Profiles for Efficient Subsurface Scattering", 2015
- Marschner et al., "Light Scattering from Human Hair Fibers", SIGGRAPH 2003
- Heitz et al., "Real-Time Polygonal-Light Shading with Linearly Transformed Cosines", SIGGRAPH 2016
- Ekman and Friesen, "Facial Action Coding System", 1978
- W3C WebGPU and WGSL specifications
