// Procedural head: a signed distance field, turned into a mesh at start-up.
// No scans, images or model files. Plain JavaScript, so it runs in a browser and in Node.
// Units are centimetres. x = to the side, y = up, z = out of the face. Pupils are at y = 0.

export const DEFAULTS = {
  faceWidth: 1, jawWidth: 1, chin: 1, cheek: 1, brow: 1,
  noseLength: 1, noseWidth: 1, lips: 1, eyeOpen: 1, asymmetry: 1,
};

export const EYE = { x: 3.15, y: 0, z: 6.15, r: 1.22 };
const BOUNDS = { min: [-9.6, -17, -11.6], max: [9.6, 12.6, 11.8] };

const { sqrt, abs, min, max, sin } = Math;
const len = (x, y, z) => sqrt(x * x + y * y + z * z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Smooth union and smooth subtraction (polynomial). k is the blend width in cm.
function su(a, b, k) {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
}
function ss(a, b, k) { return -su(-a, b, k); } // a with b removed

// 0 at a, 1 at b, smooth in between. a may be larger than b.
function smooth(a, b, v) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Approximate distance to an ellipsoid with centre c and radii r.
function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  x -= cx; y -= cy; z -= cz;
  const k0 = len(x / rx, y / ry, z / rz);
  const k1 = len(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

// Segment a-b whose radius goes from ra to rb.
function cap(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return len(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ra - (rb - ra) * t;
}

export function sdf(px, y, z, p = DEFAULTS) {
  // Slight left/right difference, fading out towards the back of the head.
  // The square root is abs() with a rounded corner, so there is no crease down the middle.
  const sx = px + p.asymmetry * 0.12 * sin(y * 0.33) * clamp(z / 8, 0, 1);
  const x = sqrt(sx * sx + 0.03);
  const w = p.faceWidth, j = p.jawWidth;

  // Large masses
  let d = ell(x, y, z, 0, 3.3, -1.3, 7.3, 8.3, 9.4);
  d = su(d, ell(x, y, z, 0, 3.6, 1.6, 6.3, 5.6, 6.5), 2);
  d = su(d, ell(x, y, z, 0, -3.0, 1.6, 6.1 * w, 6.4, 6.3), 2.5);
  d = su(d, cap(x, y, z, 5.0 * j, -5.6, -0.4, 1.5 * j, -9.9, 5.6, 1.3, 1.25), 3);
  d = su(d, ell(x, y, z, 0, -7.2, 3.6, 3.9 * j, 3.4, 4.3), 2.2);
  d = su(d, ell(x, y, z, 0, -9.9, 6.3, 1.9 * j, 1.35 * p.chin, 1.55 * p.chin), 1.6);
  d = su(d, ell(x, y, z, 3.6 * w, -5.2, 3.6, 2.2, 2.4, 2.9), 2.4);
  d = su(d, ell(x, y, z, 4.3 * w, -2.5, 4.5, 1.7, 1.3 * p.cheek, 1.9 * p.cheek), 2.8);
  d = su(d, cap(x, y, z, 0, -7, -3.2, 0, -19, -4.8, 4.8, 5.4), 2.2);

  // Brow and eye socket
  d = su(d, cap(x, y, z, 1.2, 1.7, 7.0, 4.9, 1.9, 5.0, 0.62 * p.brow, 0.5 * p.brow), 2);
  d = ss(d, ell(x, y, z, 3.1, -0.1, 8.0, 1.9, 1.15, 1.6), 1.3);

  // Nose
  const nw = p.noseWidth, ty = -3.35 * p.noseLength;
  d = su(d, cap(x, y, z, 0, 0.9, 7.0, 0, ty, 8.85, 0.65, 0.8), 1.6);
  d = su(d, ell(x, y, z, 0, ty - 0.1, 9.2, 0.85 * nw, 0.72, 0.85), 0.9);
  d = su(d, ell(x, y, z, 1.12 * nw, ty - 0.5, 8.2, 0.6, 0.6, 0.95), 0.8);
  d = ss(d, ell(x, y, z, 0.58 * nw, ty - 0.95, 8.75, 0.27, 0.45, 0.5), 0.3);

  // Mouth: a soft muzzle, the groove above the lip, two lips and the line between them
  d = su(d, ell(x, y, z, 0, -6.4, 6.0, 2.7, 2.0, 2.05), 1.6);
  const l = p.lips, zb = z + 0.12 * x * x; // lips curve back around the teeth
  d = su(d, cap(x, y, zb, 0.45, -6.2, 8.12, 2.4, -6.68, 7.95, 0.52 * l, 0.1), 0.25);
  d = su(d, cap(x, y, zb, 0, -7.28, 7.98, 1.9, -6.95, 7.85, 0.62 * l, 0.16), 0.25);
  if (z > 5) {
    const gap = (y + 6.7 - 0.06 * sin(x * 2.2)) / 0.13;
    d += 0.3 * Math.exp(-gap * gap) * smooth(2.75, 2.1, x);
    const px2 = x / 0.3;
    d += 0.13 * Math.exp(-px2 * px2) * smooth(ty - 1.2, ty - 1.7, y) * smooth(-6.2, -5.7, y);
    const fold = (y + 8.35) / 0.45, fx = x / 1.7;
    d += 0.22 * Math.exp(-fold * fold - fx * fx); // hollow under the lower lip
  }

  // Eyelids: a dome over the eyeball with an almond-shaped opening. The eyeball is a separate
  // mesh that shows through the opening, so the head needs no hollow behind it.
  const ex = x - EYE.x, ey = y - EYE.y, ez = z - EYE.z, er = len(ex, ey, ez);
  if (er < 4) {
    // Opening = overlap of two circles, extruded forwards. Outer corner slightly higher.
    const ly = ey - 0.07 * ex, hw = 1.42, up = 0.47 * p.eyeOpen, lo = 0.42 * p.eyeOpen;
    const ru = (hw * hw + up * up) / (2 * up), rl = (hw * hw + lo * lo) / (2 * lo);
    d = su(d, max(er - EYE.r - 0.2, -(ez + 0.2)), 0.5);
    const c = (ly - 0.95 + 0.17 * ex * ex) / 0.14; // fold of the upper lid
    d += 0.13 * Math.exp(-c * c) * clamp(1.9 - abs(ex), 0, 1) * clamp(ez, 0, 1);
    const open = max(len(ex, ly - up + ru, 0) - ru, len(ex, ly + lo - rl, 0) - rl, 0.1 - ez);
    d = ss(d, open, 0.16);
  }

  // Ear: a tilted disc with a raised rim, a bowl and a lobe
  if (x > 4.5) {
    const qy = y + 1.3, qz = z + 1.6;
    const u = qy * 0.97 - qz * 0.24, v = qz * 0.97 + qy * 0.24;
    const out = x - 7.0 + v * 0.42; // the back edge stands away from the head
    let e = ell(out, u, v, 0, 0.3, 0, 0.55, 3.0, 1.75);
    e = ss(e, ell(out, u, v, 0.6, 0.65, 0.05, 0.5, 2.25, 1.15), 0.25);
    e = su(e, ell(out, u, v, 0.12, 0.7, 0.1, 0.32, 1.45, 0.5), 0.35);
    e = ss(e, ell(out, u, v, 0.3, -0.45, 0.5, 0.6, 0.75, 0.55), 0.25);
    e = su(e, ell(out, u, v, 0, -2.35, 0.35, 0.36, 0.75, 0.7), 0.5);
    d = su(d, e, 0.6);
  }
  return d;
}

// Ambient occlusion: how much closer the surface is than it would be over open ground.
// 1 = open, 0 = closed in.
export function occlusion(x, y, z, nx, ny, nz, p = DEFAULTS) {
  let o = 0, weight = 0.55;
  for (const h of [0.15, 0.4, 0.9, 1.8]) {
    o += weight * clamp((h - sdf(x + nx * h, y + ny * h, z + nz * h, p)) / h, 0, 1);
    weight *= 0.75;
  }
  return clamp(1 - o, 0, 1);
}

function gradient(x, y, z, p, out) {
  const e = 0.02;
  out[0] = (sdf(x + e, y, z, p) - sdf(x - e, y, z, p)) / (2 * e);
  out[1] = (sdf(x, y + e, z, p) - sdf(x, y - e, z, p)) / (2 * e);
  out[2] = (sdf(x, y, z + e, p) - sdf(x, y, z - e, p)) / (2 * e);
  return len(out[0], out[1], out[2]) || 1;
}

const mesh = (pos, nor, ao, idx) => ({
  positions: new Float32Array(pos), normals: new Float32Array(nor),
  occlusion: new Float32Array(ao), indices: new Uint32Array(idx),
});

// Grid lines along one axis: step `cell` between a and b, twice that elsewhere.
function gridLines(lo, hi, a, b, cell) {
  const out = [lo];
  while (out[out.length - 1] < hi) {
    const v = out[out.length - 1];
    out.push(v + (v >= a && v < b ? cell : 2 * cell));
  }
  return out;
}

// Naive surface nets on a grid that is finer around the eyes, nose and mouth. Then each
// vertex is moved onto the exact surface. The mesh is open at the bottom of the neck.
export function buildHead(params = {}, cell = 0.12, skipEmpty = true) {
  const p = { ...DEFAULTS, ...params };
  const xs = gridLines(BOUNDS.min[0], BOUNDS.max[0], -5, 5, cell);
  const ys = gridLines(BOUNDS.min[1], BOUNDS.max[1], -9, 2.4, cell);
  const zs = gridLines(BOUNDS.min[2], BOUNDS.max[2], 5, 12, cell);
  const nx = xs.length, ny = ys.length, nz = zs.length;
  const f = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const B = 4; // a block far from the surface gets one value instead of 64
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const i1 = min(i + B, nx), j1 = min(j + B, ny), k1 = min(k + B, nz);
    const hx = (xs[i1 - 1] - xs[i]) / 2, hy = (ys[j1 - 1] - ys[j]) / 2, hz = (zs[k1 - 1] - zs[k]) / 2;
    const mid = sdf(xs[i] + hx, ys[j] + hy, zs[k] + hz, p);
    const far = skipEmpty && abs(mid) > 2 * len(hx, hy, hz) + 0.3;
    for (let c = k; c < k1; c++) for (let b = j; b < j1; b++) for (let a = i; a < i1; a++) {
      f[at(a, b, c)] = far ? mid : sdf(xs[a], ys[b], zs[c], p);
    }
  }

  const corner = (i, j, k, c) => f[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
  const id = new Int32Array(f.length).fill(-1);
  const pos = [], nor = [], ao = [], idx = [], g = [0, 0, 0];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) if (corner(i, j, k, c) < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let c = 0; c < 8; c++) for (let ax = 1; ax < 8; ax <<= 1) {
      if (c & ax || ((mask >> c) & 1) === ((mask >> (c | ax)) & 1)) continue;
      const a = corner(i, j, k, c), t = a / (a - corner(i, j, k, c | ax));
      sx += (c & 1) + (ax === 1 ? t : 0);
      sy += ((c >> 1) & 1) + (ax === 2 ? t : 0);
      sz += (c >> 2) + (ax === 4 ? t : 0);
      m++;
    }
    const hx = xs[i + 1] - xs[i], hy = ys[j + 1] - ys[j], hz = zs[k + 1] - zs[k], h = min(hx, hy, hz);
    const start = [xs[i] + (sx / m) * hx, ys[j] + (sy / m) * hy, zs[k] + (sz / m) * hz];
    const v = [...start];
    for (let it = 0; it < 4; it++) {
      const d = sdf(v[0], v[1], v[2], p), gl = gradient(v[0], v[1], v[2], p, g);
      const s = clamp(d / gl, -h / 2, h / 2) / gl;
      for (let a = 0; a < 3; a++) v[a] = clamp(v[a] - g[a] * s, start[a] - h * 0.6, start[a] + h * 0.6);
    }
    const gl = gradient(v[0], v[1], v[2], p, g);
    id[at(i, j, k)] = pos.length / 3;
    pos.push(v[0], v[1], v[2]);
    nor.push(g[0] / gl, g[1] / gl, g[2] / gl);
    ao.push(occlusion(v[0], v[1], v[2], g[0] / gl, g[1] / gl, g[2] / gl, p));
  }

  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = f[at(i, j, k)] < 0;
    if (s !== f[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== f[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== f[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  return mesh(pos, nor, ao, idx);
}

// Both eyeballs. The iris is painted by the shader from the gaze direction.
export function buildEyes(seg = 48) {
  const pos = [], nor = [], ao = [], idx = [], r = EYE.r;
  for (const side of [-1, 1]) {
    const base = pos.length / 3;
    for (let a = 0; a <= seg; a++) for (let b = 0; b <= seg; b++) {
      const t = (a / seg) * Math.PI, u = (b / seg) * 2 * Math.PI;
      const v = [sin(t) * Math.cos(u), Math.cos(t), sin(t) * sin(u)];
      nor.push(...v);
      ao.push(1 - 0.55 * smooth(0.05, 0.5, v[1])); // shade from the upper lid
      pos.push(side * EYE.x + v[0] * r, EYE.y + v[1] * r, EYE.z + v[2] * r);
    }
    for (let a = 0; a < seg; a++) for (let b = 0; b < seg; b++) {
      const q = base + a * (seg + 1) + b, s = q + seg + 1;
      idx.push(q, q + 1, s, q + 1, s + 1, s);
    }
  }
  return mesh(pos, nor, ao, idx);
}

// Direction in which each eye looks, so that both meet at the target. Limited to about 30 degrees.
export function gazeDirections(target) {
  return [-1, 1].map((side) => {
    const d = [target[0] - side * EYE.x, target[1] - EYE.y, max(target[2] - EYE.z, 1)];
    const flat = len(d[0], d[1], 0), limit = 0.58 * d[2];
    if (flat > limit) { d[0] *= limit / flat; d[1] *= limit / flat; }
    const l = len(d[0], d[1], d[2]);
    return d.map((v) => v / l);
  });
}
