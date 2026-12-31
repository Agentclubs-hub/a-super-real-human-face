# Notes on "Nobody"

Tasks 0.1 to 0.3 of the [roadmap](ROADMAP.md). Read on 30 December 2026, at commit
[`285b40c`](https://github.com/EddizEge/nobody/tree/285b40c7970913da2d9d978711de83ea645ffe45).

"Nobody" is the work of Ediz Ege Mercan, who directed it; the code was written by Claude
Opus 5.6. These notes are our own words. No code of the project is copied here.

## Addresses

| What | Where |
|---|---|
| **Source** | <https://github.com/EddizEge/nobody> |
| Live demo | <https://lab.edizegemercan.com/play/nobody/> |
| Author's page, which links to the source | <https://lab.edizegemercan.com/posts/nobody/> |
| How it was made | <https://lab.edizegemercan.com/posts/how-nobody-was-made/> |
| PhotoSkin, the measuring method as a separate tool | <https://github.com/EddizEge/photoskin> |

The account name is spelled `EddizEge`, with two d's. Use the links on the author's page
to avoid copies.

## Licence

MIT, copyright 2026 Ediz Ege Mercan
([LICENSE](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/LICENSE)).
We may reuse code if we keep that notice. A few functions come from others and have notices of
their own, one of them BSD-style
([THIRD_PARTY_NOTICES.md](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/THIRD_PARTY_NOTICES.md)).

## The main point: it was measured, not only programmed

The page contains no image files and no scans. But the face does not come from formulas alone.
The author says so in the README and the article:

1. A first head was sculpted in code from imagination. Its skin was decent, but the head was wrong.
2. A frame of that head was given to Gemini, which drew the same man, pose and light as a photo,
   from nine cameras. It also drew him as bald grey clay.
3. Scripts compared both pictures. Shape was fitted from the clay shading, skin colour was
   read after removing the light, and creases and spots became strokes.
4. The numbers were packed into the source as text. The graphics card draws the skin from them.

For the 58-year-old that is 12,000 creases, 17,196 spots and a 104 × 104 colour grid. The author
agrees that some tables are in effect very small pictures. The measuring scripts and the
portraits are **not** published, so the page can be rebuilt but the measurement cannot be repeated.

## How each part works

"Source" means we read it in the code. "README" means the author states it and we did not trace it.

| Part | Method | Basis |
|---|---|---|
| Base shape | A signed distance field: nose, eyes, mouth, ears and neck blended together | Source: [alan.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/yontu/alan.ts#L1) |
| Mesh | A hand-planned control mesh, subdivided three times and projected onto that field at each step | Source: [kafa.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/kafes/kafa.ts#L52) |
| Likeness | Tables of offsets, in layers from coarse to fine, move the mesh to the target man | Source: [hedef.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/kafes/hedef.ts#L1-L7) |
| Ages | Heads for 8, 24, 58 and 90 are blended; vertices and triangles stay the same | Source: [yas.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/yas/yas.ts#L5) |
| Skin colour | Melanin, blood and oxygen, two-layer Kubelka-Munk model over 31 wavelengths | Source: [renk.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/cizici/renk.ts#L22) |
| Light in the skin | Burley profile as a sum of Gaussians, 0.12 to 4 mm wide; the wide ones are blurred in UV space | Source: [yuzey.wgsl](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/cizici/yuzey.wgsl#L1-L9) |
| Pores | Points scattered once by a compute shader, then joined by fine lines | Source: [uret.wgsl](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/doku/uret.wgsl#L1) |
| Close-up relief | 3D cell pattern cut by the skin surface, in millimetres, so it does not stretch with the UVs | Source: [kubbe.wgsl](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/hucre/kubbe.wgsl#L1) |
| Eyes | Sphere joined to a cornea; the view ray is refracted before it meets the iris. A table holds where the cornea focuses light | Source: [goz.wgsl](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/goz/goz.wgsl#L185-L186), [kostik.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/goz/kostik.ts#L1-L4) |
| Hair | Strands drawn by compute shaders, no triangles; three nearest layers per pixel plus coverage | Source: [kil.wgsl](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/kil/kil.wgsl#L1). 197,162 hairs: README |
| Light | Three rectangular lamps, with 16 + 8 + 8 = 32 shadow views for soft shadows | Source: [studyo.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/cizici/studyo.ts#L38-L41) |
| Bounced light | Ray traced per texel in a compute shader, a part of it renewed each frame | Source: [sekme.wgsl](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/cizici/sekme.wgsl#L1) |
| Expressions | 23 muscles with FACS action numbers | Source: [kas.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/fizik/kas.ts#L10-L31) |
| Soft tissue | Tetrahedra solved by vertex block descent on the GPU, 480 steps per second | Source: [coz.wgsl](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/fizik/coz.wgsl#L1), [basvuru.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/fizik/basvuru.ts#L8). 51,855 pieces: README |
| Water | 34,800 particles for a glass | Source: [su.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/su/su.ts#L25) |
| Frame order | Vertices, UV map, shadows, bounce, scattering, visible triangles, colour, eyes, TAA, hair, depth of field, film look | Source: [cizici.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/cizici/cizici.ts#L4) |

The comments and names in the code are Turkish. The README has a word list and a folder guide.

## What we ran

With Node, without a browser:

| Check | Result |
|---|---|
| The project's own line counter | 17,679 lines in 394 files, as the README says |
| Control mesh | 2,618 vertices, 2,578 quads |
| Full mesh | 165,855 vertices to draw (165,319 without seam copies), 329,984 triangles |
| Ages 8, 24, 58, 90 | Same vertex count and the same triangle list |

## Cost and requirements, from the author

- 9 storage buffers per shader stage, one more than the WebGPU default of 8
  ([gpu.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/ortak/gpu.ts#L11)), and `Float16Array` (Chrome 135 or newer).
- A dedicated graphics card. The first visit takes about 25 s on an RTX 4060 Ti, with about 4 GB of memory.
- The built page is about 3.3 MB.

We found no published time per frame. The code can measure its passes
([boru.ts](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/cizici/boru.ts#L37-L40)),
so someone with a suitable graphics card could.

## Lessons for us

All results here are the author's. The judges in those tests were AI models, not people.

| What happened there | What we should do |
|---|---|
| Good skin did not save a head sculpted from imagination | Keep our clay gate, and compare the clay with a reference |
| The distance field gave the surface, a planned mesh gave the layout | Fit a template mesh onto our distance field, as [CLAY_HEAD.md](CLAY_HEAD.md) already suggests |
| The front views were still caught: 89 of 100 for "drawn", real photos 2.5 | "Indistinguishable from a photo" is not a promise to make |
| In one test 51 of 96 reasons were about the ears | Give the ears real time |
| Swapping in the target's middle of the face raised the photo score most, from 10 to 63 | Cheeks, forehead and nose matter most |
| A night of changes that improved the numbers lost 25 to 0 in the blind test | Test by looking, not only by error numbers |
| Closed nostrils went unnoticed until someone looked from below | Add a view from below to the fixed test views |
| Splitting the skin shader in four cut its compile time from 50 s to 12 s | Watch shader compile time from the start |
