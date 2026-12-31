// Clay shading. The lights and colours match tools/render-clay.mjs.
export const UNIFORM_FLOATS = 16 + 5 * 4;

export const WGSL = /* wgsl */ `
struct Uniforms {
  viewProj : mat4x4f,
  right : vec4f,
  up : vec4f,
  back : vec4f,
  gazeLeft : vec4f,   // eye at negative x
  gazeRight : vec4f,  // eye at positive x
}
@group(0) @binding(0) var<uniform> u : Uniforms;

struct VertexOut {
  @builtin(position) clip : vec4f,
  @location(0) world : vec3f,
  @location(1) normal : vec3f,
  @location(2) ao : f32,
}

@vertex
fn vs(@location(0) position : vec3f, @location(1) normal : vec3f, @location(2) ao : f32) -> VertexOut {
  var out : VertexOut;
  out.clip = u.viewProj * vec4f(position, 1.0);
  out.world = position;
  out.normal = normal;
  out.ao = ao;
  return out;
}

fn shade(color : vec3f, n : vec3f, ao : f32) -> vec4f {
  // The lights stay fixed to the camera.
  let v = vec3f(dot(n, u.right.xyz), dot(n, u.up.xyz), dot(n, u.back.xyz));
  let key = max(dot(v, normalize(vec3f(-0.55, 0.6, 0.65))), 0.0);
  let fill = max(dot(v, normalize(vec3f(0.8, 0.1, 0.5))), 0.0);
  // Deep holes such as nostrils get no direct light.
  let light = (0.85 * key + 0.2 * fill) * (0.3 + 0.7 * ao) * smoothstep(0.0, 0.15, ao) + (0.16 + 0.06 * v.y) * ao;
  return vec4f(pow(clamp(color * light, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0);
}

@fragment
fn fsClay(in : VertexOut) -> @location(0) vec4f {
  return shade(vec3f(0.62, 0.58, 0.54), normalize(in.normal), in.ao);
}

@fragment
fn fsHair(in : VertexOut) -> @location(0) vec4f {
  return shade(vec3f(0.075, 0.052, 0.038), normalize(in.normal), in.ao);
}

@fragment
fn fsEye(in : VertexOut) -> @location(0) vec4f {
  let n = normalize(in.normal);
  let gaze = select(u.gazeRight.xyz, u.gazeLeft.xyz, in.world.x < 0.0);
  let r = acos(clamp(dot(n, gaze), -1.0, 1.0)) * 1.22; // distance from the pupil centre, cm
  // Angle around the pupil, for the fibres. The sums of sines stand in for noise.
  let side = normalize(cross(vec3f(0.0, 1.0, 0.0), gaze));
  let a = atan2(dot(n, cross(gaze, side)), dot(n, side));
  let fibre = 0.5 + 0.2 * sin(a * 37.0 + 3.0 * sin(a * 5.0)) + 0.18 * sin(a * 71.0 + r * 9.0) + 0.12 * sin(a * 23.0 - r * 14.0);
  var iris = mix(vec3f(0.10, 0.055, 0.03), vec3f(0.30, 0.18, 0.09), fibre);
  iris = mix(iris, vec3f(0.34, 0.20, 0.08), 0.5 * (1.0 - smoothstep(0.22, 0.36, r))); // lighter ring at the pupil
  iris *= 1.0 - 0.75 * smoothstep(0.46, 0.58, r); // dark outer ring
  let white = mix(vec3f(0.66, 0.62, 0.58), vec3f(0.54, 0.41, 0.36), smoothstep(0.9, 1.6, r)); // redder at the corners
  let color = mix(vec3f(0.01), mix(iris, white, smoothstep(0.55, 0.63, r)), smoothstep(0.18, 0.21, r));
  // Reflection of a soft square lamp. The cornea bulges, so its normal leans out more than the ball's.
  let bulge = 1.0 - smoothstep(0.5, 0.66, r);
  let c = normalize(n + 0.55 * bulge * (n - gaze * dot(n, gaze)));
  let v = vec3f(dot(c, u.right.xyz), dot(c, u.up.xyz), dot(c, u.back.xyz));
  let refl = vec3f(2.0 * v.z * v.x, 2.0 * v.z * v.y, 2.0 * v.z * v.z - 1.0);
  let lamp = abs(refl.xy / max(refl.z, 0.05) - vec2f(-0.62, 0.62));
  let glint = (1.0 - smoothstep(0.17, 0.25, max(lamp.x, lamp.y))) * step(0.05, refl.z) * bulge * smoothstep(0.3, 0.7, in.ao);
  return shade(color, n, in.ao) + vec4f(vec3f(0.85 * glint), 0.0);
}
`;
