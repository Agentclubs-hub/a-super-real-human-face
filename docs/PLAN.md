# Implementation plan

How we build our face, based on reading the source of ["Nobody"](https://github.com/EddizEge/nobody)
by Ediz Ege Mercan at commit [`285b40c`](https://github.com/EddizEge/nobody/tree/285b40c7970913da2d9d978711de83ea645ffe45).
**Nothing here is implemented yet.** The [roadmap](ROADMAP.md) lists all tasks; this page says in
which order, from which code, and how we know that a step is done. Paths such as `cizici/` are
folders in `src/` of "Nobody".

## The approach

**Take over the engine of "Nobody", put our own face into it.**

| Option | Result | Verdict |
|---|---|---|
| A. Copy the whole project | Works at once, but it is the author's man, with water, weather and ages we do not need: 349 linked source files | Only as a reference to compare with |
| **B. Reuse chosen parts, with our own face data** | Proven rendering, our own person, a size we can maintain | **Proposed** |
| C. Write everything new | Fully our own, but we repeat solved work such as soft light, scattering and hair | Too much work for the gain |

B works because the source separates three things:

1. **The head format.** Every part reads one structure: vertices, UVs, regions, hair masks, landmarks,
   eye positions (`sozlesme/kafa.ts`). The vertex order never changes, only positions do.
2. **The renderer with plug-ins.** `Cizici.kur(...)` draws a head by itself. Skin, eyes, mouth and hair
   are optional additions (`ekler`). A simple stand-in skin is included (`cizici/deri_yer.wgsl`), with the
   same function as the real one: `deri(uv, fpx, fpy, gerinim)`.
3. **The person as data.** The sculpture is shared code plus one file of numbers (`yontu/kisi.ts`, `yontu/adam.ts`).

### What we checked

| Check | Result |
|---|---|
| Type check and build of "Nobody" | Both pass; one HTML file of 3.4 MB |
| Renderer alone, with the stand-in skin and no eye, mouth or hair part | Builds and submits 3 frames without a WebGPU error, with the default limit of 8 storage buffers |
| How far the stored offsets move the author's sculpture | Median 4.6 mm over the whole mesh; forehead 5.7, cheek 4.2, ear 3.7, lips 3.1 mm |

The second check used Dawn, the WebGPU engine in Chrome, on its "null" device: all rules are checked, but
**nothing is drawn**. The distances count every shift of a vertex, also sideways along the surface.

**What this means:** the engine can be moved over in slices. And the author's sculpture alone is several
millimetres away from his final face, so ours will need a correction step too (step 3).

## What we take and what we make

| Part | Take from "Nobody" (MIT) | Make ourselves |
|---|---|---|
| WebGPU helpers, renderer, studio light | `ortak/`, most of `cizici/` | Remove the branches for ages, flashlight and sweat |
| Head | Control mesh, subdivision and projection (`kafes/`), sculpting functions (`yontu/`) | Our person's numbers; the script that fits the mesh to a new sculpture, which is **not published** |
| Eyes | `goz/`: cornea, iris, veins, lids, gaze | Our iris colour; new values around the lids |
| Skin | Colour model (`cizici/renk.ts`), pores (`doku/uret.wgsl`), close-up relief (`hucre/kubbe.wgsl`) | The rest of the skin function, creases and spots of our person |
| Hair | Drawing method (`kil/kil.wgsl`, `kil/kapsama.ts`) | Hairline, brows and growth directions |
| Mouth | Teeth, gums, tongue (`agiz/`) | Lip colour |
| Expressions | Action codes and muscles (`fizik/au.ts`, `fizik/kas.ts`), processor version of the tissue solver (`fizik/basvuru.ts`) | Script that turns each expression into stored offsets |
| **Not taken** | Water, tools, weather, shirt physics, age slider, sound | |

**We leave out the author's face:** the offset tables in `kafes/`, `doku/ogrenci*.ts`, the `*harita*.ts` and
`*tablo*.ts` files with measured skin, and `yas/`. The licence would allow them, but then it would be his man
and not ours. For tests we read them from a separate copy of his project.

**Rules for reused code:** it goes to `src/vendor/nobody/` with the author's `LICENSE` and
`THIRD_PARTY_NOTICES.md`. Each changed file says that it was changed. Comments and names there are Turkish;
we translate a file when we change it.

## Steps

Size: S = a few files, M = about one folder, L = several folders or much trial and error.

### Step 0. Reference and test bench (S)

- Run "Nobody" and our present page on a real graphics card. Save pictures from fixed cameras: front, 30°, 60°,
  profile, from below, eye close-up. Note the time per frame and the start-up time.
- Turn `tools/run-page.mjs` into one test command: WebGPU rules without a graphics card, pictures with one.
- **Done when** both sets of pictures and times are in the Club.

### Step 1. Engine (M)

- Set up TypeScript and Vite. The first page has no build step; imported shaders and workers now need one.
- Bring over `ortak/` and the renderer with the stand-in skin, without the age and tool branches.
- Test it with the author's head from the separate copy.
- **Done when** that head shows studio light, soft shadows and scattering on a real graphics card, the camera
  turns, and the offline check has no errors.

### Step 2. Our head (L)

- Bring over the control mesh (2,618 vertices, loops around eyes, mouth, nostrils and ears) and the sculpting functions.
- Write a data file for our person. Carry over the ideas of our 10 sliders as changes to those numbers.
- Write the missing fitting script: move the control mesh onto the new sculpture, spread the UVs, check for
  folded or crossing faces.
- `src/head.js` stays until the new head is better, then it goes. Its lids and lips cannot open.
- **Done when** the mesh has no folds, lids close and jaw opens without tearing, and vertex order is identical
  for every slider setting.

### Step 3. Likeness: the clay gate (L)

- Compare grey renders with a grey reference from the same cameras. Store corrections as offsets on the control
  mesh, coarse first, then fine.
- With portraits (option B of roadmap task 0.6): make several views of one fictional adult, estimate camera and
  light, fit the offsets by script. Publish the scripts and the method.
- Without portraits (option A): adjust by eye against general anatomy. The same storage format is used.
- **Done when** viewers who do not know the project call the grey head a person, from all fixed views.
  **No fine skin work before this.**

### Step 4. Eyes and lids (M, can start after step 1)

- Bring over eyeball, iris, veins, tear line, lid movement and gaze. Attach them to our lid loops.
- **Done when** the iris shows depth from the side, lids touch the eyeball without a gap at every opening, blinks
  look natural and both eyes meet at the pointer.

### Step 5. Skin (L)

1. Colour from melanin, blood and oxygen per region, on the stand-in skin.
2. Pores and fine lines, then the close-up relief in real millimetres.
3. Creases and spots as single strokes: from formulas, or measured if the Club chooses portraits.

- Keep the shader small. The author's full version took 50 s to compile before it was split in four.
- **Done when** there is no visible pattern or even noise in the fixed views, and start-up time is recorded.

### Step 6. Brows, lashes, short hair (M)

- Bring over the compute-shader hair. Write our own root positions and directions. Brows and lashes first.
- The hair pass is the one that needs 9 storage buffers. Try to bring it to 8, the number every WebGPU device offers.
- **Done when** hair does not flicker while the head turns, and brows have no hard edge.

### Step 7. Expressions and idle life (M)

- Do not run the soft-tissue solver live. Solve each action code once offline, store the result as offsets and
  mix them in the page. Jaw and lids stay real movements.
- Add breathing, blinks, small eye jumps and head sway. Add teeth and tongue before the mouth opens.
- **Done when** every expression works alone and mixed, and one minute of idling shows no loop.
- **Open point:** we have not tried this offline solve. Mixed expressions may need extra correction offsets.

### Step 8. Quality and release (M)

- Quality levels by frame time, a light version, hosted demo, credits, label "computer-generated".
- Blind test against licensed photos, with the method published.
- **Done when** a stranger can run it from the README, and the result of the blind test is published.

## Order

```text
0 -> 1 -> 2 -> 3 -> 5 -> 8
     |    |         ^
     |    +-> 6, 7 -+    (6 and 7 need the mesh of step 2)
     +-> 4               (eyes can be tested on the author's head first)
```

| Milestone | After | What people see |
|---|---|---|
| M1 | Step 1 | Studio light and soft skin shading in our page |
| M2 | Steps 2, 3 | Our own person as a convincing grey head |
| M3 | Steps 4, 5, brows and lashes of 6 | A living portrait: skin, eyes, blinking, gaze |
| M4 | Steps 6 to 8 | Hair, expressions, public demo |

## Decisions the Club has to make

| Question | Suggestion | Needed before |
|---|---|---|
| Reuse the engine (B)? | Yes | Step 1 |
| Who is the person: age, sex, skin tone, hair? | One adult, short hair, no beard | Step 2 |
| Formulas only, or also measure from generated portraits? | Measure, and publish how | Step 3 |
| Who can test on a real graphics card? | One person with a dedicated card, one with a laptop | Step 0 |

## Risks

| Risk | Response |
|---|---|
| The fitting script is harder than expected, because the author's is not published | Start step 2 with it; test on the author's sculpture, where the right answer is known |
| Region and hair masks assume the author's proportions in millimetres (`kafes/nitelik.ts`) | Keep our person near them at first; then tie the masks to landmarks |
| Generated portraits do not agree between views | Use several cameras, fit only what they share, compare as grey clay |
| Nobody can see the picture during agent work | Offline checks on every change, and a person looks at each milestone |
| Too heavy for laptops: the author reports 25 s first start on an RTX 4060 Ti and about 4 GB of memory | Measure from step 1; leave out ages and tools |
| Long, dense source lines in Turkish | Move small slices, translate what we change |

## Not checked

- We have not seen "Nobody" or the reused renderer on a graphics card, nor measured their speed.
- We read the interfaces and main parts, not every one of the 394 files. Hidden links between parts may appear in step 1.
- Sizes are judgements, not measurements.
