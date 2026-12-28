/** The light of the scene, in the units of its blocks: one block is one unit, x to the right, y away from us, z up. The camera looks straight along y. All numbers are those of the approved scene. */
const COMMON = /* glsl */ `#version 300 es
precision highp float; precision highp int;
const float K = 10.23, D = 66., CX = -8., EYE = 13.;
/** to the sun, and how far its edge is from its middle */
const vec3 SUN = vec3(.52486, -.46488, .71231); const float DISK = .0087;
/** the point of the phone where a point of the scene is seen */
vec2 seen(vec3 p) { float s = D / (D + p.y); return vec2(119.16 + K * (p.x - CX) * s, 565.01 - K * (p.z - EYE) * s); }
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 srgb(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
const EYE_V = /* glsl */ `
vec4 place(vec3 p) { float d = D + p.y; return vec4((119.16 / 201. - 1.) * d + K * (p.x - CX) * D / 201., (1. - 565.01 / 437.) * d + K * D * (p.z - EYE) / 437., 1.2 * d - 44., d); }
/** how far a column of the land still is below its place; the meadow comes up from January to December */
uniform float uT;
float below(vec2 c) { float q = clamp((12. + (c.x + 8.) * D / (c.y + D)) / 40., 0., 1.), a = .2 * q + .08 * (c.y + 36.) / 166.; return -(4. + .49 * (c.y + D)) * pow(1. - clamp((uT - .02 - a) / .34, 0., 1.), 3.2); }
`;
/** the shadows of the twelve towers */
const TOWERS = /* glsl */ `
uniform float uH[12], uTop; uniform vec2 uFoot[12]; uniform vec3 uCloud[8];
float edge(float d, float r) { return smoothstep(-1., 1., d / max(r, .012)); }
/** how much of the sun a point sees past the towers */
float past(vec3 p) {
  float v = 1.;
  if (p.y > 24.) for (int i = 0; i < 4; i++) { vec3 a = (uCloud[2 * i] - p) / SUN, b = (uCloud[2 * i + 1] - p) / SUN, n = min(a, b), f = max(a, b); float on = max(n.x, n.z), r = f.y * DISK; v *= 1. - edge((f.x - max(n.y, n.z)) * .43, r) * edge((min(f.y, f.z) - n.x) * .43, r) * edge((f.y - n.z) * .39, r) * edge((f.z - n.y) * .39, r); }
  // the light comes from the front right and from above: only the towers that its way can meet are asked
  if (p.y < .014 || p.z + (p.y - 2.) * 1.532 > uTop + 1.) return v; float wide = .05 + p.y * .0283;
  int first = max(0, int(floor((p.x + max(p.y - 2., 0.) * 1.129 - wide + 15.5) / 3.))), last = min(11, int(floor((p.x + p.y * 1.129 + wide + 17.5) / 3.)));
  for (int i = first; i <= last; i++) {
    float h = uH[i]; if (h <= p.z + .09) continue; float x0 = -17.5 + 3. * float(i); vec2 x = (vec2(x0, x0 + uFoot[i].x) - p.x) / SUN.x, y = (vec2(uFoot[i].y, 0.) - p.y) / SUN.y;
    float on = max(max(x.x, y.x), 0.), off = min(x.y, y.y); if (off < .03) continue;
    v *= 1. - edge((x.y - y.x) * .348, x.y * DISK) * edge((y.y - x.x) * .348, y.y * DISK) * edge((h - p.z - on * SUN.z) * .7, on * DISK);
  }
  return v;
}
`;
/** the shadows of the person and of Claude: boxes that stand in any direction */
export const PARTS = 20, CASTS = 9;
const FIGURES = /* glsl */ `
uniform mat4 uBack[${CASTS}]; uniform vec3 uLow[${CASTS}], uHigh[${CASTS}]; uniform vec4 uNear[2];
float beside(vec3 p, int own) {
  float v = 1.;
  for (int g = 0; g < 2; g++) {
    vec3 c = uNear[g].xyz - p; float along = dot(c, SUN); if (along < -uNear[g].w || length(c - SUN * along) > uNear[g].w + along * DISK) continue; float w = max(.045, along * DISK * 1.6);
    for (int i = g * 6; i < (g == 0 ? 6 : ${CASTS}); i++) {
      if (i == own) continue;
      vec3 o = (uBack[i] * vec4(p, 1.)).xyz, d = mat3(uBack[i]) * SUN; vec3 a = (uLow[i] - o) / d, b = (uHigh[i] - o) / d, n = min(a, b), f = max(a, b);
      float on = max(max(n.x, n.y), n.z), off = min(min(f.x, f.y), f.z); if (off < .02) continue; v *= 1. - smoothstep(-w, w, off - max(on, 0.) - .045);
    }
  }
  return v;
}
`;

/** the blocks of the letters, one after the other with an empty edge around each; between two blocks the picture is mixed in a narrow strip */
const CELLS = /* glsl */ `float cells(int i, vec2 c, float w) { vec2 q = floor(c); c = clamp(q + smoothstep(.5 - w, .5 + w, c - q), vec2(-1.), vec2(8., 7.)); return texture(uCells, (vec2(i * 10 + 1, 1) + c + .5) / vec2(120., 9.)).r; }
`;

// ---------- the land: the rendered picture at rest, on the blocks that carry it
export const LAND_V = COMMON + EYE_V + /* glsl */ `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aC; out vec3 vP; flat out float vFill;
void main() { vP = aP; vFill = aC.z; vec3 p = aP; p.z += below(aC.xy); gl_Position = place(p); }`;
export const LAND_F = COMMON + TOWERS + FIGURES + /* glsl */ `
uniform sampler2D uLand, uShade, uCells; uniform float uLift[12]; uniform vec4 uGlyph[12]; uniform float uMass;
in vec3 vP; flat in float vFill; out vec4 o;
${CELLS}/** a point of the row of letters: 1 where there is a block */
float cell(vec2 p) {
  float at = (p.x + 16.1265) / 2.86818; int i = int(floor(at + .5)); if (i < 0 || i > 11) return 0.; vec4 g = uGlyph[i]; return cells(i, vec2((p.x - g.x) / .39, (p.y + 4. - uLift[i]) / .39) - .5, .11);
}
/** how much of the sun a point sees past the letters */
float letters(vec3 p) { float a = max(0., (p.y + 2.1) / -SUN.y), b = (p.y + 2.9) / -SUN.y, s = 0.; if (b <= 0. || p.z > -1.) return 1.; for (int k = 0; k < 14; k++) { vec3 q = p + SUN * mix(a, b, (float(k) + .5) / 14.); s = max(s, cell(q.xz)); } return 1. - s; }
void main() {
  if (vFill > .5) { o = vec4(vFill - 10. - vP.z < .34 ? vec3(.44, .71, .22) : vec3(.545, .33, .145), 1.); return; }
  vec2 p = seen(vP); vec4 c = texture(uLand, vec2(p.x / 402., (p.y - 560.) / 314.)); if (c.a < .004) discard; c.rgb /= c.a;
  float v = 1., low = step(vP.z, -.02); vec3 lit = lin(c.rgb);
  if (p.y < 765.) {
    // what the towers and the letters take of the light of the sky, and what they throw back
    vec3 s = lin(textureLod(uShade, vec2(p.x / 402., (p.y - 560.) / 205.), 0.).rgb), sun = max(lit - s, 0.); float plant = smoothstep(.19, .25, s.g) * step(s.r + s.b, s.g);
    if (low < .5) { v = past(vP) * beside(vP, -1); if (vP.y < 6. && vP.y > 0.) s *= 1. - .1 * uMass * exp(-vP.y / 1.5); }
    else { v = letters(vP); if (vP.y > -1.01) { float z = clamp(-vP.z / 4., 0., 1.); s *= mix(mix(1.07, .47, z), 1.07 - .36 * smoothstep(.1, .65, z) + .25 * smoothstep(.7, 1., z), v); } else if (vP.y > -2.9) s *= .6; }
    lit = s * (1. - .68 * plant * (1. - v)) + sun * v;
  }
  if (vP.z > -.02 && vP.y < 0.) { float t = 0.; for (int i = 0; i < 12; i++) { float d = (vP.x + 16.5 - 3. * float(i)) / 1.7; t += min(uH[i], 3.) / 3. * exp(-d * d); } lit *= 1. + vec3(.2, .155, .28) * t * .8; }
  if (vP.z < -3.9 && vP.y < -2.5) { float d = max(0., -2.9 - vP.y); lit *= 1. + vec3(1.15, 1., 2.5) * (.145 * exp(-d / 2.) + .075 * (.5 + .5 * uMass) * exp(-d / 25.)); }
  c.rgb = srgb(lit);
  o = vec4(c.rgb * c.a, c.a);
}`;

// ---------- the towers, the cloud, the poppy: rendered sides, and plain ones
export const TOWER_V = COMMON + EYE_V + /* glsl */ `
layout(location = 0) in vec3 aP; layout(location = 1) in vec4 aA; layout(location = 2) in vec4 aB; layout(location = 3) in vec2 aC; out vec3 vP, vA; flat out vec4 vB; out vec3 vT; flat out vec2 vC; flat out int vKind;
void main() { vP = aP; vA = aA.xyz; vT = aB.xyz; vB = aB; vC = aC; vKind = int(aA.w); gl_Position = place(aP); }`;
/** kinds: 0 a rendered front, 1 the side away from the sun, 2 the side in the sun, 3 plain (aA = in the sun, aB = in the shade), 4 plain without shadows, 5 a small picture */
export const TOWER_F = COMMON + TOWERS + FIGURES + /* glsl */ `
uniform sampler2D uColumns; uniform vec2 uSize; in vec3 vP, vA, vT; flat in vec4 vB; flat in vec2 vC; flat in int vKind; out vec4 o;
void main() {
  if (vKind == 4) { o = vec4(vA, 1.); return; }
  if (vKind == 3) { vec3 k = vP - uNear[1].xyz + vec3(0., 0., 1.4); o = vec4(srgb(mix(lin(vT), lin(vA), past(vP) * beside(vP, -1)) * mix(vec3(1.), vec3(.98, .87, .78), exp(-dot(k, k) / 1.5))), 1.); return; }
  if (vKind == 5) { o = texture(uColumns, vA.xy / uSize); if (o.a < .02) discard; return; }
  vec2 p = seen(vA) * 3.; o = texture(uColumns, (p + vB.xy) / uSize); if (o.a < .02) discard;
  if (vKind == 0) { o.rgb *= 1. - vC.y * smoothstep(.045, .015, abs(vP.z - vC.x)); float v = beside(vP, -1); if (v < 1.) o.rgb = srgb(lin(o.rgb / o.a) * mix(.4, 1., v)) * o.a; }
  if (vKind == 1) { float d = vC.x - vP.z; o = mix(o, texture(uColumns, (p + vB.zw) / uSize), .5 + .5 * d / sqrt(d * d + 1.)); vec3 k = vP - uNear[1].xyz; float w = step(0., k.x) * step(o.b, o.r * .6) * exp(-dot(k.xz, k.xz) / 15.); o.rgb *= 1. + vec3(.13, .12, .68) * w; }
  if (vKind == 2) { float v = past(vP); o.rgb = srgb(lin(o.rgb / o.a) * mix(vec3(vB.z), vec3(1.), v)) * o.a; }
}`;

// ---------- the letters: small blocks, live
export const LETTER_V = COMMON + EYE_V + /* glsl */ `
layout(location = 0) in vec3 aP; layout(location = 1) in vec4 aN; layout(location = 2) in vec4 aQ; uniform float uLift[12]; out vec3 vP; flat out vec3 vN; flat out float vGold; out vec2 vQ; flat out float vR; flat out int vI;
void main() { int i = int(aN.w); vP = aP; vN = aN.xyz; vQ = aQ.xy; vR = aQ.z; vGold = aQ.w; vI = i; vec3 p = aP; p.z += uLift[i]; gl_Position = place(p); }`;
export const LETTER_F = COMMON + /* glsl */ `
uniform sampler2D uCells; uniform vec4 uGlyph[12]; in vec3 vP; flat in vec3 vN; flat in float vGold, vR; in vec2 vQ; flat in int vI; out vec4 o;
uniform vec3 uPaper[4], uGold[4]; /* front, side away from the sun, top and side in the sun, the same in the shade */
${CELLS}float cell(ivec2 s) { return cells(vI, vec2(s), .08); }
float soft(vec2 c) { return cells(vI, c, .08); }
void main() {
  vec3 q = vP + vN * .05; bool gold = vGold > .5; float v = 1., g = uGlyph[vI].x;
  if (vN.y > -.5 && vN.x > -.5) { float far = (vP.y + 2.9) / .46488, s = 0.; for (int k = 0; k < 14; k++) { vec3 w = q + SUN * far * (float(k) + .3) / 14.; s = max(s, soft(vec2((w.x - g) / .39, (w.z + 4.) / .39) - .5)); } v = 1. - s; }
  vec3 k = vN.y < -.5 ? (gold ? uGold[0] : uPaper[0]) : vN.x < -.5 ? (gold ? uGold[1] : uPaper[1]) : srgb(mix(lin(gold ? uGold[3] : uPaper[3]), lin(gold ? uGold[2] : uPaper[2]), v)); if (vN.x > .5) k *= .97;
  // inside of a letter less sky is seen
  if (vN.y > -.5) { ivec2 n = ivec2(floor(vec2((q.x - g) / .39, (q.z + 4.) / .39))); float depth = (vP.y + 2.9) / .8, shut = vN.z > .5 ? max(cell(n + ivec2(-1, 0)), cell(n + ivec2(1, 0))) * .55 + .3 * cell(n + ivec2(0, 2)) : max(cell(n + ivec2(int(vN.x), 0)), cell(n + ivec2(2 * int(vN.x), 0))); k *= 1. - .33 * shut * smoothstep(0., .9, depth); }
  k *= 1. + vR * (vGold > .5 ? .03 : .006);
  if (vN.x < -.5) { float h = clamp((vP.z + 4.) / 2.73, 0., 1.); k *= mix(.86, 1.03, h); if (vI > 0 && uGlyph[vI - 1].z > .5 && vP.x < g + .4) k *= vec3(.99, .88, .64); }
  if (vN.y < -.5) { vec2 e = min(vQ, 1. - vQ), w = fwidth(vQ); if (vGold > .5) { k = mix(k, k * vec3(1.02, 1.04, 1.4) + .015, .7 * (1. - smoothstep(0., w.y * 1.1, 1. - vQ.y))); k *= 1. - .1 * (1. - smoothstep(0., w.x * .8, e.x)) - .04 * (1. - smoothstep(0., w.y * .8, vQ.y)); } else k *= 1. - .012 * (1. - smoothstep(0., w.x * .8, min(e.x, e.y))); }
  o = vec4(clamp(k, 0., 1.), 1.);
}`;

// ---------- the person and Claude: boxes in the baked light of the sky, with the sun and its shadows live
export const FIGURE_V = COMMON + EYE_V + /* glsl */ `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aSkin; layout(location = 3) in vec4 aRect; layout(location = 4) in vec3 aLight; uniform mat4 uPart[${PARTS}];
out vec3 vP, vL; flat out vec3 vN; out vec2 vSkin, vLight; flat out vec4 vRect; flat out int vI;
void main() { int i = int(aLight.z); vI = i; vL = aP; vN = aN; vSkin = aSkin; vRect = aRect; vLight = aLight.xy; vP = (uPart[i] * vec4(aP, 1.)).xyz; gl_Position = place(vP); }`;
export const FIGURE_F = COMMON + TOWERS + FIGURES + /* glsl */ `
uniform mat3 uTurn[${PARTS}]; uniform vec3 uFrom[${PARTS}], uTo[${PARTS}]; uniform sampler2D uSkin, uLight; uniform float uUp; uniform vec2 uSide; in vec3 vP, vL; flat in vec3 vN; in vec2 vSkin, vLight; flat in vec4 vRect; flat in int vI; out vec4 o;
vec3 tone(vec3 c) { float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x - 6.25 * x * x : .04; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float n = 1. - .0576 / (p + .24 - .76), g = 1. - 1. / (.15 * (p - n) + 1.); return mix(c * n / p, vec3(n), g); }
void main() {
  bool you = vI < 7; vec3 n = vN, base; float a = 1., rough = 0.;
  if (you) {
    vec2 s = vSkin, m = floor(s + .5), w = max(fwidth(s), 1e-4); s = m + clamp((s - m) / w, -.5, .5); vec4 k = texture(uSkin, clamp(s, vRect.xy + .5, vRect.zw - .5) / 64.); if (k.a < .02) discard; base = lin(k.rgb / k.a); a = k.a;
  } else {
    // its edges are rounded
    vec3 r = max(vL - (uTo[vI] - .01375), 0.) - max(uFrom[vI] + .01375 - vL, 0.); n = normalize(vN * .01375 + r * (1. - abs(vN)));
    base = vI > 17 ? vec3(0.) : vec3(.7084, .2016, .0704);
  }
  n = normalize(uTurn[vI] * n); vec3 q = vP + normalize(uTurn[vI] * vN) * .012;
  int own = vI < 6 ? vI : vI == 6 ? 1 : vI < 10 ? vI - 1 : vI > 17 ? 6 : -1;
  float sun = max(dot(n, SUN), 0.); if (sun > 0.) sun *= past(q) * beside(q, own);
  // the hood stands a little in front of the face and throws its shadow on it
  if (vI == 1 && vN.y < -.5) { vec3 d = transpose(uTurn[1]) * SUN, h = vL * 16. - d * (vL.y * 16. + 4.28) / d.y; vec2 k = vec2(h.x + 4.28, 8.28 - h.z) / 8.56 * 8.; if (d.y < 0.) sun *= k.x > 8. || k.y < 0. ? 0. : 1. - texelFetch(uSkin, ivec2(vec2(40., 8.) + clamp(k, 0., 7.99)), 0).a; }
  vec3 sky = mix(texture(uLight, vec2(vLight.x / 4., vLight.y)).rgb, texture(uLight, vec2((vLight.x + (you ? uSide.x : uSide.y)) / 4., vLight.y)).rgb, uUp); sky *= sky;
  if ((vI == 4 || vI == 5) && vN.z < -.5) sky = vec3(.6, .5, .33);
  vec3 e = normalize(vP - vec3(CX, -D, EYE)); if (vI == 6 && dot(e, uTurn[6] * vN) > 0.) { sky = vec3(.012); sun = 0.; } float graze = pow(1. - max(dot(-e, n), 0.), 5.);
  vec3 c = base * (sky + vec3(1.5915, 1.4972, 1.2608) * sun) + sky * (you ? .012 + .12 * graze : .014 + .16 * graze) + (you ? .008 + .02 * (1. - smoothstep(0., .3, base)) : vec3(.016)) * sun;
  o = vec4(srgb(tone(c)) * a, a);
}`;
