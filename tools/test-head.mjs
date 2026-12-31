// Checks that need no browser and no GPU. Run: node tools/test-head.mjs
// The faces are independent, so they are shared out over a few processes. One part alone:
// node tools/test-head.mjs 2/4
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { DEFAULTS, EYE, sdf, buildHead, gazeDirections } from '../src/head.js';
import { buildHair } from '../src/hair.js';
import { CAMERA, cameraBasis, viewProjection } from '../src/camera.js';

if (!process.argv[2]) {
  const parts = Math.max(1, Math.min(6, availableParallelism() - 2));
  const codes = await Promise.all(Array.from({ length: parts }, (_, i) => new Promise((done) => {
    spawn(process.execPath, [fileURLToPath(import.meta.url), `${i + 1}/${parts}`], { stdio: 'inherit' })
      .on('error', () => done(1)).on('exit', (code) => done(code ?? 1));
  })));
  const bad = codes.filter((c) => c !== 0).length;
  console.log(bad ? `FAIL ${bad} of ${parts} parts failed` : `ok  all ${parts} parts passed`);
  process.exit(bad ? 1 : 0);
}
const [part, parts] = process.argv[2].split('/').map(Number);
assert(part >= 1 && part <= parts, 'the part is written like 2/4');
let turn = 0;
const mine = () => turn++ % parts === part - 1;

function checkMesh(name, params) {
  const { positions: P, normals: N, occlusion: O, indices: I } = buildHead(params);
  const p = { ...DEFAULTS, ...params }, count = P.length / 3;
  for (const a of [P, N, O]) assert(a.every(Number.isFinite), 'no invalid numbers');
  assert(I.every((i) => i < count), 'indices in range');

  // Each edge belongs to two triangles, except on the open neck.
  const edges = new Map();
  let inward = 0;
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t], I[t + 1], I[t + 2]];
    for (let e = 0; e < 3; e++) {
      const a = tri[e], b = tri[(e + 1) % 3], key = Math.min(a, b) * count + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    const [A, B, C] = tri.map((i) => P.subarray(i * 3, i * 3 + 3));
    const u = [0, 1, 2].map((i) => B[i] - A[i]), v = [0, 1, 2].map((i) => C[i] - A[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = N.subarray(tri[0] * 3, tri[0] * 3 + 3);
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) inward++;
  }
  let holes = 0;
  for (const [key, uses] of edges) if (uses === 1 && P[Math.floor(key / count) * 3 + 1] > -16.5) holes++;
  assert.equal(holes, 0, 'no holes above the neck');

  let off = 0;
  for (let i = 0; i < count; i++) if (Math.abs(sdf(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], p)) > 0.02) off++;
  assert(off / count < 0.02, `vertices lie on the surface (${off} of ${count} do not)`);
  assert(inward / (I.length / 3) < 0.02, `triangles face outwards (${inward} do not)`);
  console.log(`ok  ${name}: ${count} vertices, ${off} off the surface by over 0.2 mm, ${inward} of ${I.length / 3} triangles flipped`);
}

// Hairs are valid, start at the skin and do not run deep into it. A lash root lies on the lid edge, so
// it may be a little further from the skin than a brow root.
function checkHair(name, params) {
  const p = { ...DEFAULTS, ...params }, { positions: P, normals: N, occlusion: O, indices: I } = buildHair(params);
  for (const a of [P, N, O]) assert(a.every(Number.isFinite), 'no invalid numbers in the hair');
  assert(I.every((i) => i < P.length / 3), 'hair indices in range');
  let root = 0, deep = 0;
  for (let i = 0; i < P.length / 3; i++) {
    const d = sdf(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], p);
    if (i % 18 < 3) root = Math.max(root, Math.abs(d)); // each hair has 6 rings of 3 vertices
    deep = Math.max(deep, -d);
  }
  console.log(`${root < 0.3 && deep < 0.2 ? 'ok ' : 'BAD'} hair, ${name}: ${P.length / 54} hairs, roots within ${(root * 10).toFixed(1)} mm of the skin, at most ${(deep * 10).toFixed(1)} mm inside it`);
  assert(root < 0.3 && deep < 0.2, 'hairs sit on the skin');
}

if (mine()) checkMesh('default face', {});
if (mine()) {
  checkHair('default face', {});
  for (const key of Object.keys(DEFAULTS)) for (const v of key === 'asymmetry' ? [0, 3] : [0.7, 1.3]) checkHair(`${key} ${v}`, { [key]: v });
}
for (const key of Object.keys(DEFAULTS)) {
  const [lo, hi] = key === 'asymmetry' ? [0, 3] : [0.7, 1.3];
  if (mine()) checkMesh(`${key} ${lo}`, { [key]: lo });
  if (mine()) checkMesh(`${key} ${hi}`, { [key]: hi });
}

// Skipping empty blocks must not change the result.
if (mine()) {
  const fast = buildHead({}, 0.24), slow = buildHead({}, 0.24, false);
  assert.deepEqual(fast.indices, slow.indices);
  assert.deepEqual(fast.positions, slow.positions);
  console.log('ok  skipping empty space gives the same mesh as the full grid');
}

// The rest takes no time, so one part does it.
if (part !== 1) process.exit(0);

// The two lines of sight meet at the target.
const target = [6, 4, 60];
gazeDirections(target).forEach((g, i) => {
  const s = (target[2] - EYE.z) / g[2];
  assert(Math.abs((i ? 1 : -1) * EYE.x + g[0] * s - target[0]) < 1e-9 && Math.abs(g[1] * s - target[1]) < 1e-9);
});
console.log('ok  both eyes meet at the target');

// The matrix agrees with a direct perspective projection.
for (const [yaw, pitch] of [[0, 0], [0.7, 0.3], [-2, -0.5]]) {
  const b = cameraBasis(yaw, pitch), aspect = 1.6, m = viewProjection(b, aspect), q = [3, 5, 7];
  const clip = [0, 1, 2, 3].map((r) => m[r] * q[0] + m[4 + r] * q[1] + m[8 + r] * q[2] + m[12 + r]);
  const rel = q.map((v, i) => v - CAMERA.target[i]), dot = (a) => a[0] * rel[0] + a[1] * rel[1] + a[2] * rel[2];
  const d = CAMERA.distance - dot(b.back), f = 1 / Math.tan(CAMERA.fov / 2);
  const depth = (CAMERA.far * (d - CAMERA.near)) / (d * (CAMERA.far - CAMERA.near));
  [(f / aspect) * dot(b.right) / d, (f * dot(b.up)) / d, depth].forEach((v, i) => assert(Math.abs(clip[i] / clip[3] - v) < 1e-4));
}
console.log('ok  camera matrix');
