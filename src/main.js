import { DEFAULTS, buildEyes, gazeDirections } from './head.js';
import { cameraBasis, viewProjection } from './camera.js';
import { WGSL, UNIFORM_FLOATS } from './shader.js';

const canvas = document.querySelector('canvas');
const statusEl = document.querySelector('#status');
const panel = document.querySelector('#sliders');
const say = (text) => { statusEl.textContent = text; };

// ---- State. The address holds it, so a link reproduces the same face and view.
const view = { yaw: 0, pitch: 0, zoom: 1 };
const params = { ...DEFAULTS };
for (const [k, v] of new URLSearchParams(location.hash.slice(1))) {
  const n = Number(v);
  if (v === '' || !Number.isFinite(n)) continue;
  if (k in params) params[k] = Math.min(Math.max(n, k === 'asymmetry' ? 0 : 0.7), k === 'asymmetry' ? 3 : 1.3);
  if (k === 'yaw') view.yaw = n;
  if (k === 'pitch') view.pitch = Math.min(Math.max(n, -0.6), 0.6);
  if (k === 'zoom') view.zoom = Math.min(Math.max(n, 0.6), 4);
}
function saveState() {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...view })) q.set(k, String(Math.round(v * 1000) / 1000));
  history.replaceState(null, '', `#${q}`);
}

async function start() {
  if (!navigator.gpu) throw new Error('This browser does not offer WebGPU here. Open the page through http://localhost or https.');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('WebGPU found no usable graphics adapter.');
  const device = await adapter.requestDevice();
  let running = true;
  device.lost.then((info) => { running = false; say(`The graphics device was lost (${info.reason}). Reload the page.`); });
  device.addEventListener('uncapturederror', (e) => { running = false; say(`WebGPU error: ${e.error.message}`); });

  const context = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });

  // ---- Pipelines
  const module = device.createShaderModule({ code: WGSL });
  const bindLayout = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }],
  });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [bindLayout] });
  const pipeline = (entryPoint) => device.createRenderPipelineAsync({
    layout,
    vertex: {
      module, entryPoint: 'vs',
      buffers: [{
        arrayStride: 28,
        attributes: [
          { shaderLocation: 0, offset: 0, format: 'float32x3' },
          { shaderLocation: 1, offset: 12, format: 'float32x3' },
          { shaderLocation: 2, offset: 24, format: 'float32' },
        ],
      }],
    },
    fragment: { module, entryPoint, targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
    multisample: { count: 4 },
  });
  const [clay, eye, strand] = await Promise.all([pipeline('fsClay'), pipeline('fsEye'), pipeline('fsHair')]);

  const uniforms = device.createBuffer({ size: UNIFORM_FLOATS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const bindGroup = device.createBindGroup({ layout: bindLayout, entries: [{ binding: 0, resource: { buffer: uniforms } }] });

  // ---- Meshes
  function upload(mesh) {
    const n = mesh.occlusion.length, data = new Float32Array(n * 7);
    for (let i = 0; i < n; i++) {
      data.set(mesh.positions.subarray(i * 3, i * 3 + 3), i * 7);
      data.set(mesh.normals.subarray(i * 3, i * 3 + 3), i * 7 + 3);
      data[i * 7 + 6] = mesh.occlusion[i];
    }
    const vertices = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    const indices = device.createBuffer({ size: mesh.indices.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(vertices, 0, data);
    device.queue.writeBuffer(indices, 0, mesh.indices);
    return { vertices, indices, count: mesh.indices.length };
  }
  const eyes = upload(buildEyes());
  let head = null, hair = null, busy = false, again = false;
  const worker = new Worker(new URL('./head-worker.js', import.meta.url), { type: 'module' });
  worker.onerror = (e) => say(`Building the head failed: ${e.message ?? 'the worker did not load'}`);
  worker.onmessage = ({ data: { mesh, hair: hairMesh, ms } }) => {
    if (!running) return;
    for (const old of [head, hair]) { old?.vertices.destroy(); old?.indices.destroy(); }
    head = upload(mesh);
    hair = upload(hairMesh);
    busy = false;
    say(`${((head.count + hair.count) / 3).toLocaleString()} triangles, built in ${Math.round(ms)} ms`);
    if (again) { again = false; rebuild(); }
  };
  function rebuild() {
    if (busy) { again = true; return; }
    busy = true;
    worker.postMessage({ ...params });
  }
  buildPanel(rebuild);
  rebuild();

  // ---- Frame
  let targets = null, last = performance.now();
  const gaze = [0, 0]; // smoothed pointer position
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const limit = device.limits.maxTextureDimension2D, dpr = Math.min(devicePixelRatio, 2);
    const w = Math.min(Math.max(1, Math.round(canvas.clientWidth * dpr)), limit);
    const h = Math.min(Math.max(1, Math.round(canvas.clientHeight * dpr)), limit);
    if (!targets || targets.w !== w || targets.h !== h) {
      targets?.color.destroy();
      targets?.depth.destroy();
      canvas.width = w;
      canvas.height = h;
      const make = (f) => device.createTexture({ size: [w, h], sampleCount: 4, format: f, usage: GPUTextureUsage.RENDER_ATTACHMENT });
      targets = { w, h, color: make(format), depth: make('depth24plus') };
    }

    const ease = 1 - Math.exp(-Math.min(now - last, 100) / 60);
    last = now;
    gaze[0] += (pointer[0] - gaze[0]) * ease;
    gaze[1] += (pointer[1] - gaze[1]) * ease;
    const basis = cameraBasis(view.yaw, view.pitch);
    // Look at a point between the head and the viewer, under the pointer.
    const target = [0, 1, 2].map((i) => basis.back[i] * 60 + basis.right[i] * gaze[0] * 26 + basis.up[i] * gaze[1] * 18);
    const [left, right] = gazeDirections(target);
    const data = new Float32Array(UNIFORM_FLOATS);
    data.set(viewProjection(basis, w / h, view.zoom), 0);
    [basis.right, basis.up, basis.back, left, right].forEach((v, i) => data.set(v, 16 + i * 4));
    device.queue.writeBuffer(uniforms, 0, data);

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: targets.color.createView(), resolveTarget: context.getCurrentTexture().createView(),
        clearValue: [0.35, 0.35, 0.35, 1], loadOp: 'clear', storeOp: 'discard',
      }],
      depthStencilAttachment: { view: targets.depth.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' },
    });
    pass.setBindGroup(0, bindGroup);
    for (const [pipe, mesh] of head ? [[clay, head], [eye, eyes], [strand, hair]] : []) {
      pass.setPipeline(pipe);
      pass.setVertexBuffer(0, mesh.vertices);
      pass.setIndexBuffer(mesh.indices, 'uint32');
      pass.drawIndexed(mesh.count);
    }
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
  requestAnimationFrame(frame);
}

// ---- Input
const pointer = [0, 0]; // -1..1, y up
addEventListener('pointermove', (e) => {
  pointer[0] = (e.clientX / innerWidth) * 2 - 1;
  pointer[1] = 1 - (e.clientY / innerHeight) * 2;
});
canvas.addEventListener('pointerdown', (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener('pointermove', (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  view.yaw -= e.movementX * 0.008;
  view.pitch = Math.min(Math.max(view.pitch + e.movementY * 0.006, -0.6), 0.6);
});
canvas.addEventListener('pointerup', saveState);
let wheelTimer;
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  view.zoom = Math.min(Math.max(view.zoom * Math.exp(-e.deltaY * 0.001), 0.6), 4);
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(saveState, 300);
}, { passive: false });

function buildPanel(onChange) {
  for (const key of Object.keys(params)) {
    const label = document.createElement('label'), input = document.createElement('input');
    label.textContent = key.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`);
    const odd = key === 'asymmetry';
    Object.assign(input, { type: 'range', min: odd ? 0 : 0.7, max: odd ? 3 : 1.3, step: 0.01 });
    input.value = params[key];
    input.addEventListener('input', () => { params[key] = Number(input.value); onChange(); });
    input.addEventListener('change', saveState);
    label.append(input);
    panel.append(label);
  }
}

start().catch((e) => say(e.message));
