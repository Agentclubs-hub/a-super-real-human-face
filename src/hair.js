// Eyebrows and lashes: single hairs, each a thin three-sided tube that ends in a point.
// They grow out of the surface of head.js, so they follow every face shape.
import { DEFAULTS, EYE, sdf, lidEdge } from './head.js';

const { sin, cos, sqrt, max, PI } = Math;
const SEGMENTS = 5;

// Repeatable random numbers (mulberry32), so the same face always gets the same hairs.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const norm = (v) => { const l = sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2) || 1; return v.map((a) => a / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// First point of the skin on the way from the front to the back
function skinZ(x, y, p, from = 10) {
  let z = from;
  for (let i = 0; i < 60; i++) {
    const d = sdf(x, y, z, p);
    if (d < 0.002) break;
    z -= d * 0.7;
  }
  return z;
}

export function buildHair(params = {}) {
  const p = { ...DEFAULTS, ...params }, rnd = random(7);
  const pos = [], nor = [], ao = [], idx = [];

  function strand(points, radius, shade) {
    const base = pos.length / 3, n = points.length;
    points.forEach((q, i) => {
      const a = points[max(i - 1, 0)], b = points[Math.min(i + 1, n - 1)];
      const dir = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const side = norm(cross(dir, [0.1, 0.2, 1])), up = cross(side, dir), r = radius * (1 - (i / (n - 1)) ** 2 * 0.9);
      for (let k = 0; k < 3; k++) {
        const c = cos((k * 2 * PI) / 3), s = sin((k * 2 * PI) / 3), m = [0, 1, 2].map((e) => side[e] * c + up[e] * s);
        nor.push(...m);
        pos.push(q[0] + m[0] * r, q[1] + m[1] * r, q[2] + m[2] * r);
        ao.push(shade * (0.75 + (0.25 * i) / (n - 1)));
      }
      if (i === 0) return;
      for (let k = 0; k < 3; k++) {
        const u = base + (i - 1) * 3 + k, v = base + (i - 1) * 3 + ((k + 1) % 3);
        idx.push(u, v, u + 3, v, v + 3, u + 3);
      }
    });
  }

  for (const side of [-1, 1]) {
    // Brow. t runs from the nose to the temple, s from the lower (-1) to the upper edge (1).
    for (let i = 0; i < 520; i++) {
      const t = rnd() ** 0.9, s = (rnd() + rnd()) - 1;
      const half = 0.42 * (1 - 0.72 * t) * Math.min(1, 0.55 + t * 4);
      const x = 1.25 + 3.6 * t, y = 1.42 + 0.62 * sin(PI * Math.min(t / 1.3, 1)) ** 1.5 - 0.35 * t * t + s * half;
      // Upright at the nose, then outwards; the upper hairs lean down and the lower ones up.
      const lean = 1.25 * (1 - t) ** 5 - 0.28 * t - 0.4 * s * Math.min(1, t * 3) + 0.22 * (rnd() - 0.5) + 0.12;
      const long = (0.5 + 0.35 * rnd()) * (1 - 0.35 * t), points = [];
      for (let k = 0; k <= SEGMENTS; k++) {
        const f = k / SEGMENTS, turn = lean - 0.35 * f * lean;
        const px = side * (x + long * f * cos(turn)), py = y + long * f * sin(turn);
        points.push([px, py, skinZ(px, py, p) + 0.015 + 0.09 * f * (0.5 + rnd() * 0.2)]);
      }
      strand(points, 0.011 + 0.004 * rnd(), 0.55 + 0.45 * rnd());
    }

    // Lashes, from the edge of each lid, in loose groups
    for (const upper of [true, false]) {
      const count = upper ? 100 : 40;
      for (let i = 0; i < count; i++) {
        const group = (Math.round(i / 5) * 5) / count; // hairs of one group lean together
        const t = -0.9 + 1.84 * ((i + rnd() * 0.8) / count), aim = -0.9 + 1.84 * group;
        const [ex, ly] = lidEdge(t, upper, p), ey = ly + 0.07 * ex;
        const flat = ex * ex + ey * ey, r = EYE.r + 0.13;
        const root = [side * (EYE.x + ex), EYE.y + ey, EYE.z + sqrt(max(r * r - flat, 0.16))];
        const long = (upper ? 0.62 + 0.25 * max(t, 0) : 0.36) * (0.55 + 0.55 * rnd()) * (1 - 0.35 * t * t);
        const out = 0.55 * t + 0.9 * (aim - t) + 0.3 * (rnd() - 0.5), points = [];
        for (let k = 0; k <= SEGMENTS; k++) {
          const f = k / SEGMENTS, rise = upper ? -0.1 * f + 0.75 * f * f : -0.35 * f - 0.2 * f * f;
          points.push([root[0] + side * long * out * f, root[1] + long * rise, root[2] + long * f * (upper ? 0.95 - 0.25 * f : 0.75)]);
        }
        strand(points, upper ? 0.0085 : 0.006, 0.6);
      }
    }
  }
  return {
    positions: new Float32Array(pos), normals: new Float32Array(nor),
    occlusion: new Float32Array(ao), indices: new Uint32Array(idx),
  };
}
