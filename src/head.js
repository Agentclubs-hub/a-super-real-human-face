// Procedural head: a signed distance field, turned into a mesh at start-up.
// No scans, images or model files. Plain JavaScript, so it runs in a browser and in Node.
// Units are centimetres. x = to the side, y = up, z = out of the face. Pupils are at y = 0.

export const DEFAULTS = {
  faceWidth: 1, jawWidth: 1, chin: 1, cheek: 1, brow: 1,
  noseLength: 1, noseWidth: 1, lips: 1, eyeOpen: 1, asymmetry: 1,
};

export const EYE = { x: 3.15, y: 0, z: 6.15, r: 1.22 };
const BOUNDS = { min: [-11, -17, -11.6], max: [11, 12.6, 11.8] };

const { sqrt, abs, min, max, sin, exp } = Math;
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

// Smooth curve through points [a, b, c, radius], stored as short straight pieces.
function curve(points, steps = 4) {
  const out = [], at = (i) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < steps; k++) {
    const t = k / steps;
    out.push(at(i).map((_, c) => {
      const [a, b, e, f] = [at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c]];
      return b + 0.5 * t * (e - a + t * (2 * a - 5 * b + 4 * e - f + t * (3 * (b - e) + f - a)));
    }));
  }
  out.push(at(points.length - 1));
  return out;
}
function tube(x, y, z, c) {
  let best = 1e9;
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1], b = c[i];
    best = min(best, cap(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], a[3], b[3]));
  }
  return best;
}

// Ridges of the ear as [outwards, up, forwards, radius], in the plane of the ear
const HELIX = curve([[0.02, 0.0, 0.3, 0.12], [0.16, 0.5, 0.95, 0.2], [0.3, 1.5, 1.25, 0.24], [0.4, 2.45, 0.85, 0.25],
  [0.42, 2.95, -0.1, 0.25], [0.4, 2.65, -1.1, 0.25], [0.36, 1.7, -1.7, 0.24], [0.3, 0.5, -1.75, 0.22],
  [0.22, -0.7, -1.4, 0.2], [0.12, -1.7, -0.85, 0.2]]);
const ANTIHELIX = curve([[0.1, 2.15, -0.1, 0.16], [0.2, 1.3, -0.65, 0.24], [0.26, 0.3, -0.88, 0.27],
  [0.24, -0.7, -0.62, 0.26], [0.2, -1.3, -0.05, 0.24]]);
const ANTIHELIX_FRONT = curve([[0.0, 1.5, 0.7, 0.12], [0.1, 1.45, 0.1, 0.17], [0.2, 1.1, -0.65, 0.22]]);

function ear(x, y, z) {
  const qy = y + 1.3, qz = z + 1.6;
  const u = qy * 0.97 - qz * 0.24, v = qz * 0.97 + qy * 0.24;
  const out = x - 6.95 + v * 0.42; // the back edge stands away from the head
  const far = len(out, max(abs(u) - 1.6, 0), v) - 2.4;
  if (far > 2.5) return far; // never more than the true distance
  let e = ell(out, u, v, -0.05, 0.4, -0.25, 0.3, 2.75, 1.6);
  e = su(e, ell(out, u, v, -0.05, -2.2, 0.02, 0.24, 0.8, 0.75), 0.6); // lobe
  e = su(e, ell(out, u, v, -0.75, -0.2, 0.15, 0.8, 1.15, 1.0), 0.3); // behind the bowl
  e = su(e, tube(out, u, v, HELIX), 0.3);
  e = su(e, min(tube(out, u, v, ANTIHELIX), tube(out, u, v, ANTIHELIX_FRONT)), 0.3);
  e = ss(e, ell(out, u, v, 0.45, -0.35, 0.22, 0.75, 0.72, 0.6), 0.25); // bowl
  return su(e, ell(out, u, v, 0.12, -0.6, 1.0, 0.3, 0.5, 0.36), 0.25); // tragus
}

const bell = (v, c, w) => exp(-(((v - c) / w) ** 2));
// Height above the line where the lips meet; ax is 0 in the middle and 1 at the corner
const aboveLips = (x, y, ax) => y + 6.72 + 0.07 * bell(x, 0, 0.5) - 0.05 * bell(x, 1.15, 0.6) - 0.05 * ax ** 4;
// Nostril: a short tube that leans inwards and back as it goes up
const nostril = (x, y, z, nw, ty) => cap(x, y, z, 0.66 * nw, ty - 1.4, 8.05, 0.48 * nw, ty - 0.3, 8.4, 0.28, 0.2);

// Lid opening in the plane of the face, seen from the eye: half width, height above and below
const LID = { hw: 1.42, up: 0.41, lo: 0.52 };
const arc = (h) => (LID.hw * LID.hw + h * h) / (2 * h); // radius of the circle through both corners

// Point on the edge of a lid. t runs from the nose (-1) to the outer corner (1). Used for the lashes.
export function lidEdge(t, upper, p = DEFAULTS) {
  const h = (upper ? LID.up : LID.lo) * p.eyeOpen, r = arc(h), x = t * LID.hw;
  const y = sqrt(r * r - x * x) - r + h;
  return [x, upper ? y : -y];
}

// Soft dent or bump: 1 at the centre, fading out over the radii. For relief on the large masses.
const spot = (x, y, z, cx, cy, cz, rx, ry, rz) => exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2 - ((z - cz) / rz) ** 2);

// A fold seen from the front, along a line through points [x, y]: a crease with a soft roll on its
// outer side. Returns the change in distance, so a positive value is a dent.
function fold(x, y, line, width, roll) {
  let best = 1e9, side = 0, along = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], dx = line[i][0] - ax, dy = line[i][1] - ay, l2 = dx * dx + dy * dy;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    const ox = x - ax - dx * t, oy = y - ay - dy * t, q = sqrt(ox * ox + oy * oy);
    if (q < best) { best = q; side = dx * oy < dy * ox ? -q : q; along = (i - 1 + t) / (line.length - 1); }
  }
  if (best > 6 * width) return 0;
  const ends = smooth(0, 0.35, along) * smooth(1, 0.5, along);
  // The dent lies on the line, the roll beside it
  return ends * (exp(-((best / width) ** 2)) - roll * exp(-(((side - 1.9 * width) / (1.3 * width)) ** 2)));
}
const SMILE_LINE = [[1.8, -3.3], [2.45, -3.9], [2.95, -4.8], [3.3, -5.9], [3.45, -7.2]];
const TEAR_LINE = [[1.75, -0.75], [2.2, -1.35], [2.9, -1.85], [3.9, -2.2]];

export function sdf(px, y, z, p = DEFAULTS) {
  // Slight left/right difference, fading out towards the back of the head.
  // The square root is abs() with a rounded corner, so there is no crease down the middle.
  const sx = px + p.asymmetry * 0.12 * sin(y * 0.33) * clamp(z / 8, 0, 1);
  const x = sqrt(sx * sx + 0.03);
  const w = p.faceWidth, j = p.jawWidth;

  // Skull: braincase, a flatter forehead in front, and the back of the head
  let d = ell(x, y, z, 0, 3.7, -2.0, 7.45, 7.55, 8.0);
  d = su(d, ell(x, y, z, 0, 4.0, 2.1, 5.8, 5.3, 6.2), 2.2);
  d = su(d, ell(x, y, z, 0, 2.2, -5.2, 5.6, 5.2, 5.3), 2.5);

  // Face: midface, lower jaw from the angle to the chin, cheekbone with the arch to the ear
  d = su(d, ell(x, y, z, 0, -2.4, 1.6, 6.0 * w, 6.2, 6.1), 2.4);
  d = su(d, ell(x, y, z, 0, -6.6, 3.2, 4.3 * j, 3.7, 4.6), 2.2);
  d = su(d, cap(x, y, z, 5.2 * j, -2.5, -0.6, 4.6 * j, -6.5, 0.1, 0.8, 0.6), 2.8);
  d = su(d, cap(x, y, z, 4.6 * j, -6.5, 0.1, 1.5 * j, -10.0, 6.1, 0.7, 1.05), 2.8);
  d = su(d, ell(x, y, z, 4.0 * j, -5.0, 1.4, 1.6, 2.8, 2.3), 2.6); // chewing muscle
  d = su(d, ell(x, y, z, 0, -10.0, 6.75, 1.75 * j, 1.25 * p.chin, 1.45 * p.chin), 1.3);
  d = su(d, cap(x, y, z, 4.0 * w, -2.15, 5.3, 6.2 * (0.7 + 0.3 * w), -1.4, 0.6, 0.85 * p.cheek, 0.35), 2.8);
  d = su(d, ell(x, y, z, 3.4 * w, -4.4, 4.7, 2.1, 2.5, 2.4), 2.4);
  d = su(d, ell(x, y, z, 4.7, 0.2, 4.0, 1.0, 1.6, 1.6), 2.6); // outer rim of the socket

  // Neck. The back leans forwards from the shoulders up to the skull.
  if (y < 1) {
    d = su(d, cap(x, y, z, 0, -7, -2.5, 0, -19, -4.0, 4.5, 4.9), 2.2);
    d = su(d, cap(x, y, z, 5.0, -4.4, -2.9, 0.9, -18.6, 0.9, 0.6, 0.7), 1.5); // sternomastoid
    d = su(d, cap(x, y, z, 1.6, -4.0, -6.2, 7.6, -20.5, -5.6, 0.9, 2.3), 3.2); // trapezius
    d = su(d, ell(x, y, z, 0, -13.4, 1.0, 0.6, 1.1, 0.7), 1.5); // larynx
  }

  // Brow ridge and eye socket
  d = su(d, cap(x, y, z, 1.3, 1.75, 7.35, 4.6, 1.6, 4.8, 0.55 * p.brow, 0.3 * p.brow), 2.4);
  d = su(d, ell(x, y, z, 0, 2.1, 7.0, 1.5, 0.9, 1.0 + 0.45 * p.brow), 1.4); // between the brows
  d = ss(d, ell(x, y, z, 2.85, -0.1, 8.5, 1.7, 1.15, 1.7), 1.4);

  if (z > 0) {
    const f = smooth(0, 2, z);
    d += f * 0.1 * spot(x, y, z, 6.4, 2.8, 3.0, 2, 2.6, 2.8); // temple
    d += f * 0.12 * spot(x, y, z, 5.0 * w, -5.3, 4.2, 1.6, 1.7, 2.4); // below the cheekbone
    d -= f * 0.08 * spot(x, y, z, 2.4, 5.0, 7.0, 2.2, 1.6, 3); // forehead bosses
  }

  // Nose: bridge with flat sides, tip, wings with a crease behind them, nostrils
  const nw = p.noseWidth, ty = -3.45 * p.noseLength;
  d = su(d, cap(x, y, z, 0, 0.2, 7.3, 0, ty + 0.45, 9.45, 0.48, 0.62), 1.4);
  d = su(d, cap(x, y, z, 0.5 * nw, -0.6, 7.1, 0.9 * nw, ty + 0.1, 8.2, 0.4, 0.58), 1.3); // side wall
  d = su(d, ell(x, y, z, 0.25 * nw, ty + 0.05, 9.45, 0.72 * nw, 0.7, 0.75), 1.1);
  d = su(d, ell(x, y, z, 1.18 * nw, ty - 0.45, 8.55, 0.5, 0.6, 0.95), 0.8);
  d = su(d, cap(x, y, z, 0, ty - 0.45, 9.55, 0, ty - 1.05, 8.2, 0.32, 0.4), 0.55); // wall between the nostrils
  if (z > 5) {
    d = ss(d, nostril(x, y, z, nw, ty), 0.22);
    const wy = (y - ty + 0.35) / 0.62, wx = (x - (1.78 - 0.32 * wy * wy) * nw) / 0.2;
    d += 0.09 * exp(-wx * wx - wy * wy); // crease behind the wing
  }

  // Mouth: a soft muzzle, then the lips as a relief on it. t runs from the parting line (0) to the
  // edge of the red (1), so size, outline and fullness are separate numbers.
  d = su(d, ell(x, y, z, 0, -6.5, 6.0, 2.8, 2.3, 2.25), 1.9);
  if (z > 4 && y > -10.5 && y < 0) {
    const front = smooth(4, 6, z), g = bell;
    if (y > -10 && y < -4) {
      const l = p.lips, ax = min(x / 2.6, 1), taper = 1 - ax * ax, wide = sqrt(taper + 0.02) - 0.14;
      const v = aboveLips(x, y, ax);
      const hu = 0.1 + l * (0.52 * wide + 0.08 * g(x, 0.5, 0.32) - 0.06 * g(x, 0, 0.22));
      const hl = 0.1 + l * (0.92 * wide - 0.08 * g(x, 0, 0.6));
      const t = v > 0 ? v / hu : -v / hl, full = smooth(0, 0.75, taper);
      // The lips turn in at the parting line and run out flat at the edge of the red. Both have the
      // same height at t = 0 (0.664 * 0.24 = 0.398 * 0.4), so there is no step between them.
      const roll = v > 0 ? smooth(-1.1, 0.7, t) * (1 - smooth(0.45, 1.6, t)) : smooth(-0.342, 0.45, t) * (1 - smooth(0.35, 1.4, t));
      d -= front * full * l * roll * (v > 0 ? 0.24 : 0.4);
      d -= front * full * 0.035 * g(t, v > 0 ? 1.08 : 1.02, 0.13); // pale rim around the red
      d += front * 0.09 * g(v, 0, 0.12) * smooth(0, 0.3, taper); // parting line
      d += front * 0.12 * g(x, 2.72, 0.32) * g(y, -6.7, 0.32); // corner
      d -= front * 0.1 * g(x, 3.2, 0.45) * g(y, -6.9, 0.7); // muscle knot beside the corner
      const lip = smooth(ty - 1.0, ty - 1.5, y) * smooth(-6.3, -5.9, y);
      d += front * lip * (0.1 * g(x, 0, 0.26) - 0.06 * g(x, 0.5, 0.2)); // groove above, with its two ridges
      d += front * 0.3 * g(y, -8.55, 0.5) * g(x, 0, 1.9); // hollow below
      d += front * 0.04 * g(x, 0, 0.3) * g(y, -10, 0.7); // faint chin cleft
    }
    d += front * 0.06 * fold(x, y, SMILE_LINE, 0.3, 1.3);
    d += front * 0.05 * fold(x, y, TEAR_LINE, 0.3, -0.4);
  }

  // Eyelids: a dome over the eyeball with an almond-shaped opening. The eyeball is a separate
  // mesh that shows through the opening, so the head needs no hollow behind it.
  const ex = x - EYE.x, ey = y - EYE.y, ez = z - EYE.z, er = len(ex, ey, ez);
  if (er < 4) {
    // Opening = overlap of two circles, extruded forwards. Outer corner slightly higher.
    const ly = ey - 0.07 * ex, up = LID.up * p.eyeOpen, lo = LID.lo * p.eyeOpen, ru = arc(up), rl = arc(lo);
    d = su(d, max(er - EYE.r - 0.17, -(ez + 0.2)), 0.45);
    const c = (ly - 0.8 + 0.16 * ex * ex) / 0.13, on = clamp(1.9 - abs(ex), 0, 1) * clamp(ez, 0, 1);
    d += 0.13 * exp(-c * c) * on; // fold of the upper lid
    d -= 0.16 * bell(ly - 0.05 * ex, 1.2 - 0.1 * ex * ex, 0.33) * bell(ex, 0.5, 1.5) * clamp(ez + 0.5, 0, 1); // skin resting on it
    const under = (ly + 0.92 - 0.14 * ex * ex) / 0.16;
    d += 0.035 * exp(-under * under) * on; // fold of the lower lid
    const open = max(len(ex, ly - up + ru, 0) - ru, len(ex, ly + lo - rl, 0) - rl, 0.38 - ez); // the floor at 0.38 closes the corners beside the ball
    d = ss(d, open, 0.12);
    d = su(d, ell(ex, ly, ez, -1.3, -0.03, 0.42, 0.2, 0.14, 0.17), 0.1); // pink corner
  }

  if (x > 4) d = su(d, ear(x, y, z), 0.45);
  return y < -14 ? ss(d, y + 16.3, 0.4) : d; // flat cut below the neck
}

// Ambient occlusion: how much closer the surface is than it would be over open ground.
// 1 = open, 0 = closed in.
export function occlusion(x, y, z, nx, ny, nz, p = DEFAULTS) {
  let o = 0, weight = 0.55;
  for (const h of [0.15, 0.4, 0.9, 1.8]) {
    o += weight * clamp((h - sdf(x + nx * h, y + ny * h, z + nz * h, p)) / h, 0, 1);
    weight *= 0.75;
  }
  // The parting line and the nostrils are finer than these probes, so they are darkened directly.
  let dark = 0;
  if (z > 6 && y < -2 && y > -8) {
    const sx = x + p.asymmetry * 0.12 * sin(y * 0.33), a = sqrt(sx * sx + 0.03), ax = min(a / 2.6, 1);
    dark = 0.95 * bell(aboveLips(a, y, ax), 0, 0.075) * smooth(0, 0.25, 1 - ax * ax);
    dark = max(dark, 0.95 * smooth(0.09, -0.03, nostril(a, y, z, p.noseWidth, -3.35 * p.noseLength)));
  }
  // Skin is never black in a crease. Between the lids the probes meet the solid head where there
  // is really an eyeball, so they count for less there.
  const eye = len(sqrt(x * x + 0.03) - EYE.x, y - EYE.y, z - EYE.z);
  return clamp(1 - o, 0.18 + 0.3 * smooth(1.75, 1.45, eye), 1) * (1 - dark);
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

// Grid lines along one axis. Inside each [from, to, factor] the step is cell * factor, elsewhere 2 * cell.
function gridLines(lo, hi, zones, cell) {
  const out = [lo];
  while (out[out.length - 1] < hi) {
    const v = out[out.length - 1], zone = zones.find(([a, b]) => v >= a && v < b);
    out.push(v + cell * (zone ? zone[2] : 2));
  }
  return out;
}

// Naive surface nets on a grid that is finer around the eyes, nose and mouth. Then each
// vertex is moved onto the exact surface. The mesh is open at the bottom of the neck.
export function buildHead(params = {}, cell = 0.12, skipEmpty = true) {
  const p = { ...DEFAULTS, ...params };
  const xs = gridLines(BOUNDS.min[0], BOUNDS.max[0], [[-8.8, -6, 1], [-4.9, 4.9, 0.7], [6, 8.8, 1]], cell);
  const ys = gridLines(BOUNDS.min[1], BOUNDS.max[1], [[-7.7, -5.9, 0.5], [-0.8, 1.2, 0.5], [-9, 3, 1]], cell);
  const zs = gridLines(BOUNDS.min[2], BOUNDS.max[2], [[-4.4, 0.2, 1], [6, 8.8, 0.7], [5, 12, 1]], cell);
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
