// Runs the real src/main.js on the graphics card without a browser, tries the controls and
// saves pictures. WebGPU is real (Dawn, the engine in Chrome); the page around it is a stand-in.
// So this checks the shader, the WebGPU calls and the control code, but not a browser itself.
// Usage: npm install --no-save webgpu && node tools/run-page.mjs [output folder]
// Without a graphics card: node tools/run-page.mjs --no-gpu
// That checks the shader and all WebGPU calls by Dawn's rules, but draws nothing.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { join } from 'node:path';
import { create, globals } from 'webgpu';
import { buildHead } from '../src/head.js';
import { buildHair } from '../src/hair.js';

const noGpu = process.argv.includes('--no-gpu');
const out = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'page-test';
if (!noGpu) mkdirSync(out, { recursive: true });
const W = 1280, H = 900, FORMAT = 'bgra8unorm';
let failed = 0;
const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };

// ---- Stand-ins for the page
class Element {
  listeners = {}; children = []; captured = new Set();
  clientWidth = W; clientHeight = H;
  addEventListener(type, f) { (this.listeners[type] ??= []).push(f); }
  fire(type, event = {}) { for (const f of this.listeners[type] ?? []) f({ preventDefault() {}, pointerId: 1, ...event }); }
  append(...c) { this.children.push(...c); }
  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
}
const canvas = new Element(), status = new Element(), panel = new Element(), win = new Element();
let device, texture;
canvas.getContext = () => ({
  configure(c) { device = c.device; },
  getCurrentTexture() {
    if (texture?.width !== canvas.width || texture?.height !== canvas.height) {
      texture = device.createTexture({ size: [canvas.width, canvas.height], format: FORMAT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    }
    return texture;
  },
});
const gpu = create(noGpu ? ['backend=null'] : []);
let adapterInfo;
let nextFrame = null;
Object.assign(globalThis, globals, {
  document: {
    querySelector: (s) => ({ canvas, '#status': status, '#sliders': panel })[s],
    createElement: () => new Element(),
  },
  location: { hash: '' }, devicePixelRatio: 1, innerWidth: W, innerHeight: H,
  history: { replaceState: (a, b, url) => { location.hash = url; } },
  addEventListener: (t, f) => win.addEventListener(t, f),
  requestAnimationFrame: (f) => { nextFrame = f; },
  Worker: class {
    postMessage(params) {
      setTimeout(() => {
        const t = performance.now(), mesh = buildHead(params), hair = buildHair(params);
        this.onmessage({ data: { mesh, hair, ms: performance.now() - t } });
      });
    }
  },
});
Object.defineProperty(globalThis, 'navigator', {
  value: {
    gpu: {
      getPreferredCanvasFormat: () => FORMAT,
      async requestAdapter() { const a = await gpu.requestAdapter(); adapterInfo = a?.info; return a; },
    },
  },
});

// ---- Helpers
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function frames(n) {
  for (let i = 0; i < n; i++) { const f = nextFrame; nextFrame = null; f?.(performance.now()); await sleep(16); }
}
async function until(test, ms = 20000) {
  for (const end = performance.now() + ms; performance.now() < end; await sleep(20)) if (test()) return true;
  return false;
}
async function picture(name) {
  if (noGpu) return null;
  const w = texture.width, h = texture.height, stride = Math.ceil((w * 4) / 256) * 256;
  const buffer = device.createBuffer({ size: stride * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow: stride }, [w, h]);
  device.queue.submit([encoder.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);
  const src = new Uint8Array(buffer.getMappedRange()), raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    raw[y * (w * 3 + 1) + 1 + x * 3 + c] = src[y * stride + x * 4 + 2 - c]; // BGRA to RGB
  }
  buffer.destroy();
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
  header[8] = 8;
  header[9] = 2;
  writeFileSync(join(out, `${name}.png`), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  return raw;
}
const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 8) n++; return n / 3; };

// ---- The test
await import('../src/main.js');
const built = await until(() => /triangles/.test(status.textContent) || (status.textContent && !/Building/.test(status.textContent)));
console.log(`     status line: ${status.textContent}`);
console.log(`     graphics: ${[adapterInfo?.vendor, adapterInfo?.architecture, adapterInfo?.description].filter(Boolean).join(', ')}`);
check(built && /triangles/.test(status.textContent), 'the page starts and builds the head');
if (failed) process.exit(1);

await frames(3);
const front = await picture('front');
if (front) check(changed(front, Buffer.alloc(front.length, 89)) > W * H * 0.1, 'the head is drawn'); // the background is 0.35

win.fire('pointermove', { clientX: W, clientY: H / 2 });
await frames(40);
const gaze = await picture('gaze-right');
if (front) {
  const moved = changed(front, gaze);
  check(moved > 50 && moved < W * H * 0.02, `the eyes follow the pointer (${Math.round(moved)} pixels changed)`);
}

canvas.fire('pointerdown');
for (let i = 0; i < 10; i++) canvas.fire('pointermove', { movementX: -9, movementY: 0 });
canvas.captured.clear();
canvas.fire('pointerup');
await frames(3);
await picture('turned');
check(/yaw=0\.72/.test(location.hash), 'dragging turns the head and saves the view in the address');

canvas.fire('wheel', { deltaY: -400 });
await sleep(350);
await frames(3);
await picture('zoomed');
check(/zoom=1\.492/.test(location.hash), 'the wheel zooms');

check(panel.children.length === 10, `${panel.children.length} sliders`);
const slider = panel.children[0].children[0], before = status.textContent;
slider.value = 1.3;
slider.fire('input');
slider.fire('change');
check(await until(() => status.textContent !== before) && /faceWidth=1\.3/.test(location.hash), 'a slider rebuilds the head');
await frames(3);
await picture('wide');

canvas.clientWidth = 500;
await frames(3);
await picture('narrow');
check(texture.width === 500, 'the picture follows a change of the window size');

// Time from sending a frame until the graphics card has finished it
canvas.clientWidth = 1920;
canvas.clientHeight = 1080;
await frames(3);
await device.queue.onSubmittedWorkDone();
const times = [];
for (let i = 0; i < 100; i++) {
  const t = performance.now(), f = nextFrame;
  f?.(t);
  await device.queue.onSubmittedWorkDone();
  times.push(performance.now() - t);
}
times.sort((a, b) => a - b);
if (!noGpu) console.log(`     1920 x 1080, one frame: median ${times[50].toFixed(1)} ms, slowest of 100 ${times[99].toFixed(1)} ms`);
await sleep(100);
check(/triangles/.test(status.textContent), 'no WebGPU error during the whole run');
if (noGpu) console.log('     not checked without a graphics card: the picture, the moving eyes and the speed');
process.exit(failed ? 1 : 0);
