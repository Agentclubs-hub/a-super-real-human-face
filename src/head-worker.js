// Builds the mesh off the main thread, so the page keeps moving while a slider changes.
import { buildHead } from './head.js';

onmessage = ({ data }) => {
  const start = performance.now();
  const mesh = buildHead(data);
  postMessage({ mesh, ms: performance.now() - start }, Object.values(mesh).map((a) => a.buffer));
};
