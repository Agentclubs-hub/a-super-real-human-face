// Orbit camera with a long lens, so the face is not distorted. Angles in radians, lengths in cm.
export const CAMERA = { distance: 95, fov: (19.2 * Math.PI) / 180, target: [0, -1.5, 0], near: 40, far: 150 };

// right, up and back (towards the viewer) as unit vectors
export function cameraBasis(yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return { right: [cy, 0, -sy], up: [-sy * sp, cp, -cy * sp], back: [sy * cp, sp, cy * cp] };
}

// Column-major matrix for WebGPU clip space (depth from 0 to 1).
export function viewProjection(basis, aspect, zoom = 1) {
  const { distance, fov, target, near, far } = CAMERA;
  const { right, up, back } = basis;
  const f = zoom / Math.tan(fov / 2);
  // On a narrow screen, fit the width instead of the height.
  const fy = aspect < 0.78 ? (f * aspect) / 0.78 : f, fx = fy / aspect;
  const dot = (a) => a[0] * target[0] + a[1] * target[1] + a[2] * target[2];
  const a = far / (near - far), b = a * near;
  const vz = -dot(back) - distance; // view-space depth of the origin (negative = in front)
  const m = new Float32Array(16);
  for (let c = 0; c < 3; c++) {
    m[c * 4] = fx * right[c];
    m[c * 4 + 1] = fy * up[c];
    m[c * 4 + 2] = a * back[c];
    m[c * 4 + 3] = -back[c];
  }
  m[12] = -fx * dot(right);
  m[13] = -fy * dot(up);
  m[14] = a * vz + b;
  m[15] = -vz;
  return m;
}
