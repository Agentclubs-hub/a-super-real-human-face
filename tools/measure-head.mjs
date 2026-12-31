// Compares our head with measured averages. Run: node tools/measure-head.mjs [key=value ...]
// Averages and standard deviations in mm: 2,544 men (some rows slightly fewer), Table 8 in Anthrotech, "A Head-and-Face
// Anthropometric Survey of U.S. Respirator Users", 2004, prepared for NIOSH:
// https://nap.nationalacademies.org/resource/11815/Anthrotech_report.pdf
// Our landmarks are found by simple rules on the shape, so they only approximate those of the survey.
import { DEFAULTS, EYE, sdf } from '../src/head.js';

const p = { ...DEFAULTS, asymmetry: 0, ...Object.fromEntries(process.argv.slice(2).map((s) => [s.split('=')[0], Number(s.split('=')[1])])) };
const range = (a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// First point inside the head on the way from a to b, refined by bisection. NaN if there is none.
function hit(f, a, b, n = 300) {
  let last = a;
  for (const t of range(a, b, n)) {
    if (f(t) < 0) {
      let out = last, inside = t;
      for (let i = 0; i < 20; i++) { const m = (out + inside) / 2; if (f(m) < 0) inside = m; else out = m; }
      return inside;
    }
    last = t;
  }
  return NaN;
}
const front = (y) => hit((z) => sdf(0, y, z, p), 13, -5);
const back = (y) => hit((z) => sdf(0, y, z, p), -13, 5);
const side = (y, z) => hit((x) => sdf(x, y, z, p), 12, 0) || 0;
const widest = (y0, y1, z0, z1) => 2 * Math.max(...range(y0, y1, 24).flatMap((y) => range(z0, z1, 24).map((z) => side(y, z))));
const best = (list, value, sign) => list.reduce((a, b) => (sign * value(b) > sign * value(a) ? b : a));

const sellion = best(range(-0.6, 1.8), front, -1);
const tip = best(range(-5, -2), front, 1);
// Below the nose the profile runs steeply back; the nose ends where that slope first falls under 45 degrees.
const subnasale = range(tip - 1, tip - 2.5, 100).find((y) => front(y + 0.05) - front(y - 0.05) < 0.1);
const menton = hit((y) => sdf(0, y, 6, p), -14, -8);
const glabella = Math.max(...range(sellion, 4).map(front));

// Neck: length around a level section, by walking around it
let neck = 0, prev = null;
for (const a of range(0, 2 * Math.PI, 180)) {
  const r = hit((t) => sdf(t * Math.cos(a), -12.8, -3 + t * Math.sin(a), p), 14, 0), q = [r * Math.cos(a), r * Math.sin(a)];
  if (prev) neck += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
  prev = q;
}

const rows = [
  ['Head breadth', widest(2.6, 6, -7, 3), 153.0, 6.0],
  ['Head length', glabella - Math.min(...range(-2, 6).map(back)), 197.3, 7.4],
  ['Cheekbone breadth', widest(-3, -0.5, 0.8, 4), 143.5, 6.9],
  ['Jaw angle breadth', widest(-7.4, -6, -0.6, 2), 120.4, 10.4],
  ['Chin to nose root', sellion - menton, 122.7, 7.0],
  ['Nose length', sellion - subnasale, 52.0, 4.1],
  ['Nose protrusion', front(tip) - front(subnasale), 21.1, 2.7],
  ['Nose breadth', widest(tip - 1.1, tip, 8, 9), 36.6, 4.1],
  ['Pupil distance', 2 * EYE.x, 64.5, 3.6],
  ['Neck circumference', neck, 406.7, 32.6],
];
console.log('                      ours   average   standard deviations away');
let outside = 0;
for (const [name, cm, mean, sd] of rows) {
  const mm = cm * 10, off = (mm - mean) / sd;
  if (!(Math.abs(off) <= 2)) outside++;
  console.log(`${name.padEnd(20)} ${mm.toFixed(1).padStart(6)} ${mean.toFixed(1).padStart(8)}   ${(off > 0 ? '+' : '') + off.toFixed(1)}${Math.abs(off) <= 2 ? '' : '   unusual'}`);
}
console.log(outside ? `${outside} of ${rows.length} are more than 2 standard deviations from the average` : `ok  all ${rows.length} lie within 2 standard deviations of the average`);
