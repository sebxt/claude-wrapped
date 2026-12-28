import { cl, out, p, smooth } from '../fit';
import { linear, STRIDE, type Table } from './gl';
import { bounds, cut, fine, inset, rect, wave, type Shape } from './shape';

/** The sun and the sky over a sheet. These are the numbers of the designs. */
export interface Light { /** where the sun stands: degrees from the right, against the clock */ az: number; /** degrees above the table */ el: number; sun: number; color: string; sky: string; strength: number }
export const DAY: Light = { az: 128, el: 36, sun: 3.9, color: '#FFF1DC', sky: '#DCE6FF', strength: 0.62 };

/** What a piece is cut from and how it lies. All lengths in points. */
export interface Paper {
  color: string;
  /** how high its lower side lies above the table (default 3) */ z?: number;
  /** how thick it is (1.4) */ thick?: number;
  /** how much it is not flat: up to so many points of a soft wave (0). A piece that waves lies partly higher, so its shadow is not the same everywhere. */ warp?: number;
  /** more height at a place of the page: folds, curls, a corner that comes up */ lift?: (x: number, y: number) => number;
  /** no side of its triangles is longer (9). A piece that waves or has a lift has such triangles by itself; a flat one that is going to bend or to be rolled out needs a step. */ step?: number;
  /** the cut edge: so wide, sloping down by `drop`, in this color (a lighter tone of the paper) */ edge?: { w: number; drop?: number; color?: string };
  /** how rough the paper is (0.10), how uneven its color (0.05), and the short fibers of construction paper (0; the cover has 0.17) */ grain?: number; var?: number; fiber?: number;
  /** what is printed on it: the part `at` of the page (x, y, w, h) shows the part `from` of the canvas given to `sheet.print` (in its pixels). ink = print only the shape of what is on the canvas, in this color */
  print?: { from: [number, number, number, number]; at: [number, number, number, number]; ink?: string }; /** the same for a body that brings its own places in the canvas */ ink?: string;
  seed?: number;
  /** how much of the sky it takes from what lies around it (1). A thin thing that stands on its edge takes less than a closed one: a ring 0.65 */ dark?: number;
}
const D = Math.PI / 180;
/** how much larger a piece looks that is h points closer to an eye that hangs `eye` points above the table */
export const near = (h: number, eye = 700) => eye / Math.max(50, eye - h);

export interface Way { /** points from its place */ x?: number; y?: number; /** points above its place */ h?: number; /** degrees, clockwise */ rot?: number; /** degrees: its upper edge comes up toward us */ tx?: number; /** degrees: its left edge comes up */ ty?: number; /** degrees: tx and ty turn around lines that are turned by so much, for a piece that lies askew */ axis?: number; /** size */ scl?: number }
/** One piece of paper, or several that move as one. */
export class Piece {
  /** its middle at rest: it turns around it */ cx: number; cy: number; cz: number; left: number; top: number; right: number; bottom: number;
  shown = true; high = 0; private from = 0; private count = 0; private rest: Float32Array | null = null; private bent = false; private tall = 0;
  constructor(readonly sheet: Sheet, readonly id: number, private v: Float32Array, private n: Float32Array, z: number, box: [number, number, number, number]) {
    [this.left, this.top, this.right, this.bottom] = box; this.cx = (this.left + this.right) / 2; this.cy = (this.top + this.bottom) / 2; this.cz = z; for (let i = 2; i < v.length; i += 3) this.tall = Math.max(this.tall, v[i]!); this.high = this.tall; this.count = v.length / 3;
  }
  /** it turns around this place of the page instead of its middle */
  around(x: number, y: number) { this.cx = x; this.cy = y; return this; }
  hide(on = true) { this.shown = !on; if (on) this.sheet.matrix(this.id, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -30); }
  /** Where it is now, seen from where it lies at rest: set() = at rest. Shows it. bend = the shape of the piece itself: it gets the place and the direction of every corner at rest, as [x, y, z, nx, ny, nz], and changes them, before the piece is moved. */
  set({ x = 0, y = 0, h = 0, rot = 0, tx = 0, ty = 0, axis = 0, scl = 1 }: Way = {}, bend?: (c: Float32Array, i: number) => void) {
    if (!bend && this.bent) this.flat(); let tall = this.tall; if (bend) tall = this.shape(bend); const a = Math.cos((rot + axis) * D), b = Math.sin((rot + axis) * D), c = Math.cos(tx * D), s = Math.sin(tx * D), e = Math.cos(ty * D), f = Math.sin(ty * D);
    // first ty (around the line from top to bottom), then tx (around the line from left to right), then rot
    const m = [a * e + b * s * f, -b * c, a * f - b * s * e, b * e - a * s * f, a * c, b * f + a * s * e, -c * f, -s, c * e].map(v => v * scl), { cx, cy, cz } = this; if (axis) { const k = Math.cos(axis * D), l = Math.sin(axis * D); for (let i = 0; i < 9; i += 3) { const u = m[i]!, v = m[i + 1]!; m[i] = u * k - v * l; m[i + 1] = u * l + v * k; } }
    this.sheet.matrix(this.id, m[0]!, m[1]!, m[2]!, cx + x - m[0]! * cx - m[1]! * cy - m[2]! * cz, m[3]!, m[4]!, m[5]!, cy + y - m[3]! * cx - m[4]! * cy - m[5]! * cz, m[6]!, m[7]!, m[8]!, cz + h - m[6]! * cx - m[7]! * cy - m[8]! * cz);
    this.sheet.shades(this.id, h, Math.min(this.right - this.left, this.bottom - this.top)); this.shown = true; const w = Math.max(this.right - this.left, this.bottom - this.top) / 2; this.high = tall + h + (Math.abs(s) + Math.abs(f)) * w;
  }
  private keep() { if (!this.rest) { const [v, n] = [this.v, this.n]; this.rest = new Float32Array(this.count * 6); for (let i = 0; i < this.count; i++) { this.rest.set(v.subarray(i * 3, i * 3 + 3), i * 6); this.rest.set(n.subarray(i * 3, i * 3 + 3), i * 6 + 3); } } return this.rest; }
  private flat() { const r = this.keep(); for (let i = 0; i < this.count; i++) this.sheet.corner(this.from + i, r[i * 6]!, r[i * 6 + 1]!, r[i * 6 + 2]!, r[i * 6 + 3]!, r[i * 6 + 4]!, r[i * 6 + 5]!); this.bent = false; }
  private shape(f: (c: Float32Array, i: number) => void) { const r = this.keep(), c = new Float32Array(6); let hi = 0; for (let i = 0; i < this.count; i++) { const k = i * 6; for (let j = 0; j < 6; j++) c[j] = r[k + j]!; f(c, i); this.sheet.corner(this.from + i, c[0]!, c[1]!, c[2]!, c[3]!, c[4]!, c[5]!); if (c[2]! > hi) hi = c[2]!; } this.bent = true; return hi; }
  /** The piece is laid down from one side to the other. q 0..1 = how far the line where it touches the table has run, ang = the way it runs (degrees, 0 = to the right, 90 = down), r = the radius of the curl, most = how far the loose part may curl over */
  roll(q: number, { ang = 0, r = 45, x = 0, y = 0, h = 0, most = 200 }: { ang?: number; r?: number; x?: number; y?: number; h?: number; most?: number } = {}) {
    if (q >= 1) { this.set({ x, y, h }); return; } const dx = Math.cos(ang * D), dy = Math.sin(ang * D), s = this.keep(); let a = 1e9, b = -1e9; for (let i = 0; i < this.count; i++) { const u = s[i * 6]! * dx + s[i * 6 + 1]! * dy; a = Math.min(a, u); b = Math.max(b, u); } const line = a + (b - a) * q, low = this.cz;
    this.set({ x, y, h }, c => {
      const u = c[0]! * dx + c[1]! * dy, k = Math.max(0, u - line), th = Math.min(k / r, most * D), z0 = c[2]! - low, run = k - th * r, C = Math.cos(th), S = Math.sin(th);
      if (k > 0) { const al = r * S + run * C - z0 * S - k; c[0]! += al * dx; c[1]! += al * dy; c[2] = low + r * (1 - C) + run * S + z0 * C; const nu = c[3]! * dx + c[4]! * dy, nz = c[5]!, mu = nu * C - nz * S - nu; c[3]! += mu * dx; c[4]! += mu * dy; c[5] = nu * S + nz * C; }
    });
  }
  /** @internal */ place(from: number) { this.from = from; }
  /** @internal */ get corners() { return [this.v, this.n] as const; }
}
/** a small piece falls onto the table and lies still */
export function drop(q: Piece, t: number, at: number, dur = 0.26, h = 110, w: Way = {}, n = 3) { if (t < at) { q.hide(); return; } const k = 1 - out(p(t, at, dur), n); q.set({ x: (w.x ?? 0) * k, y: (w.y ?? 0) * k, h: h * k, rot: (w.rot ?? 0) * k, scl: near(h * k, 400) }); }
/** a piece is pushed in from the side, a little above the table, and comes down on it */
export function slide(q: Piece, t: number, at: number, dur = 0.5, w: Way = {}, n = 4) { if (t < at) { q.hide(); return; } const k = 1 - out(p(t, at, dur), n); q.set({ x: (w.x ?? 0) * k, y: (w.y ?? 0) * k, h: (w.h ?? 50) * (1 - smooth(p(t, at + dur * 0.35, dur * 0.5))), rot: (w.rot ?? 0) * k }); }
/** a fall: slow start, arrives at full speed */
export const fall = (q: number, n = 2) => cl(q) ** n;
/** up and down once while q runs from 0 to 1 */
export const bump = (t: number, at: number, dur: number) => { const q = (t - at) / dur; return q > 0 && q < 1 ? Math.sin(Math.PI * q) : 0; };

interface Mesh { v: number[]; n: number[]; g: number[]; uv: number[]; rim: number[]; t: number[] }

/** One screen: the table in one color and everything that lies on it. */
export class Sheet {
  readonly pieces_: Piece[] = []; light: Light; table = new Float32Array(0); vao: WebGLVertexArrayObject | null = null; printed: WebGLTexture | null = null;
  private mesh: { m: Mesh; id: number }[] = []; private looks: number[] = []; private data!: ArrayBuffer; private f!: Float32Array; private s!: Int16Array; private index!: Uint32Array; private vbo: WebGLBuffer | null = null; private ibo: WebGLBuffer | null = null; /** @internal of which life of the table its data are */ life = 0; private dirty: [number, number] | null = null; private canvas: HTMLCanvasElement | null = null; private sealed = false; private on: Table | null = null;
  constructor(readonly color: string, light: Partial<Light> = {}, ground: Partial<Paper> = {}) { this.light = { ...DAY, ...light }; this.cut([rect(-400, -400, 1200, 1700)], { color, z: 0, thick: 0, ...ground }); }
  /** the one canvas that pieces of this sheet are printed from */
  print(c: HTMLCanvasElement) { this.canvas = c; }
  /** Cuts a piece of paper in this shape. It lies at rest where the shape is on the page. */
  cut(shape: Shape, o: Paper): Piece {
    const { z = 3, thick = 1.4, warp = 0, lift, step = 9, edge, seed = 0 } = o, curved = !!lift || warp > 0 || o.step !== undefined, { parts: g, flat: whole } = cut(shape), m: Mesh = { v: [], n: [], g: [], uv: [], rim: [], t: [] };
    const high = (x: number, y: number) => Math.max(0, z + (warp ? (wave(x * 0.009 + seed * 3.1, y * 0.009, seed) + 0.35) * warp : 0) + (lift ? lift(x, y) : 0));
    const lean = (x: number, y: number): [number, number, number] => { if (!curved) return [0, 0, 1]; const e = 0.4, a = (high(x + e, y) - high(x - e, y)) / (2 * e), b = (high(x, y + e) - high(x, y - e)) / (2 * e), l = Math.hypot(a, b, 1); return [-a / l, -b / l, 1 / l]; };
    const pr = o.print, W = this.canvas?.width ?? 1, H = this.canvas?.height ?? 1, uv = (x: number, y: number) => (pr ? [(pr.from[0] + ((x - pr.at[0]) / pr.at[2]) * pr.from[2]) / W, (pr.from[1] + ((y - pr.at[1]) / pr.at[3]) * pr.from[3]) / H] : [0, 0]);
    const put = (x: number, y: number, h: number, n: [number, number, number], rim: number) => { m.v.push(x, y, h); m.n.push(...n); m.g.push(x, y); m.uv.push(...uv(x, y)); m.rim.push(rim); return m.v.length / 3 - 1; };
    const b = edge?.w ?? 0, slope = edge ? Math.min(2.5, (edge.drop ?? edge.w) / edge.w) : 0, low = edge ? edge.drop ?? edge.w : 0, inner = b ? g.map(rs => rs.map(r => inset(r, b))) : g; const top = curved ? fine(inner, whole, step) : b ? { p: inner.flat(2), t: whole.t } : whole;
    for (let i = 0; i < top.p.length; i += 2) { const x = top.p[i]!, y = top.p[i + 1]!; put(x, y, high(x, y) + thick, lean(x, y), 0); } m.t = top.t.slice();
    if (thick > 0) g.forEach((rs, a) => rs.forEach((r, c) => {
      const q = inner[a]![c]!, n = r.length;
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n, x0 = r[i]!, y0 = r[i + 1]!, x1 = r[j]!, y1 = r[j + 1]!, l = Math.hypot(x1 - x0, y1 - y0) || 1, ox = (y1 - y0) / l, oy = -(x1 - x0) / l, side: [number, number, number] = [ox, oy, 0], cuts = curved && l > step ? 2 ** Math.ceil(Math.log2(l / step)) : 1;
        for (let k = 0; k < cuts; k++) {
          const u = k / cuts, w = (k + 1) / cuts, ax = x0 + (x1 - x0) * u, ay = y0 + (y1 - y0) * u, bx = x0 + (x1 - x0) * w, by = y0 + (y1 - y0) * w, ha = high(ax, ay), hb = high(bx, by), A = put(ax, ay, ha, side, 1), B = put(bx, by, hb, side, 1), C = put(bx, by, hb + thick - low, side, 1), E = put(ax, ay, ha + thick - low, side, 1); m.t.push(A, B, C, A, C, E);
          if (b) { const cx = q[i]! + (q[j]! - q[i]!) * u, cy = q[i + 1]! + (q[j + 1]! - q[i + 1]!) * u, dx = q[i]! + (q[j]! - q[i]!) * w, dy = q[i + 1]! + (q[j + 1]! - q[i + 1]!) * w, L = Math.hypot(slope, 1), s: [number, number, number] = [(ox * slope) / L, (oy * slope) / L, 1 / L], F = put(ax, ay, ha + thick - low, s, 1), G = put(bx, by, hb + thick - low, s, 1), I = put(dx, dy, high(dx, dy) + thick, s, 1), J = put(cx, cy, high(cx, cy) + thick, s, 1); m.t.push(F, G, I, F, I, J); }
        }
      }
    }));
    return this.add(m, o, bounds(shape), z);
  }
  /** every letter as a piece of its own. seed: letters that wave do not wave alike */
  letters(ls: { shape: Shape }[], o: Paper): Piece[] { return ls.map((l, i) => this.cut(l.shape, { ...o, seed: (o.seed ?? 0) + i })); }
  /** a body of paper from its corners (x, y, z), their directions and its triangles; uv = its places in the printed canvas (0 to 1), rim = 1 at a cut edge */
  body(v: number[], n: number[], t: number[], o: Paper, uv?: number[], rim?: number[]): Piece {
    const c = v.length / 3, g = new Array<number>(c * 2), box: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9]; let z = 1e9; for (let i = 0; i < c; i++) { const x = (g[i * 2] = v[i * 3]!), y = (g[i * 2 + 1] = v[i * 3 + 1]!); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); z = Math.min(z, v[i * 3 + 2]!); }
    return this.add({ v, n, g, uv: uv ?? new Array<number>(c * 2).fill(0), rim: rim ?? new Array<number>(c).fill(0), t }, o, box, z, !!uv);
  }
  private add(m: Mesh, o: Paper, box: [number, number, number, number], z: number, uv = false): Piece {
    if (this.sealed) throw new Error('the sheet is finished'); const id = this.pieces_.length, c = linear(o.color), e = o.edge?.color ? linear(o.edge.color) : linear(lighter(o.color, o.edge ? 0.3 : 0.35)), ink = o.print?.ink ?? o.ink, i = ink ? linear(ink) : [0, 0, 0];
    this.looks.push(...c, o.var ?? 0.05, ...e, (o.grain ?? 0.1) * GRAIN, ...i, o.print || uv ? (ink ? 1 : 2) : 0, o.fiber ?? 0, o.dark ?? 1, 0, 0); const q = new Piece(this, id, new Float32Array(m.v), new Float32Array(m.n), z, box); this.pieces_.push(q); this.mesh.push({ m, id }); return q;
  }
  /** @internal the twelve numbers of a piece's place */
  matrix(id: number, ...m: number[]) { this.table.set(m, id * 32); }
  /** @internal what hangs in the air takes less of the sky than what lies there, and a small piece loses it sooner than a large sheet */
  shades(id: number, h: number, small: number) { this.table[id * 32 + 25] = this.looks[id * 16 + 13]! / (1 + Math.max(0, h) / (8 + 0.2 * small)); }
  /** @internal */
  corner(i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number) { const a = i * (STRIDE / 4), b = i * (STRIDE / 2) + 6; this.f[a] = x; this.f[a + 1] = y; this.f[a + 2] = z; this.s[b] = nx * 32767; this.s[b + 1] = ny * 32767; this.s[b + 2] = nz * 32767; if (!this.dirty) this.dirty = [i, i + 1]; else { if (i < this.dirty[0]) this.dirty[0] = i; if (i >= this.dirty[1]) this.dirty[1] = i + 1; } }
  /** all pieces are cut: everything goes into one block for the graphics chip */
  seal() {
    if (this.sealed) return; this.sealed = true; let c = 0, t = 0; for (const { m } of this.mesh) { c += m.v.length / 3; t += m.t.length; }
    this.data = new ArrayBuffer(c * STRIDE); this.f = new Float32Array(this.data); this.s = new Int16Array(this.data); const u = new Uint16Array(this.data), I = new Uint32Array(this.data); this.index = new Uint32Array(t); c = 0;
    // the highest piece is drawn first: then the light is worked out only for what is seen
    const first = this.mesh.map((_, i) => i).sort((a, b) => (a && b ? this.pieces_[b]!.cz - this.pieces_[a]!.cz || b - a : b - a)), at = new Array<number>(first.length); t = 0; for (const i of first) { at[i] = t; t += this.mesh[i]!.m.t.length; }
    for (const { m, id } of this.mesh) {
      const n = m.v.length / 3; this.pieces_[id]!.place(c);
      for (let i = 0; i < n; i++) { const a = (c + i) * (STRIDE / 4), b = (c + i) * (STRIDE / 2); this.f[a] = m.v[i * 3]!; this.f[a + 1] = m.v[i * 3 + 1]!; this.f[a + 2] = m.v[i * 3 + 2]!; this.s[b + 6] = m.n[i * 3]! * 32767; this.s[b + 7] = m.n[i * 3 + 1]! * 32767; this.s[b + 8] = m.n[i * 3 + 2]! * 32767; this.s[b + 9] = m.rim[i]! * 32767; this.f[a + 5] = m.g[i * 2]!; this.f[a + 6] = m.g[i * 2 + 1]!; u[b + 14] = cl(m.uv[i * 2]!) * 65535; u[b + 15] = cl(m.uv[i * 2 + 1]!) * 65535; I[a + 8] = id; }
      for (let i = 0; i < m.t.length; i++) this.index[at[id]! + i] = m.t[i]! + c; if (!id) this.ground = m.t.length; c += n;
    }
    this.mesh = []; this.table = new Float32Array(Math.ceil(this.pieces_.length / 128) * 4096); this.pieces_.forEach((q, i) => { this.table.set(this.looks.slice(i * 16, i * 16 + 16), i * 32 + 12); q.set(); });
  }
  private ground = 0;
  /** @internal */
  upload(on: Table) {
    const gl = on.gl; this.seal(); if (this.life !== on.life) {
      this.life = on.life; this.on = on; this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); this.ibo = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.index, gl.STATIC_DRAW);
      [0, 1, 2, 3, 4].forEach(i => gl.enableVertexAttribArray(i)); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0); gl.vertexAttribPointer(1, 4, gl.SHORT, true, STRIDE, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STRIDE, 20); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_SHORT, true, STRIDE, 28); gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_INT, STRIDE, 32); gl.bindVertexArray(null); this.printed = this.canvas ? on.picture(this.canvas) : null;
    } else if (this.dirty) { const [a, b] = this.dirty; gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, a * STRIDE, new Uint8Array(this.data, a * STRIDE, (b - a) * STRIDE)); }
    this.dirty = null;
  }
  /** @internal without the ground */ pieces(gl: WebGL2RenderingContext) { if (this.index.length > this.ground) gl.drawElements(gl.TRIANGLES, this.index.length - this.ground, gl.UNSIGNED_INT, 0); }
  /** @internal */ all(gl: WebGL2RenderingContext) { gl.drawElements(gl.TRIANGLES, this.index.length, gl.UNSIGNED_INT, 0); }
  /** @internal how high the highest piece is */ top() { let h = 0; for (const q of this.pieces_) if (q.shown && q.high > h) h = q.high; return h; }
  free() { const gl = this.on?.gl; if (!gl || this.life !== this.on!.life) return; gl.deleteVertexArray(this.vao); gl.deleteBuffer(this.vbo); gl.deleteBuffer(this.ibo); if (this.printed) gl.deleteTexture(this.printed); this.life = 0; }
}
/** the grain of the kit (0.10) as a lean of the surface: measured on the designs */
const GRAIN = 1;
export const lighter = (c: string, k: number) => mix(c, '#FFFFFF', k);
export const mix = (a: string, b: string, k: number) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); return '#' + [16, 8, 0].map(s => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * k).toString(16).padStart(2, '0')).join(''); };
/** the color in which a flat sheet of this paper is seen under this light: as the designs were developed */
export function seen(color: string, light: Partial<Light> = {}): string {
  const l = { ...DAY, ...light }, c = linear(color), a = linear(l.color), b = linear(l.sky), k = (l.sun / Math.PI) * Math.sin(l.el * D); let v = c.map((x, i) => x * (a[i]! * k + b[i]! * l.strength)); const x = Math.min(...v), o = x < 0.08 ? x - 6.25 * x * x : 0.04; v = v.map(q => q - o); const h = Math.max(...v);
  if (h > 0.76) { const q = 1 - 0.0576 / (h + 0.24 - 0.76), g = 1 / (0.15 * (h - q) + 1); v = v.map(w => q + ((w * q) / h - q) * g); }
  return '#' + v.map(q => Math.round(255 * (q <= 0.0031308 ? 12.92 * q : 1.055 * q ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('').toUpperCase();
}
