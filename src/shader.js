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
  let light = (0.85 * key + 0.2 * fill) * (0.3 + 0.7 * ao) + (0.16 + 0.06 * v.y) * ao;
  return vec4f(pow(clamp(color * light, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0);
}

@fragment
fn fsClay(in : VertexOut) -> @location(0) vec4f {
  return shade(vec3f(0.62, 0.58, 0.54), normalize(in.normal), in.ao);
}

@fragment
fn fsEye(in : VertexOut) -> @location(0) vec4f {
  let n = normalize(in.normal);
  let gaze = select(u.gazeRight.xyz, u.gazeLeft.xyz, in.world.x < 0.0);
  let r = acos(clamp(dot(n, gaze), -1.0, 1.0)) * 1.22; // distance from the pupil centre, cm
  let white = vec3f(0.75, 0.73, 0.70);
  let iris = vec3f(0.20, 0.13, 0.08);
  let pupil = vec3f(0.02);
  let color = mix(pupil, mix(iris, white, smoothstep(0.56, 0.60, r)), smoothstep(0.18, 0.22, r));
  return shade(color, n, in.ao);
}
`;
