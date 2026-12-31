// Builds the meshes off the main thread, so the page keeps moving while a slider changes.
import { buildHead } from './head.js';
import { buildHair } from './hair.js';

onmessage = ({ data }) => {
  const start = performance.now();
  const mesh = buildHead(data), hair = buildHair(data);
  postMessage({ mesh, hair, ms: performance.now() - start }, [mesh, hair].flatMap((m) => Object.values(m).map((a) => a.buffer)));
};
