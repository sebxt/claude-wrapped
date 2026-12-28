import { at, picture } from '../files';
import { cl, H, io, out, p, rem, W } from '../fit';
import { glyph } from './glyphs';
import { COLUMNS, LAND, LIGHTS } from './land';
import { CASTS, FIGURE_F, FIGURE_V, LAND_F, LAND_V, LETTER_F, LETTER_V, PARTS, TOWER_F, TOWER_V } from './light';
import { grown, type Year } from './months';

/** the left edge of January, and from month to month */
const X0 = -17.5, PITCH = 3, CX = -8, rad = Math.PI / 180, FILES = ['land', 'shade', 'columns', 'light', 'skin'] as const;
export { FILES as PARTS };
/** how far a column of the land still is below its place (the same in light.ts) */
const below = (x: number, y: number, t: number) => { const q = cl((12 + ((x + 8) * 66) / (y + 66)) / 40), a = 0.2 * q + (0.08 * (y + 36)) / 166; return -(4 + 0.49 * (y + 66)) * (1 - cl((t - 0.02 - a) / 0.34)) ** 3.2; };
const hop = (t: number, from: number, dur: number, h: number) => { const q = (t - from) / dur; return q > 0 && q < 1 ? 4 * h * q * (1 - q) : 0; }, bump = (t: number, from: number, dur: number) => { const q = (t - from) / dur; return q > 0 && q < 1 ? Math.sin(Math.PI * q) : 0; };

// ---------- places of parts: 4 x 4, column by column
type M = number[];
const mul = (a: M, b: M): M => { const o: M = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o.push(a[r]! * b[c * 4]! + a[r + 4]! * b[c * 4 + 1]! + a[r + 8]! * b[c * 4 + 2]! + a[r + 12]! * b[c * 4 + 3]!); return o; };
const move = (x: number, y: number, z: number): M => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], size = (x: number, y = x, z = x): M => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
/** first around x, then y, then z, in degrees */
const turn = (x: number, y: number, z: number): M => { const [a, b, c] = [x * rad, y * rad, z * rad], [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)]; return [cb * cc, cb * sc, -sb, 0, sa * sb * cc - ca * sc, sa * sb * sc + ca * cc, sa * cb, 0, ca * sb * cc + sa * sc, ca * sb * sc - sa * cc, ca * cb, 0, 0, 0, 0, 1]; };
/** the other way round, for a part that is moved, turned and made larger evenly */
const back = (m: M): M => { const k = m[0]! ** 2 + m[1]! ** 2 + m[2]! ** 2, r = [m[0]!, m[4]!, m[8]!, 0, m[1]!, m[5]!, m[9]!, 0, m[2]!, m[6]!, m[10]!, 0].map(v => v / k), t = [m[12]!, m[13]!, m[14]!]; return [...r, ...[0, 1, 2].map(i => -(r[i]! * t[0]! + r[i + 4]! * t[1]! + r[i + 8]! * t[2]!)), 1]; };

type Box = [low: [number, number, number], high: [number, number, number]];
/** The person: the parts of a figure of blocks in sixteenths, seen from the joint, and where they lie in the picture of the skin. Then Claude: body, arms, legs, eyes. */
const limb = (w: number, d: number, h: number, x: number, y: number, z: number, more = 0): Box => [[-x - more, -y - more, -z - more], [w - x + more, d - y + more, h - z + more]];
const BODY: { box: Box; skin?: [number, number, number, number, number] }[] = [
  { box: limb(8, 4, 12, 4, 2, 0), skin: [16, 16, 8, 4, 12] }, { box: limb(8, 8, 8, 4, 4, 0), skin: [0, 0, 8, 8, 8] }, { box: limb(4, 4, 12, 4, 1.97, 10), skin: [40, 16, 4, 4, 12] }, { box: limb(4, 4, 12, 0, 1.97, 10), skin: [32, 48, 4, 4, 12] },
  { box: limb(4, 4, 12, 2, 2, 12), skin: [0, 16, 4, 4, 12] }, { box: limb(4, 4, 12, 2, 2, 12), skin: [16, 48, 4, 4, 12] }, { box: limb(8, 8, 8, 4, 4, 0, 0.28), skin: [32, 0, 8, 8, 8] },
  { box: [[-6, -4, -4], [6, 4, 4]] }, { box: [[-8, -1.5, -2], [-5.8, 1.5, 0]] }, { box: [[5.8, -1.5, -2], [8, 1.5, 0]] },
  ...[-3.6, -1.8, 2.4, 4.2].flatMap(a => [[-2.8, -1.6], [1.2, 2.4]].map(([b, c]): { box: Box } => ({ box: [[a, b!, 0], [a + 1, c!, 3.4]] }))),
  { box: [[-3.88, -4.12, -0.88], [-3.12, -3.6, 0.88]] }, { box: [[3.12, -4.12, -0.88], [3.88, -3.6, 0.88]] },
];
const JOINT: [number, number, number][] = [[0, 0, 0], [0, 0, 12], [-4, 0, 10], [4, 0, 10], [-2, 0, 0], [2, 0, 0], [0, 0, 12]];

class Program {
  readonly id: WebGLProgram; private known = new Map<string, WebGLUniformLocation | null>();
  constructor(private gl: WebGL2RenderingContext, v: string, f: string) {
    const id = this.id = gl.createProgram()!; for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(k)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(id, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h) ?? 'shader'); }
    gl.linkProgram(id); if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id) ?? 'program');
  }
  at(n: string) { if (!this.known.has(n)) this.known.set(n, this.gl.getUniformLocation(this.id, n)); return this.known.get(n)!; }
}
const QUADS = 32000;
/** corners of quads, laid out one after the other */
interface Shape { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; n: number }

/** The land as the blocks that are seen, whole numbers only: place, column, and 10 + its height for a side that shows only while the columns move. */
function land(): Int16Array<ArrayBuffer> {
  const o: number[] = [], far = (y: number) => (y + 66) / 66, high = (x: number, y: number) => (y < 34 ? 0 : +(LAND.tops[y - 34]?.[x + 64] ?? 0)), quad = (c: number[], x: number, y: number, f = 0) => { for (let i = 0; i < 12; i += 3) o.push(c[i]!, c[i + 1]!, c[i + 2]!, x, y, f); };
  const top = (x: number, y: number, z: number) => quad([x, y, z, x + 1, y, z, x + 1, y + 1, z, x, y + 1, z], x, y), front = (x: number, y: number, a: number, b: number, f = 0) => quad([x, y, a, x + 1, y, a, x + 1, y, b, x, y, b], x, y, f);
  const side = (x: number, y: number, a: number, b: number, cx: number, f = 0) => quad([x, y, a, x, y + 1, a, x, y + 1, b, x, y, b], cx, y, f);
  for (let y = -30; y <= 129; y++) for (let x = Math.max(-64, Math.floor(CX - 12.4 * far(y))); x <= Math.min(91, CX + 28.6 * far(y)); x++) {
    const low = y < -1, z = low ? -4 : high(x, y); top(x, y, z); if (y === -1) front(x, y, -4, 0); else if (!low && high(x, y - 1) < z) front(x, y, high(x, y - 1), z); else if (x > CX) front(x, y, z - 2, z, 10 + z);
    if (x + 1 <= CX) { const n = low ? z : high(x + 1, y); if (n < z) side(x + 1, y, n, z, x); side(x + 1, y, Math.min(n, z) - 4, Math.min(n, z), x, 10 + Math.min(n, z)); } else if (x >= CX && !low && high(x - 1, y) < z) side(x, y, high(x - 1, y), z, x);
  }
  const wood = new Set(LAND.trees.map(([x, y, z]) => `${x},${y},${z}`)), open = (x: number, y: number, z: number) => !wood.has(`${x},${y},${z}`);
  for (const [x, y, z] of LAND.trees as [number, number, number][]) { if (open(x, y - 1, z)) front(x, y, z, z + 1); if (z < 13 && open(x, y, z + 1)) top(x, y, z + 1); if (x + 1 <= CX && open(x + 1, y, z)) side(x + 1, y, z, z + 1, x); if (x >= CX && open(x - 1, y, z)) side(x, y, z, z + 1, x); }
  if (o.length / 24 > QUADS) throw new Error('land'); return new Int16Array(o);
}

/** The one place where the year is built: one WebGL2 context, handed from screen to screen, because a phone has little room for them. */
class Stage {
  readonly canvas = document.createElement('canvas'); readonly gl: WebGL2RenderingContext; user: object | null = null; life = 0; loaded = false; ready: Promise<void>; private pictures: (HTMLImageElement | null)[] = [];
  prog!: Record<'land' | 'tower' | 'letter' | 'figure', Program>; tex: WebGLTexture[] = []; cells!: WebGLTexture; land!: Shape; tower!: Shape; letter!: Shape; figure!: Shape; private index!: WebGLBuffer;
  constructor() {
    const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL2'); this.gl = gl; this.canvas.className = 'towers';
    this.canvas.addEventListener('webglcontextlost', e => e.preventDefault()); this.canvas.addEventListener('webglcontextrestored', () => { this.make(); this.load(); });
    this.ready = Promise.all(FILES.map(f => picture(at(`blocks/months-${f}.webp`)))).then(l => { this.pictures = l; if (!gl.isContextLost()) { this.make(); this.load(); } });
  }
  private make() {
    const gl = this.gl; this.prog = { land: new Program(gl, LAND_V, LAND_F), tower: new Program(gl, TOWER_V, TOWER_F), letter: new Program(gl, LETTER_V, LETTER_F), figure: new Program(gl, FIGURE_V, FIGURE_F) };
    const n = QUADS, q = new Uint32Array(n * 6); for (let i = 0; i < n; i++) q.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); this.index = gl.createBuffer()!; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, q, gl.STATIC_DRAW);
    this.land = this.shape([3, 3], gl.SHORT); this.tower = this.shape([3, 4, 4, 2]); this.letter = this.shape([3, 4, 4]); this.figure = this.shape([3, 3, 2, 4, 3]); this.fill(this.land, land(), 6); this.fill(this.figure, figures(), 15);
    this.cells = gl.createTexture()!; this.life++;
  }
  private load() {
    const gl = this.gl; this.tex = this.pictures.map((im, i) => {
      const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im!); const many = i < 3; if (many) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, many ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
    }); this.loaded = true;
  }
  private shape(parts: number[], type: number = this.gl.FLOAT): Shape {
    const gl = this.gl, vao = gl.createVertexArray()!, buffer = gl.createBuffer()!, b = type === gl.FLOAT ? 4 : 2, stride = parts.reduce((a, c) => a + c, 0) * b; let at = 0; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, false, stride, at); at += n * b; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index); gl.bindVertexArray(null); return { vao, buffer, n: 0 };
  }
  /** wide = numbers for each corner */
  fill(s: Shape, data: Float32Array<ArrayBuffer> | Int16Array<ArrayBuffer>, wide: number) { const gl = this.gl; s.n = data.length / wide / 4; gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); }
  paint(s: Shape, from = 0, n = s.n - from) { const gl = this.gl; gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, from * 24); }
}
const stages: Stage[] = [];
/** the first one that nobody looks at any more */
const stage = (user: object) => { let s = stages.find(q => !q.user || !q.canvas.isConnected); if (!s) stages.push(s = new Stage()); s.user = user; return s; };

/** every side of every box: corner in blocks, normal, place in the skin, the part of the skin it belongs to, place in the light, number of the box */
function figures(): Float32Array<ArrayBuffer> {
  const o: number[] = [];
  BODY.forEach(({ box: [a, b], skin }, i) => {
    const [x0, y0, z0, x1, y1, z1] = [...a, ...b].map(v => v / 16) as [number, number, number, number, number, number], light = LIGHTS[Math.min(i, LIGHTS.length - 1)]!;
    const S = [[[x0, y0], [x1, y0], [0, -1, 0]], [[x0, y1], [x0, y0], [-1, 0, 0]], [[x1, y0], [x1, y1], [1, 0, 0]], [[x1, y1], [x0, y1], [0, 1, 0]]] as const, faces: { c: number[][]; n: readonly number[] }[] = S.map(([p, q, n]) => ({ c: [[...p, z0], [...q, z0], [...q, z1], [...p, z1]], n }));
    faces.push({ c: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1] }, { c: [[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], n: [0, 0, -1] });
    const [u, v, w, d, h] = skin ?? [0, 0, 0, 0, 0], R = [[u + d, v + d, w, h], [u, v + d, d, h], [u + d + w, v + d, d, h], [u + 2 * d + w, v + d, w, h], [u + d, v, w, d], [u + d + w, v, w, d]];
    faces.forEach(({ c, n }, f) => { const [sx, sy, sw, sh] = R[f] as [number, number, number, number], l = light[f]!; c.forEach((q, k) => { const e = k === 1 || k === 2 ? 1 : 0, t = k < 2 ? 1 : 0; o.push(...q, ...n, sx + e * sw, sy + t * sh, sx, sy, sx + sw, sy + sh, (l[0]! + e * l[2]!) / 256, (l[1]! + t * l[3]!) / 256, i); }); });
  });
  return new Float32Array(o);
}

/** The towers of the year: the rendered land, on it twelve towers of rendered blocks as high as the person's own months, the letters, the person on the record and Claude beside it. */
export class Towers {
  readonly el: HTMLElement; readonly ready: Promise<unknown>; private s: Stage | null = null; private shown = -1; private life = 0; private cells: { left: number; w: number }[] = []; private poppy = -1; private wide = 0; private high = 0; private sure = false; private away: AbortController | null = null;
  constructor(private y: Year, private letters: string | string[] = 'JFMAMJJASOND') {
    let s: Stage; try { s = stage(this); } catch { this.el = document.createElement('div'); this.ready = Promise.resolve(); return; }
    this.s = s; this.el = s.canvas; this.el.className = 'towers'; this.el.style.cssText = `width:${rem(W)};height:${rem(H)}`; this.ready = s.ready;
    // a poppy grows on the lowest tower of the year, if it is low enough to look down on it
    const low = y.towers.map((t, i) => ({ n: t.n, i })).filter(q => q.n > 0 && q.n <= 36 && q.i !== y.rec && q.i !== y.mate).sort((a, b) => a.n - b.n)[0]; if (low) this.poppy = low.i;
  }
  /** the letters of the months, built once */
  private spell() {
    const s = this.s!, gl = s.gl, Q = 0.39, o: number[] = [], map = new Uint8Array(120 * 9); let r = 9; const rnd = () => (r = (r * 16807) % 2147483647) / 1073741823 - 1;
    this.cells = Array.from({ length: 12 }, (_, i) => {
      const g = glyph(this.letters[i]!), w = g[0]!.length, left = CX + ((X0 + PITCH * i + 1 - CX) * 63.1) / 66 - (w * Q) / 2, on = (c: number, z: number) => !!g[6 - z]?.[c], gold = this.y.towers[i]!.gold ? 1 : 0;
      for (let z = 0; z < 7; z++) for (let c = 0; c < w; c++) {
        if (!on(c, z)) continue; map[(z + 1) * 120 + i * 10 + 1 + c] = 255; const x = left + c * Q, h = -4 + z * Q, v = rnd(), quad = (n: number[], p: number[][]) => p.forEach((q, k) => o.push(...q, ...n, i, k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0, v, gold));
        quad([0, -1, 0], [[x, -2.9, h], [x + Q, -2.9, h], [x + Q, -2.9, h + Q], [x, -2.9, h + Q]]); if (!on(c, z + 1)) quad([0, 0, 1], [[x, -2.9, h + Q], [x + Q, -2.9, h + Q], [x + Q, -2.1, h + Q], [x, -2.1, h + Q]]);
        if (!on(c + 1, z) && x + Q < CX) quad([1, 0, 0], [[x + Q, -2.9, h], [x + Q, -2.1, h], [x + Q, -2.1, h + Q], [x + Q, -2.9, h + Q]]); if (!on(c - 1, z) && x > CX) quad([-1, 0, 0], [[x, -2.1, h], [x, -2.9, h], [x, -2.9, h + Q], [x, -2.1, h + Q]]);
      }
      return { left, w };
    });
    s.fill(s.letter, new Float32Array(o), 11); gl.bindTexture(gl.TEXTURE_2D, s.cells); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 120, 9, 0, gl.RED, gl.UNSIGNED_BYTE, map); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  /** how high each of the four columns of a tower is at the moment t: front left, front right, back left, back right */
  private heights(i: number, t: number): number[] {
    const { towers, rec, mate, ride, side } = this.y, w = towers[i]!, have = w.n * grown(w, t, i === rec), f = Math.floor(w.n / 4), rest = w.n % 4;
    if (i === rec) { const h = Math.ceil(w.n / 4) * (have / Math.max(w.n, 1)); return [0, 1, 2, 3].map(j => Math.min(h, f + (j < rest ? 1 : 0))); }
    if (i === mate && ride !== null) { const h = Math.min(f, have / 4), spot = side < 0 ? 2 : 3; return [0, 1, 2, 3].map(j => h + (rest && j === spot ? cl(have - w.n + 1) : 0)); }
    return [0, 1, 2, 3].map(j => { const u = (have - j) / 4; return u <= 0 ? 0 : Math.floor(u) + Math.min(1, (u - Math.floor(u)) * 4); });
  }
  /** the four boxes of the cloud: low corner, high corner. It comes from the side on which the person stands */
  private cloud(t: number) {
    const right = this.y.rec > 5, from = 32 * (1 - out(p(t, 0, 2.2))), low = this.y.rec >= 9 || this.y.rec <= 2 ? 0 : COLUMNS.low;
    return ([[3.6, 44, 39.3, 42.2, 3.5], [8.6, 38, 42.2, 45.2, 3], [16, 21.5, 45.2, 47.2, 2.5], [27, 32, 45.2, 46.6, 2.5]] as const).map(([a, b, z, h, d]) => { const [x0, x1] = right ? [a + from, b + from] : [4 - b - from, 4 - a - from]; return [x0, 20 - d, z - low, x1, 20 + d, h - low] as const; });
  }
  private build(hs: number[][], t: number): Float32Array<ArrayBuffer> {
    const o: number[] = [], C = COLUMNS, g = 0.0125, b = 0.073; type V = readonly [number, number, number];
    const quad = (c: readonly V[], a: readonly V[] | V, kind: number, q: readonly number[] = [0, 0, 0, 0], n = 0, m = 0) => c.forEach((v, k) => { const w = (Array.isArray(a[0]) ? a[k] : a) as V; o.push(...v, ...w, kind, q[0]!, q[1]!, q[2]!, q[3] ?? 0, n, m); });
    // the cloud first, it comes from the side
    const right = this.y.rec > 5; this.cloud(t).forEach(([a, y0, z0, e, y1, z1]) => {
      quad([[a, y0, z0], [e, y0, z0], [e, y0, z1], [a, y0, z1]], C.cloud[0] as unknown as V, 4); quad([[a, y0, z0], [e, y0, z0], [e, y1, z0], [a, y1, z0]], C.cloud[1] as unknown as V, 4); const s = right ? a : e; quad([[s, y0, z0], [s, y1, z0], [s, y1, z1], [s, y0, z1]], C.cloud[0] as unknown as V, 4);
    }); this.sky = o.length / 52;
    hs.forEach((h, i) => {
      const w = this.y.towers[i]!, x = X0 + PITCH * i, k = w.gold ? 1 : 0, [lit, shade] = C.top[k]!, [rim, dim] = C.rim[k]!, near = i ? Math.max(...hs[i - 1]!) : 0, other = i && this.y.towers[i - 1]!.gold ? 1 : 0; if (Math.max(...h) <= 0) return;
      for (const [j, z] of h.entries()) {
        const a = j & 1, e = j >> 1; if (z <= 0) continue; const x0 = x + a, x1 = x0 + 1, y0 = e, y1 = e + 1, foot = e ? Math.max(0, Math.min(h[a]!, z) - 0.02) : 0, top = z - g, neck = top - b;
        // the front: the rendered one up to the round edge, then the edge, then the top
        const l = a ? 0 : x > CX - 2 ? 0 : 0.05, r = a && x + 2 < CX ? 0 : a ? 0.05 : 0, c: V[] = [[x0 - l, y0, foot], [x1 + r, y0, foot], [x1 + r, y0, neck], [x0 - l, y0, neck]]; if (neck > foot) quad(c, c.map(([q, , s]) => [q, 0, s] as V), 0, C.front[k]![i]!, z - 1, z > Math.min(...h) + 0.5 ? 0.24 - 0.17 * k : 0);
        const f0 = x0 + g, f1 = x1 - g, p0 = f0 + 0.045, p1 = f1 - 0.045, L = [f0, y0, neck] as V, R = [f1, y0, neck] as V, l1 = [p0, y0 + 0.02, top - 0.012] as V, r1 = [p1, y0 + 0.02, top - 0.012] as V, l2 = [p0, y1 - g, top] as V, r2 = [p1, y1 - g, top] as V, plain = (c: V[], u: V, v: V) => quad(c, u, 3, v);
        if (z < 13.4) { const D = dim!.map(v => v * 0.93) as unknown as V; plain([[x0, y0 + 0.02, neck - 0.01], [x1, y0 + 0.02, neck - 0.01], [x1, y1, neck - 0.01], [x0, y1, neck - 0.01]], D, D); plain([l1, r1, r2, l2], lit as unknown as V, shade as unknown as V); plain([R, [f1, y1 - g, neck], r2, r1], rim as unknown as V, dim as unknown as V); plain([[f0, y1 - g, neck], L, l1, l2], shade as unknown as V, dim as unknown as V); }
        plain([L, R, r1, l1], rim as unknown as V, dim as unknown as V);
        // the sides that the camera sees: the left one of the towers at its right, the right one of those at its left
        if (x > CX && !a) { const q: V[] = [[x0, y1 + (e ? 0.1 : 0), 0], [x0, y0, 0], [x0, y0, neck + 0.03], [x0, y1 + (e ? 0.1 : 0), neck + 0.03]]; quad(q, q, 1, [...C.lone[k]![i]!, ...C.near[k]![other]![i]!], near); }
        if (x > CX && a && z > h[j - 1]! + 0.01) { const s = h[j - 1]!, q: V[] = [[x0, y1, s], [x0, y0, s], [x0, y0, neck], [x0, y1, neck]]; quad(q, q.map(([, m, n]) => [x, m, n] as V), 1, [...C.lone[k]![i]!, ...C.near[k]![other]![i]!], 0); }
        if (x + 2 < CX && a) { const q: V[] = [[x1, y0, 0], [x1, y1 + (e ? 0.1 : 0), 0], [x1, y1 + (e ? 0.1 : 0), neck + 0.03], [x1, y0, neck + 0.03]]; quad(q, q, 2, [...C.lone[k]![i]!, C.dim[k]!, 0]); }
        if (x + 1 < CX && !a && z > h[j + 1]! + 0.01) { const s = h[j + 1]!, q: V[] = [[x1, y0, s], [x1, y1, s], [x1, y1, neck], [x1, y0, neck]]; if (x + 2 < CX) quad(q, q.map(([, m, n]) => [x + 2, m, n] as V), 2, [...C.lone[k]![i]!, C.dim[k]!, 0]); else quad(q, rim as unknown as V, 3, dim as unknown as number[]); }
      }
      if (i === this.poppy) { const z = h[1]! + 0.02 - (1 - cl(w.n * grown(w, t) - (w.n > 1 ? 1 : 0))), s = 0.442, [u, v] = C.poppy as [number, number]; if (h[1]! > 0 || w.n === 1) for (const a of [0.5 + Math.PI / 4, 0.5 - Math.PI / 4]) { const dx = Math.cos(a) * s * 1.414, dy = Math.sin(a) * s * 1.414, X = x + 1.35, Z = z + 1.25; quad([[X - dx, 0.55 - dy, z], [X + dx, 0.55 + dy, z], [X + dx, 0.55 + dy, Z], [X - dx, 0.55 - dy, Z]], [[u, v + 64, 0], [u + 64, v + 64, 0], [u + 64, v, 0], [u, v, 0]], 5); } }
    });
    return new Float32Array(o);
  }
  private sky = 0;
  /** where the person and Claude are at the moment t: the place of each box */
  private pose(t: number, rec: number, mate: number): { parts: M[]; up: number; you: number[]; claude: number[] } {
    const { y } = this, { go, top, ride, look, side } = y, last = io(p(t, top - 0.04, 0.2), 2), fly = hop(t, top, 0.38, y.rec <= 2 || y.rec >= 9 ? 2.7 : 1.3), arms = out(p(t, top - 0.02, 0.17), 2.4), us = io(p(t, go - 0.24, 0.16)), air = bump(t, top, 0.38), high = y.towers[y.mate]!.n / 4;
    // he is turned to the months that grow, his eyes follow Claude up; he looks at us; up he goes, and flies on a little when the tower stops
    const side1 = y.turn === null ? look : look * (1 - 2 * io(p(t, y.turn - 0.1, 0.24))), stop = y.turn !== null ? y.turn - 0.1 : y.rec === 0 && y.towers.filter(w => w.n).length > 3 ? ride! + 0.55 : 99, see = ride === null || high < 4 ? 0 : io(p(t, ride + 0.02, 0.22)) * (1 - io(p(t, stop, 0.24))), down = io(p(t, go, 0.1)) * (1 - last), rest = y.rec > 5 ? -14 : 14, far = y.rec === 0 || y.rec === 11 ? 150 : 128;
    const X = X0 + PITCH * y.rec + 1, z = rec + below(X, 0, t) + fly, root = mul(mul(move(X, 0.6, z), turn(0, 0, 60 * side1 * (1 - last) + rest * last)), size(4.5));
    const head = turn(16 + (-22 - 34 * see) * (1 - us) * (1 - last) + 12 * down, 0, side1 * (6 * (1 - us) - 48 * us) * (1 - last)), R = [turn(0, 0, 0), head, turn(0, far * arms, 0), turn(0, -far * arms, 0), turn(16 * air, 0, 0), turn(-16 * air, 0, 0), head];
    const parts = JOINT.map((j, i) => mul(mul(root, move(j[0] / 16, j[1] / 16, j[2] / 16 + 0.75)), R[i]!));
    // Claude rides beside him, turns to him, looks down at him, and up after him
    const turned = io(p(t, go - 0.28, 0.16)), after = io(p(t, top - 0.16, 0.2), 2), H1 = Math.max(...this.y.towers.map(w => w.n / 4)), lean = 20 + 12 * cl((H1 - high - 13) / 30), start = y.turn === null ? look : side1, jump = ride === null ? hop(t, y.towers[y.mate]!.at, 0.24, 0.9) : hop(t, ride + 0.25, 0.22, 1.3), CXm = X0 + PITCH * y.mate + 1;
    const e = mul(move(CXm + 0.06 * side, 0.86, mate + below(CXm, 0, t) + jump), size(3.4)), body = mul(mul(e, move((0.24 * side) / 3.4, 0, 6.3 / 16)), turn(-lean + lean * (1 - turned) + (lean + 18) * turned * (1 - after) * cl(high / 20), 0, 30 * start * (1 - turned) - 34 * side * turned));
    const q = t > top + 0.48 && t < top + 0.62 ? 1 - 0.88 * bump(t, top + 0.48, 0.14) ** 0.6 : 1, eye = mul(body, mul(move(0, 0, 1 / 16), size(1, 1, q)));
    parts.push(body, body, body, ...Array<M>(8).fill(e), eye, eye); return { parts, up: arms, you: [X, 0.6, z + 4.6, 6.6], claude: [CXm, 0.86, mate + 1.4, 2.6] };
  }
  /** t = seconds of the film */
  draw(t: number) {
    const s = this.s; if (!s || s.user !== this || !s.loaded) return; const gl = s.gl; if (gl.isContextLost()) return;
    if (!this.away) { this.away = new AbortController(); window.addEventListener('resize', () => { if (!this.el.isConnected || s.user !== this) this.away?.abort(); else { this.wide = 0; this.shown = -1; this.draw(this.last); } }, { signal: this.away.signal }); }
    const place = this.el.clientWidth; if (!this.wide || (place && !this.sure)) { const k = Math.min(3, (place * (window.devicePixelRatio || 1)) / W || 3); this.wide = Math.round(W * k); this.high = Math.round(H * k); this.sure = place > 0; this.shown = -1; }
    const q = Math.min(this.y.end, Math.max(0, t)); this.last = q; if (q === this.shown && s.life === this.life) return; if (s.life !== this.life) { this.life = s.life; this.spell(); } this.shown = q;
    this.pace(q); const c = s.canvas, k = this.rough && q < this.y.end ? 2 / 3 : 1, wide = Math.round(this.wide * k), high = Math.round(this.high * k); if (c.width !== wide || c.height !== high) { c.width = wide; c.height = high; }
    gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (q <= 0) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const { y } = this, hs = y.towers.map((_, i) => this.heights(i, q)), feet = new Float32Array(hs.flatMap(h => (Math.max(...h) > 1.001 ? [2, 2] : [h[1]! > 0.01 ? 2 : 1, h[2]! > 0.01 ? 2 : 1]))), tall = new Float32Array(hs.map(h => { const l = [...h].sort((a, b) => b - a); return l[0]! > 1.001 ? l[1]! : l[0]!; })), on = (i: number) => Math.min(...hs[i]!.slice(0, 2)), f = this.pose(q, hs[y.rec]![0]!, on(y.mate));
    s.fill(s.tower, this.build(hs, q), 13);
    const lift = new Float32Array(12); y.towers.forEach((w, i) => { const x = X0 + 1 + 3 * i; lift[i] = below(x, -3, q) + hop(q, w.at - 0.03, w.n ? 0.19 : 0.15, w.n ? 0.75 : 0.4); });
    const sky = new Float32Array(this.cloud(q).flat()), glyphs = new Float32Array(this.cells.flatMap((l, i) => [l.left, l.w, y.towers[i]!.gold ? 1 : 0, 0])), casts = [0, 6, 2, 3, 4, 5, 7, 8, 9], near = new Float32Array([...f.you, ...f.claude]), inverse = new Float32Array(casts.flatMap(i => back(f.parts[i]!))), box = (n: 0 | 1, l: number[]) => new Float32Array(l.flatMap(i => BODY[i]!.box[n].map(v => v / 16)));
    const use = (g: Program) => {
      gl.useProgram(g.id); gl.uniform1f(g.at('uT'), q); gl.uniform1fv(g.at('uH'), tall); gl.uniform2fv(g.at('uFoot'), feet); gl.uniform3fv(g.at('uCloud'), sky); gl.uniform1f(g.at('uTop'), Math.max(...tall)); gl.uniform1f(g.at('uMass'), Math.min(1, tall.reduce((a, h) => a + h, 0) / 250)); gl.uniform1fv(g.at('uLift'), lift); gl.uniform4fv(g.at('uGlyph'), glyphs); gl.uniform4fv(g.at('uNear'), near); gl.uniformMatrix4fv(g.at('uBack'), false, inverse); gl.uniform3fv(g.at('uLow'), box(0, casts)); gl.uniform3fv(g.at('uHigh'), box(1, casts));
      for (const [i, n] of ['uLand', 'uShade', 'uColumns', 'uLight', 'uSkin', 'uCells'].entries()) gl.uniform1i(g.at(n), i); return g;
    };
    s.tex.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); }); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, s.cells);
    const tower = use(s.prog.tower); gl.uniform2f(tower.at('uSize'), ...COLUMNS.size); s.paint(s.tower, 0, this.sky);
    use(s.prog.land); s.paint(s.land);
    use(s.prog.tower); s.paint(s.tower, this.sky);
    const figure = use(s.prog.figure); gl.uniformMatrix4fv(figure.at('uPart'), false, new Float32Array(f.parts.flat())); gl.uniformMatrix3fv(figure.at('uTurn'), false, new Float32Array(f.parts.flatMap(m => [m[0]!, m[1]!, m[2]!, m[4]!, m[5]!, m[6]!, m[8]!, m[9]!, m[10]!]))); const all = BODY.map((_, i) => i); gl.uniform3fv(figure.at('uFrom'), box(0, all)); gl.uniform3fv(figure.at('uTo'), box(1, all)); gl.uniform1f(figure.at('uUp'), f.up); gl.uniform2f(figure.at('uSide'), y.rec === 0 ? 2 : y.rec === 11 ? 3 : 1, y.side < 0 ? 1 : 2); s.paint(s.figure);
    const letter = use(s.prog.letter); COLUMNS.letters.forEach((l, i) => gl.uniform3fv(letter.at(i ? 'uGold' : 'uPaper'), new Float32Array(l.flat()))); s.paint(s.letter);
    gl.bindVertexArray(null);
  }
  private last = 0; private clock = 0; private before = 0; private mean = 16; private rough = false; private tried = false;
  /** An old phone that cannot keep up while the film plays gets two pixels for three until the last picture. If that does not make it faster (a phone that saves its battery shows 30 pictures a second whatever they cost), it gets them all back. */
  private pace(t: number) {
    const now = performance.now(), took = now - this.clock, on = Math.abs(took - (t - this.before) * 1000) < 14 && took < 120; this.clock = now; this.before = t; if (!on) return;
    this.mean += (Math.min(took, 40) - this.mean) * 0.1; if (this.mean < 25 || (this.tried && !this.rough)) return; this.rough = !this.tried; this.tried = true; this.mean = 16;
  }
}
