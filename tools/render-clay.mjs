// Renders the head on the CPU, without a browser or a GPU, to check the shape.
// Usage: node tools/render-clay.mjs out.png [yaw,yaw,...] [zoom] [centreY] [key=value ...]
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { buildHead, buildEyes, gazeDirections, EYE } from '../src/head.js';
import { buildHair } from '../src/hair.js';

const [out = 'clay.png', yaws = '0,40,90', zoom = '1', centre = '-1.5', ...rest] = process.argv.slice(2);
const params = Object.fromEntries(rest.map((s) => [s.split('=')[0], Number(s.split('=')[1])]));
const views = yaws.split(',').map(Number);
const S = 2, W = 480 * S, H = 620 * S, dist = 95, full = W * views.length;
const scale = H * 2.95 * Number(zoom); // about 19 degrees of vertical field of view at zoom 1
const head = buildHead(params), hair = buildHair(params), eyes = buildEyes(), gaze = gazeDirections([0, 0, dist]);
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const inner = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
const KEY = norm([-0.55, 0.6, 0.65]), FILL = norm([0.8, 0.1, 0.5]);
const img = new Float32Array(full * H * 3).fill(0.1);

// Colour and reflection of the eye. Same formulas as fsEye in src/shader.js.
function eyeColor(n, gaze, turn) {
  const r = Math.acos(Math.min(1, inner(n, gaze))) * EYE.r;
  const side = norm(cross([0, 1, 0], gaze)), a = Math.atan2(inner(n, cross(gaze, side)), inner(n, side)), { sin } = Math;
  const fibre = 0.5 + 0.2 * sin(a * 37 + 3 * sin(a * 5)) + 0.18 * sin(a * 71 + r * 9) + 0.12 * sin(a * 23 - r * 14);
  let iris = blend([0.10, 0.055, 0.03], [0.30, 0.18, 0.09], fibre);
  iris = blend(iris, [0.34, 0.20, 0.08], 0.5 * (1 - smooth(0.22, 0.36, r))).map((c) => c * (1 - 0.75 * smooth(0.46, 0.58, r)));
  const white = blend([0.66, 0.62, 0.58], [0.54, 0.41, 0.36], smooth(0.9, 1.6, r));
  const color = blend([0.01, 0.01, 0.01], blend(iris, white, smooth(0.55, 0.63, r)), smooth(0.18, 0.21, r));
  const bulge = 1 - smooth(0.5, 0.66, r), ng = inner(n, gaze);
  const v = turn(norm(n.map((c, i) => c + 0.55 * bulge * (c - gaze[i] * ng))));
  const z = 2 * v[2] * v[2] - 1;
  const lamp = Math.max(Math.abs((2 * v[2] * v[0]) / Math.max(z, 0.05) + 0.62), Math.abs((2 * v[2] * v[1]) / Math.max(z, 0.05) - 0.62));
  return [color, z < 0.05 ? 0 : bulge * (1 - smooth(0.17, 0.25, lamp))];
}

views.forEach((deg, vi) => {
  const a = (deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  const depth = new Float32Array(W * H).fill(1e9);
  const draw = (m, isEye, base = [0.62, 0.58, 0.54]) => {
    const n = m.positions.length / 3, s = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = m.positions.subarray(i * 3, i * 3 + 3), d = dist - (z * ca + x * sa);
      s[i * 3] = W / 2 + ((x * ca - z * sa) * scale) / d;
      s[i * 3 + 1] = H / 2 - ((y - Number(centre)) * scale) / d;
      s[i * 3 + 2] = d;
    }
    for (let t = 0; t < m.indices.length; t += 3) {
      const I = [m.indices[t], m.indices[t + 1], m.indices[t + 2]];
      const [A, B, C] = I.map((i) => s.subarray(i * 3, i * 3 + 3));
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;
      const lo = (k) => Math.max(0, Math.ceil(Math.min(A[k], B[k], C[k])));
      const hi = (k, size) => Math.min(size - 1, Math.floor(Math.max(A[k], B[k], C[k])));
      const mix = (arr, u, v, w) => [0, 1, 2].map((c) => u * arr[I[0] * 3 + c] + v * arr[I[1] * 3 + c] + w * arr[I[2] * 3 + c]);
      for (let y = lo(1); y <= hi(1, H); y++) for (let x = lo(0); x <= hi(0, W); x++) {
        const v = ((x - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) / area;
        const w = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / area, u = 1 - v - w;
        if (u < 0 || v < 0 || w < 0) continue;
        const d = u * A[2] + v * B[2] + w * C[2];
        if (d >= depth[y * W + x]) continue;
        depth[y * W + x] = d;
        const N = norm(mix(m.normals, u, v, w));
        // The lights stay fixed to the camera
        const turn = (q) => [q[0] * ca - q[2] * sa, q[1], q[2] * ca + q[0] * sa];
        let col = base, glint = 0;
        if (isEye) [col, glint] = eyeColor(N, gaze[mix(m.positions, u, v, w)[0] < 0 ? 0 : 1], turn);
        const V = turn(N);
        const dot = (L) => Math.max(0, V[0] * L[0] + V[1] * L[1] + V[2] * L[2]);
        const ao = u * m.occlusion[I[0]] + v * m.occlusion[I[1]] + w * m.occlusion[I[2]];
        const light = (0.85 * dot(KEY) + 0.2 * dot(FILL)) * (0.3 + 0.7 * ao) * smooth(0, 0.15, ao) + (0.16 + 0.06 * V[1]) * ao;
        for (let c = 0; c < 3; c++) img[(y * full + vi * W + x) * 3 + c] = (Math.max(0, col[c] * light) ** (1 / 2.2) + 0.85 * glint * smooth(0.3, 0.7, ao)) ** 2.2;
      }
    }
  };
  draw(head, false);
  draw(eyes, true);
  draw(hair, false, [0.075, 0.052, 0.038]);
});

// Average S x S samples per pixel and write a PNG
const w = full / S, h = H / S, raw = Buffer.alloc((w * 3 + 1) * h);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
  let v = 0;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) v += img[((y * S + j) * full + x * S + i) * 3 + c];
  raw[y * (w * 3 + 1) + 1 + x * 3 + c] = 255 * Math.min(1, v / S / S) ** (1 / 2.2);
}
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(body.length + 8);
  o.writeUInt32BE(data.length);
  body.copy(o, 4);
  o.writeUInt32BE(crc32(body), body.length + 4);
  return o;
};
const header = Buffer.alloc(13);
header.writeUInt32BE(w, 0);
header.writeUInt32BE(h, 4);
header[8] = 8; // bits per channel
header[9] = 2; // RGB
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
writeFileSync(out, Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`${out}: ${head.positions.length / 3} vertices, ${head.indices.length / 3} triangles`);
