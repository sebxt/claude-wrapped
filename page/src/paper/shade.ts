/** The light on the paper. Everything is seen straight from above. Points of the page: x to the right, y down, z up from the table.
 *  Three passes: how high the paper is as the sun sees it (its shadow map), how high it is as we see it (for the soft dark that the sky leaves in corners), and the picture. */
const PIECE = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNor; layout(location=2) in vec2 aGrain; layout(location=3) in vec2 aUv; layout(location=4) in uint aId;
uniform highp sampler2D uP;
vec4 part(int k) { return texelFetch(uP, ivec2(int(aId & 127u) * 8 + k, int(aId >> 7)), 0); }
vec4 r0, r1, r2;
vec3 place() { r0 = part(0); r1 = part(1); r2 = part(2); vec4 p = vec4(aPos, 1.); return vec3(dot(r0, p), dot(r1, p), dot(r2, p)); }
/** 0 = the highest piece there can be, 1 = under the table */
float deep(float z) { return (600. - z) / 640.; }`;
const HEAD = '#version 300 es\nprecision highp float; precision highp int;';
const SKY = `/** how much of the sky a point sees: in each of eight directions the highest thing on the way takes a part of it */
float skylight(vec3 p) {
  float dark = 0.;
  for (int i = 0; i < 8; i++) {
    float most = 0.;
    for (int k = 0; k < 5; k++) {
      float r = .9 * pow(2.35, float(k)), a = (float(i) + .5 * float(k & 1)) * .785398; vec2 at = (p.xy + r * vec2(cos(a), sin(a)) - uHighBox.xy) * uHighBox.zw;
      float h = textureLod(uHigh, at, log2(max(1., r * .62 / uHighTexel))).r / uUnit - p.z - .04; if (h > 0.) { h = min(h, 26. + .2 * r); float d = r * (.9 - .06 * float(k)); most = max(most, h * h / (h * h + d * d)); }
    }
    dark += most;
  }
  dark /= 8.; return 1. - dark + .18 * dark * dark * dark;   // the paper around it gives a little light back
}
`;
/** uBox = left, top, 1 / width, 1 / height of what is drawn; uLean = where the shadow of a point falls that is 1 above the table (0 for the view from above) */
export const HIGH_V = `${HEAD}${PIECE}
uniform vec4 uBox; uniform vec2 uLean; out float vZ;
void main() { vec3 p = place(); vZ = p.z * part(6).y; vec2 q = (p.xy + uLean * p.z - uBox.xy) * uBox.zw * 2. - 1.; gl_Position = vec4(q, deep(p.z) * 2. - 1., 1.); }`;
export const NONE_F = `${HEAD}\nvoid main() {}`;
export const HIGH_F = `${HEAD}
in float vZ; uniform float uUnit; out vec4 o; void main() { o = vec4(vZ * uUnit, 0., 0., 1.); }`;
export const PAPER_V = `${HEAD}${PIECE}
uniform vec4 uBox; centroid out vec3 vPos; centroid out vec3 vNor; out vec2 vGrain; centroid out vec2 vUv; centroid out float vRim; flat out vec4 vCol, vEdge, vInk, vMore; flat out vec3 vX, vY;
void main() {
  vPos = place(); vec3 n = aNor.xyz; vNor = vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n)); vX = vec3(r0.x, r1.x, r2.x); vY = vec3(r0.y, r1.y, r2.y); vGrain = aGrain; vUv = aUv; vRim = aNor.w;
  vCol = part(3); vEdge = part(4); vInk = part(5); vMore = part(6); vec2 q = (vPos.xy - uBox.xy) * uBox.zw * 2. - 1.; gl_Position = vec4(q.x, -q.y, deep(vPos.z) * 2. - 1., 1.);
}`;
export const PAPER_F = `${HEAD}
precision highp sampler2D;
centroid in vec3 vPos; centroid in vec3 vNor; in vec2 vGrain; centroid in vec2 vUv; centroid in float vRim; flat in vec4 vCol, vEdge, vInk, vMore; flat in vec3 vX, vY;
uniform vec4 uBox, uSunBox, uHighBox; uniform vec3 uL, uSun, uSky; uniform vec2 uLean; uniform float uUnit, uTexel, uHighTexel, uTop; uniform sampler2D uDeep, uHigh, uSoftly, uGrain, uPrint;
out vec4 o;
${SKY}/** how much of the sun arrives. Its disk is 2.2 degrees wide: the further a shadow falls, the softer its edge. */
float over(vec2 at, float z) { return 600. - 640. * textureLod(uDeep, at, 0.).r - z; }
float sunlight(vec3 p, vec3 n) {
  if (dot(n, uL) <= 0.) return 0.;
  vec3 q = p + n * (.05 + .6 * (1. - n.z)); vec2 at = (q.xy + uLean * q.z - uSunBox.xy) * uSunBox.zw; if (at.x > 1. || at.y > 1.) return 1.;
  vec2 far = normalize(uLean), side = vec2(-far.y, far.x); far *= .0556; side *= .0327; float room = max(uTop - q.z, 0.), sum = 0., c = 0., m = 7., least = uTexel * 1.6, r = min(room, 16.), h = over(at, q.z);
  // what stands in the way: first close by, then as far as the highest piece could reach
  if (h > .07) { sum = h; c = 1.; }
  for (int i = 0; i < 6; i++) { float w = float(i) * 1.0472 + .3; vec2 d = far * cos(w) * r + side * sin(w) * r; d *= max(1., least / max(length(d), 1e-5)); h = over(at + d * uSunBox.zw, q.z); if (h > .07) { sum += h; c += 1.; } }
  if (room > 16.) { m = 14.; for (int i = 0; i < 7; i++) { float w = float(i) * 2.39996; h = over(at + (far * cos(w) + side * sin(w)) * room * sqrt((float(i) + .3) / 7.) * uSunBox.zw, q.z); if (h > .07) { sum += h; c += 1.; } } }
  if (c < .5) return 1.; if (c > m - .5) return 0.; h = sum / c; float dark = 0.;
  if (h * .044 < uTexel * 3.) {
    // a sharp edge: the sixteen places of the map around this one, each with the part of it that lies under a soft square
    vec2 size = vec2(textureSize(uDeep, 0)), g = at * size - .5, f = fract(g); ivec2 i0 = ivec2(floor(g)) - 1, end = ivec2(size) - 1; float wide = 1.4 + h * .044 / uTexel * .5, t = 0.;
    for (int k = 0; k < 16; k++) { ivec2 o = ivec2(k & 3, k >> 2); vec2 w = clamp(wide - abs(vec2(o) - 1. - f), 0., 1.); float v = w.x * w.y; t += v; if (600. - 640. * texelFetch(uDeep, clamp(i0 + o, ivec2(0), end), 0).r - q.z > .05) dark += v; }
    return 1. - dark / t;
  }
  for (int i = 0; i < TAPS; i++) { float w = float(i) * 2.39996, k = h * sqrt((float(i) + .5) / float(TAPS)); dark += step(.05, over(at + (far * cos(w) + side * sin(w)) * k * uSunBox.zw, q.z)); }
  return 1. - dark / float(TAPS);
}
/** the same from the pass before (half as fine), taken only from places of the same height */
float softly(vec3 p) {
  vec2 size = vec2(textureSize(uSoftly, 0)), at = (p.xy - uHighBox.xy) * uHighBox.zw * size - .5; ivec2 i = ivec2(floor(at)), top = ivec2(size) - 1; vec2 f = at - floor(at); float s = 0., t = 0.;
  for (int k = 0; k < 4; k++) { ivec2 o = ivec2(k & 1, k >> 1); vec2 v = texelFetch(uSoftly, clamp(i + o, ivec2(0), top), 0).rg; float d = (v.x / uUnit - p.z) * 2.5, w = (o.x == 1 ? f.x : 1. - f.x) * (o.y == 1 ? f.y : 1. - f.y) + .02; w /= 1. + d * d * d * d; s += w * v.y; t += w; }
  return t > .015 ? s / t : skylight(p);
}
/** as the designs were developed (Khronos PBR Neutral), then sRGB */
vec3 develop(vec3 c) {
  float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x - 6.25 * x * x : .04; float p = max(c.r, max(c.g, c.b));
  if (p > .76) { float q = 1. - .0576 / (p + .24 - .76); c *= q / p; c = mix(vec3(q), c, 1. / (.15 * (p - q) + 1.)); }
  return mix(12.92 * c, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
void main() {
  vec4 g = texture(uGrain, vGrain / 256., -.6); vec3 n = normalize(vNor); if (n.z < 0.) n = -n; float smoothly = 1. - vRim;
  vec3 m = normalize(n - (vX * (g.x - .5) + vY * (g.y - .5)) * vEdge.w * smoothly);
  vec3 c = mix(vCol.rgb * (1. + vCol.w * (g.z * 2. - 1.) * smoothly), vEdge.rgb, vRim); float fiber = (g.w - .50196) * 2. * vMore.x * smoothly; c = fiber > 0. ? mix(c, c * .6 + .4, fiber) : c * (1. + .55 * fiber);
  if (vInk.w > .5) { vec4 t = texture(uPrint, vUv); if (vInk.w < 1.5) c = mix(c, vInk.rgb * c / max(vCol.rgb, vec3(1e-3)), t.a); else c = mix(c, linear(t.rgb / max(t.a, 1e-3)), t.a); }
  float sun = sunlight(vPos, n), sky = softly(vPos);
  vec3 light = uSun * max(dot(m, uL), 0.) * sun + uSky * sky * (.5 + .5 * m.z);
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  o = vec4(develop(c * light) + dither / 255., 1.);
}`;
export const SKY_F = `${HEAD}
precision highp sampler2D; in vec2 vUv; uniform sampler2D uHigh; uniform vec4 uHighBox; uniform float uUnit, uHighTexel; out vec4 o;
${SKY}
void main() { float z = textureLod(uHigh, vUv, 0.).r; o = vec4(z, skylight(vec3(uHighBox.xy + vUv / uHighBox.zw, z / uUnit)), 0., 1.); }`;
/** The grain, once at the start, as a tile of 256 points: x, y = how the surface leans, z = lighter and darker, w = the short fibers of construction paper (drawn by strands()) */
export const FULL_V = `${HEAD}
out vec2 vUv; void main() { vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(vUv * 2. - 1., 0., 1.); }`;
export const GRAIN_F = `${HEAD}
in vec2 vUv; uniform sampler2D uStrands; out vec4 o;
uint mixed(uvec2 q) { uint h = q.x * 374761393u + q.y * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
vec2 lean(ivec2 c, ivec2 n, int k) { c = ((c % n) + n) % n; float a = float(mixed(uvec2(c) + uint(k) * 7919u) & 65535u) * 9.58738e-5; return vec2(cos(a), sin(a)); }
float noise(vec2 p, ivec2 n, int k) { ivec2 i = ivec2(floor(p)); vec2 f = p - vec2(i), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  float a = dot(lean(i, n, k), f), b = dot(lean(i + ivec2(1, 0), n, k), f - vec2(1, 0)), c = dot(lean(i + ivec2(0, 1), n, k), f - vec2(0, 1)), d = dot(lean(i + 1, n, k), f - 1.); return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 1.41; }
float layers(vec2 p, ivec2 n, int k, int count, float rough) { float s = 0., a = 1., t = 0.; for (int i = 0; i < count; i++) { s += a * noise(p * vec2(n), n, k + i); t += a; a *= rough; n *= 2; } return s / t; }
float along(vec2 p) { vec2 w = vec2(noise(p * vec2(51, 259), ivec2(51, 259), 40), noise(p * vec2(51, 259), ivec2(51, 259), 41)) * .9 / vec2(51, 259); return layers(p + w, ivec2(51, 259), 20, 3, .62); }
float high(vec2 p) { return layers(p, ivec2(97), 1, 3, .8) * .7 + along(p) * 1.5; }
void main() { vec2 p = fract(vUv); float e = 1. / 1024., h = high(p); vec2 s = vec2(high(p + vec2(e, 0.)) - high(p - vec2(e, 0.)), high(p + vec2(0., e)) - high(p - vec2(0., e))) / (2. * e * 256.);
  o = vec4(.5 + s * .25, .5 + along(p) * .75, texture(uStrands, p).r); }`;
