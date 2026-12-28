import { cl, out, p, smooth } from '../fit';
import { about, broken, long, said, sentence, setRow, stack, type Said } from './flip';
import { Scene } from './scene';
import { bump, drop, Sheet, type Light, type Piece } from './sheet';
import type { Letter } from './type';

const FRONT = '#FAF4E7', BACK = '#E4D5B7', RIM = '#FFFDF6', INK = '#1D1A17', Q2 = Math.SQRT2, THICK = 1.1, LOW = 1.2, EYE = 1300;
/** The place of the ribbon on the page: the air at its sides, its upper and lower edge, the line of the sentence above it */
const SIDE = 15.8, TOP = 122, FOOT = 653, LINE = 94, HIGH = FOOT - TOP;
/** how far one row is below the other, and how large the words are, in widths of the ribbon */
const PITCH = 1.352, SIZE = 0.8255;
/** the hollow in the middle of the roll; it begins to run, and what it needs for the way up and to lie still */
const CORE = 5, START = 0.5, RISE = 0.55, REST = 0.45;
/** how fast it runs, only the proportions count: first over the rows, then up the side */
const run = (keys: readonly (readonly [number, number])[]) => { const n = 400, r = new Float64Array(n + 1), v = (t: number) => { const i = Math.max(1, keys.findIndex(k => k[0] >= t)), [a, x] = keys[i - 1]!, [b, y] = keys[i]!; return x + ((y - x) * (t - a)) / (b - a); }; for (let i = 1; i <= n; i++) r[i] = r[i - 1]! + v((i - 0.5) / n); return (t: number) => { const q = cl(t) * n, i = Math.min(n - 1, Math.floor(q)); return (r[i]! + (r[i + 1]! - r[i]!) * (q - i)) / r[n]!; }; };
const ROWS = run([[0, 0.6], [0.265, 0.85], [0.647, 1.25], [0.871, 1.35], [0.953, 0.6], [1, 0.1]]), UP = run([[0, 0.18], [0.327, 0.06], [0.582, 2.2], [1, 2.8]]);

/** What the ribbon is like: how many rows, how wide, how far apart; and from that every fold and corner. It is thought from left to right; for a text from right to left it is seen in a mirror. */
interface Plan { n: number; w: number; p: number; y0: number; r: number; dl: number; x0: number; xa: number; xr: number; xl: number; cx: number; hw: number; tip: number; /** how much room the words have */ room: number }
function plan(n: number, w: number, p: number, y0: number): Plan {
  const r = w * 0.05185, dl = (Math.PI * r) / Q2, hw = w * 0.8333, cx = SIDE + hw, xr = 402 - SIDE - w - dl, xl = cx + w * (n === 2 ? 0.5 : 1.681) + dl;
  return { n, w, p, y0, r, dl, x0: cx - w / 2, xa: cx - w / 2 + dl, xr, xl, cx, hw, tip: y0 + w * 1.166, room: xr - xl - w * 0.249 };
}

/** a flat piece folded by the angle a over the length L toward its upper side: c = how far it is behind the fold, h = how far above the paper; stiff = the roll, which does not bend. Gives both back in B. */
const B = [0, 0]; function bend(c: number, h: number, a: number, L: number, stiff: boolean) {
  if (a < 1e-4 || !(c > 0 || stiff)) { B[0] = c; B[1] = h; return; } const r = L / a, w = stiff ? a : Math.min(a, c / r), x = stiff ? c - L : Math.max(0, c - L), C = Math.cos(w), S = Math.sin(w); B[0] = (r - h) * S + x * C; B[1] = r - (r - h) * C + x * S;
}

/** The ribbon is never stretched. Every point of it has a place on the flat ribbon (s along it, q across it, h above it) and is only rolled up and folded over. */
class Way {
  /** on row k the way along the ribbon is c[k] + x, or c[k] - x when it runs to the left */ readonly c: number[]; /** on the way up it is up - y */ readonly up: number; readonly end: number; private L: number;
  S = 0; back = 0; k = 0; f1 = 1; f2 = 1; ro = 0; o = [0, 0, 0]; private loose = 1; private lam = 0; private gap: number; private F: Float64Array; private H: Float64Array; private T: Float64Array;
  constructor(readonly g: Plan) {
    const { n, w, p, dl, xr, xl, xa, x0, y0 } = g; this.c = [-x0]; for (let k = 0; k < n - 1; k++) this.c.push(this.c[k]! + (k % 2 ? -2 * xl : 2 * xr) + p + w + 2 * dl);
    this.up = this.c[n - 1]! - xa + dl + y0 + (n - 1) * p; this.end = this.up - g.tip; this.L = Math.PI * g.r; const m = Math.ceil(this.end) + 3; this.F = new Float64Array(m); this.H = new Float64Array(m); this.T = new Float64Array(m);
    // a short ribbon is wound a little looser, so that its roll is not a thin one
    this.gap = cl((Math.PI * ((w * 0.7) ** 2 - CORE ** 2)) / this.end, 1.5, 3);
  }
  /** how thick the roll is when it comes */ get ro0() { return Math.sqrt(CORE ** 2 + (this.end * this.gap) / Math.PI); }
  edge(k: number) { return k % 2 === 0 ? this.g.xr : k < this.g.n - 1 ? -this.g.xl : -this.g.xa; }
  /** where the first fold of row k is done, seen from its edge */ private get done() { const { w, p, dl, xr, xl } = this.g; return p + w + 1.08 * dl * 2 + Math.min(90, (xr - xl) * 0.5); }
  row(S: number) { for (let k = 0; k < this.g.n - 1; k++) if (S < this.c[k]! + this.edge(k) + this.done) return k; return this.g.n - 1; }
  /** how high row k lies: it starts on top of the fold, two layers up, and comes down to the table on its way */
  high(k: number, x: number) { const { x0, xr, xl, r } = this.g; if (!k) return LOW + 5 * soft((x0 + 27.3 - x) / 60); return LOW + 4 * r * (1 - soft(((k % 2 ? xr - x : x - (k === this.g.n - 1 ? 0 : xl)) - 4) / Math.min(150, xr - xl - 12))); }
  rising(y: number) { const { y0, n, p, w, tip, r, hw } = this.g, A = y0 + (n - 1) * p, a = (A + w - y) / (A + w - tip), q = soft((A - y) / Math.min(110, (A - tip) * 0.4)); return LOW + 2 * r * (1 - q) + 1.2 * Math.sin(a * Math.PI * 3) ** 2 * q + Math.min(10, (A - tip) * 0.03) * soft((tip + hw + 70 - y) / (hw + 70)); }
  /** all rows lie, as far as this one is concerned */
  still(k: number) { this.S = 1e9; this.back = 0; this.k = k; this.f1 = this.f2 = 1; this.lam = 0; }
  /** the shape of the roll at this moment: S = how far it has unrolled, back = how far it still has to run to the beginning; loose = 0: the tip is not wound up, it only leans */
  frame(S: number, back = 0, loose = 1, tilt = 0) {
    const { g, F, H, T, gap } = this, rest = Math.max(0.5, this.end - S), ro = (this.ro = Math.sqrt(CORE ** 2 + (rest * gap) / Math.PI)), k = (this.k = this.row(S)), last = k === g.n - 1, m = Math.ceil(rest) + 1; this.S = S; this.back = back; this.loose = loose; this.lam = 0;
    for (let i = 0; i <= m; i++) { T[i] = ((2 * Math.PI) / gap) * (ro - Math.sqrt(Math.max(1, ro * ro - (i * gap) / Math.PI))) * loose + (tilt * i) / rest; if (i) { const a = (T[i]! + T[i - 1]!) / 2; F[i] = F[i - 1]! + Math.cos(a); H[i] = H[i - 1]! + Math.sin(a); } else F[0] = H[0] = 0; }
    if (back) { const a = back / ro, C = Math.cos(a), N = Math.sin(a); for (let i = 0; i <= m; i++) { const f = F[i]!, h = H[i]! - ro; F[i] = f * C - h * N - back; H[i] = f * N + h * C + ro; T[i]! += a; } }
    const x = S - this.c[k]! - this.edge(k), { w, p } = g, to = this.done, from = w * 1.26, two = Math.min(90, (g.xr - g.xl) * 0.5); this.f1 = last ? smooth((x - w * 0.236) / (w * 2.07)) : smooth((x - from) / Math.max(w, (p + w) * 1.415 - from)); this.f2 = last ? this.f1 : smooth((x - to + two) / two);
    // the roll never sinks into the table: the ribbon is lifted over it
    if (this.f1 > 0 && loose) { let low = 1e9; for (let i = 0, n = 150; i <= n; i++) for (const q of [0, w]) { this.place(S + ((this.end - S) * i) / n, q, 0); low = Math.min(low, this.o[2]!); } this.lam = Math.max(0, LOW - low); }
  }
  /** where a point of the ribbon is now, q across the row k: its place on the page is in `o` */
  place(s: number, q: number, h: number) {
    const { g, k, c, L, o } = this, e = this.edge(k), last = k === g.n - 1, on = s > this.S || this.back > 0, sg = k % 2 ? -1 : 1; let X = s - c[k]!, x = X, H = h;
    if (on) { const u = Math.max(0, s - this.S), i = Math.min(this.F.length - 2, Math.floor(u)), f = u - i, mix = (v: Float64Array) => v[i]! + (v[i + 1]! - v[i]!) * f, th = mix(this.T), at = this.S - c[k]!; x = at + (1 - this.loose) * u; X = at + mix(this.F) - h * Math.sin(th); H = mix(this.H) + h * Math.cos(th); }
    let z = this.high(k, sg * Math.min(x, e)), lies = !on; const base = this.high(k, sg * e); let dz = 0;
    if (!last) {
      const K = e + g.p + g.w; bend((X + q - K) / Q2, -H, Math.PI * this.f2, L, on); let a = B[0]! * Q2 + K, b = X - q; X = (a + b) / 2; q = (a - b) / 2; H = -B[1]!;
      const c1 = (X - q - e) / Q2; if (c1 > 0) lies = false; bend(c1, H, Math.PI * this.f1, L, on); a = X + q; b = B[0]! * Q2 + e; X = (a + b) / 2; q = (a - b) / 2; H = B[1]!; if (!lies) dz = this.high(k + 1, -sg * (x + c[k]! - c[k + 1]!)) - base - 4 * g.r;
    } else {
      const c0 = (X + q - e) / Q2; if (c0 > 0) lies = false; bend(c0, H, Math.PI * this.f1, L, on); const a = B[0]! * Q2 + e, b = X - q; X = (a + b) / 2; q = (a - b) / 2; H = B[1]!; if (!lies) dz = this.rising(this.up - (x + c[k]!)) - base - 2 * g.r;
      if (this.lam) H += this.lam * (on ? 1 : smooth((c0 - 4) / 50) * smooth(1 - (this.S - s) / 90));
    }
    if (!lies) z += dz * this.f1 * this.f2; const Y = g.y0 + k * g.p + q; X *= sg; z += H; const d = Math.max(0, z - 17), n = d / (EYE - d); o[0] = X + (X - 201) * n; o[1] = Y + (Y - 375) * n; o[2] = z;
  }
}
const soft = (t: number) => { t = cl(t); return t * t * t * (t * (6 * t - 15) + 10); };

/** A part of the ribbon as a net of J x L points, cut across into pieces: only those the roll has not passed yet are bent anew for each picture. */
class Net {
  readonly L: number; private P: Float64Array; private N: Float64Array; private R!: Float64Array; private D!: Float64Array; private cuts: { a: number; b: number; front: Piece; back: Piece; map: Int32Array }[] = [];
  /** S, Q = the place of every point on the ribbon, column by column; lift = the wings of the arrow, which lie folded over at first; rims = which edges are cut edges */
  constructor(private way: Way, readonly J: number, private S: number[], private Q: number[], private rims: { low: boolean; high: boolean; first: boolean; to: number }, private flip: boolean, private wing = false) { this.L = S.length / J; this.P = new Float64Array(S.length * 3); this.N = new Float64Array(S.length * 3); }
  /** the middle layer of the columns from i on, and its direction */
  private shape(from: number, to: number, wing: number) {
    const { way, J, S, Q, P } = this, w = way.g.w, C = Math.cos(wing), N = Math.sin(wing), odd = this.wing ? (way.g.n - 1 - way.k) % 2 !== 0 : way.k % 2 !== 0;
    for (let i = from; i < to; i++) for (let j = 0; j < J; j++) { const a = i * J + j; let q = Q[a]!, h = 0; if (wing) { const x = Math.max(-q, q - w); if (x > 0) { q = q < 0 ? -x * C : w + x * C; h = -x * N - 1.3 * (1 - C); } } way.place(S[a]!, odd ? w - q : q, h); P[a * 3] = this.flip ? 402 - way.o[0]! : way.o[0]!; P[a * 3 + 1] = way.o[1]!; P[a * 3 + 2] = way.o[2]!; }
  }
  private lean(from: number, to: number) {
    const { J, L, P, N } = this, m = this.flip !== this.wing ? -1 : 1; for (let i = from; i < to; i++) for (let j = 0; j < J; j++) { const k = (i * J + j) * 3, a = (Math.min(L - 1, i + 1) * J + j) * 3, b = (Math.max(0, i - 1) * J + j) * 3, c = (i * J + Math.min(J - 1, j + 1)) * 3, d = (i * J + Math.max(0, j - 1)) * 3, ax = P[a]! - P[b]!, ay = P[a + 1]! - P[b + 1]!, az = P[a + 2]! - P[b + 2]!, bx = P[c]! - P[d]!, by = P[c + 1]! - P[d + 1]!, bz = P[c + 2]! - P[d + 2]!, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = (Math.sqrt(x * x + y * y + z * z) || 1) * m; N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l; }
  }
  *make(s: Sheet, size: number): Generator<void> {
    const { way, J, L, S, P, N } = this; for (let i = 0; i < L; i++) { way.still(way.row(S[i * J]! - way.g.w * 0.5)); this.shape(i, i + 1, 0); if (i % 60 === 59) yield; } this.lean(0, L); this.R = P.slice(); this.D = N.slice(); yield;
    for (let a = 0; a < L - 1; a += size) {
      const b = Math.min(L - 1, a + size < L - 1 - size / 2 ? a + size : L - 1); let v: number[] = [], n: number[] = []; const rim: number[] = [], t: number[] = [], map: number[] = [], m = b - a + 1, c = new Float32Array(6), put = (k: number) => { map.push(k); this.corner(k, c); v.push(c[0]!, c[1]!, c[2]!); n.push(c[3]!, c[4]!, c[5]!); };
      for (let i = a; i <= b; i++) for (let j = 0; j < J; j++) { put((i * J + j) * 8); rim.push(0); } const net = (o: number[]) => { for (let i = 0; i < m - 1; i++) for (let j = 0; j < J - 1; j++) { const k = i * J + j; o.push(k, k + 1, k + J + 1, k, k + J + 1, k + J); } }; net(t);
      // 1 = its other side, 2.. = a cut edge that looks along q or along the ribbon
      const edge = (ids: number[], kind: number) => { const from = v.length / 3; for (const k of ids) for (const side of [0, 1]) { put(k * 8 + kind + side); rim.push(1); } for (let i = 0; i < ids.length - 1; i++) { const q = from + i * 2; t.push(q, q + 2, q + 3, q, q + 3, q + 1); } }, line = (j: number) => Array.from({ length: Math.min(b, this.rims.to) - a + 1 }, (_, i) => (a + i) * J + j);
      if (a < this.rims.to) { if (this.rims.low) edge(line(0), 2); if (this.rims.high) edge(line(J - 1), 4); } if (!a && this.rims.first) edge(Array.from({ length: J }, (_, j) => j), 6);
      const front = s.body(v, n, t, { color: FRONT, edge: { w: 0, color: RIM } }, undefined, rim), cut = { a, b, front, map: Int32Array.from(map) }; v = []; n = []; const u: number[] = []; for (let i = a; i <= b; i++) for (let j = 0; j < J; j++) put((i * J + j) * 8 + 1); net(u); this.cuts.push({ ...cut, back: s.body(v, n, u, { color: BACK }) }); if (b === L - 1) break; if (this.cuts.length % 2) yield;
    }
  }
  /** a corner of a body: k = point * 8 + which side of the paper or which edge */
  private corner(k: number, c: Float32Array) {
    const { P, N, J } = this, kind = k & 7, a = (k >> 3) * 3, side = kind & 1 ? -1 : 1; for (let d = 0; d < 3; d++) c[d] = P[a + d]! + (N[a + d]! * side * THICK) / 2; if (kind < 2) { for (let d = 0; d < 3; d++) c[d + 3] = N[a + d]! * side; return; }
    // away from the paper, at a right angle to the edge
    const b = a + (kind < 4 ? 3 : kind < 6 ? -3 : J * 3), along = kind < 6 ? J * 3 : 3, e = a + along < P.length ? a + along : a, d = kind < 6 ? (a >= along ? a - along : a) : a % (J * 3) ? a - 3 : a, x = P[e]! - P[d]!, y = P[e + 1]! - P[d + 1]!, z = P[e + 2]! - P[d + 2]!, nx = N[a]!, ny = N[a + 1]!, nz = N[a + 2]!; let u = y * nz - z * ny, v = z * nx - x * nz, w = x * ny - y * nx; const l = (Math.sqrt(u * u + v * v + w * w) || 1) * (u * (P[a]! - P[b]!) + v * (P[a + 1]! - P[b + 1]!) + w * (P[a + 2]! - P[b + 2]!) < 0 ? -1 : 1); u /= l; v /= l; w /= l; c[3] = u; c[4] = v; c[5] = w;
  }
  hide() { for (const c of this.cuts) { c.front.hide(); c.back.hide(); } }
  lie() { for (const c of this.cuts) { c.front.set(); c.back.set(); } }
  /** everything on the ribbon behind `s` is bent or rolled up at this moment, what is before it lies */
  at(s: number, wing = 0) {
    const { J, L, S, P, N, R, D } = this; let from = 0; while (from < L && S[from * J]! <= s && S[from * J + J - 1]! <= s) from++; from = Math.max(0, from - 1); const k = from * J * 3; for (let i = 0; i < k; i++) { P[i] = R[i]!; N[i] = D[i]!; } this.shape(from, L, wing); this.lean(Math.max(0, from - 1), L);
    for (const { a, b, front, back, map } of this.cuts) { if (b < from - 1) { front.set(); back.set(); continue; } front.set({}, (c, i) => this.corner(map[i]!, c)); back.set({}, (c, i) => this.corner((a * J + i) * 8 + 1, c)); }
  }
}

/** A roll of paper runs in and unrolls: along the row, over the edge, folded twice, back again, faster and faster, and the words lie on the ribbon that it leaves. At the last corner it hesitates, rolls back a little, folds over, shoots up the side, and what was wound up in its heart springs open: an arrow, back to the beginning. */
export class Undo extends Scene {
  static color = '#17784A'; static light: Partial<Light> = { az: 130, el: 35, sun: 3.9, color: '#FFF0D8', sky: '#D6E8FF', strength: 0.6 }; dur = 3.2;
  private lead: Piece[] = []; private words: { q: Piece; k: number; lo: number; hi: number }[] = []; private way!: Way; private nets: Net[] = []; private wait = 2.2; private flip = false;
  protected *cut() {
    const b = this.beat, s = new Sheet(Undo.color, Undo.light), first = yield* said(b.a!, { weight: 1, track: -0.012 });
    const say = sentence(first, 362, 32.4), more = (say.rows.length - 1) * say.size; yield;
    // How many rows: always an even number, so that the last one runs to the left and the arrow leads up beside them. As many as let the words be large and the ribbon fill its place.
    // A word that is too long for a row is cut in two, and if the parts do not come out even, in shorter ones.
    const read = (most: number) => said(b.b!, { weight: 0, track: -0.016 }, b.q ? this.story.marks ?? '“”' : '', most), room = HIGH - more * 0.6; let q = yield* read(7.5), hang = 0, best = { v: -1e9, n: 2, w: 60, p: 100, size: 30, rows: [q.parts] };
    for (const most of [6.2, 5.2, 0]) { hang = q.rtl || !b.q ? 0 : open(q); best.v = -1e9; for (let n = 2; n <= 12; n += 2) {
      const rows = q.parts.length > 1 ? broken(q, n) : n === 2 ? [q.parts, []] : null; if (!rows) continue; const em = Math.max(...rows.map((r, i) => about(q, r) - (i ? 0 : hang))), most = Math.min(0.98, 0.93 / (q.up + q.down)); let fit = Math.min(SIZE, most), w = 0; const slope = n === 2 ? 2.813 : 3.994, tall = Math.min(100, room / (1 + PITCH * (n - 1))), set = (f: number) => { w = Math.min(tall, 370.4 / (slope + f * em)); fit = Math.min(fit, (370.4 / w - slope) / em); }; set(Math.min(fit, SIZE * 0.93)); if (fit * w < 34) { fit = Math.min(most, 34 / w); set(fit); }
      const p = Math.min((room - w) / (n - 1), n === 2 ? Math.max(260, w * 3.9) : w * (n === 4 ? 2.9 : 2.3)), size = fit * w, fill = (p * (n - 1) + w) / room, v = Math.log(size) + 0.45 * Math.log(fill) - 0.12 * Math.abs(Math.log(p / w / PITCH)) - 0.05 * rows.filter(r => about(q, r) < 1.4).length; if (v > best.v) best = { v, n, w, p, size, rows };
    } yield; if (best.size > 30.6 || !most) break; q = yield* read(most); }
    const flip = (this.flip = q.rtl), { n, w, p, rows } = best, free = room - p * (n - 1) - w, y0 = TOP + more * 0.6 + free * 0.42, g = plan(n, w, p, y0), way = (this.way = new Way(g)), wide = (z: number) => Math.max(...rows.map((r, i) => long(q, r, z) - (i ? 0 : hang * z))), size = Math.min(Math.max(best.size, w * Math.min(SIZE, 0.93 / (q.up + q.down))), (g.room * best.size) / wide(best.size));
    // the ribbon, its points along the folds: the way of every cross line at each of its J points
    const J = 9, S: number[] = [], Q: number[] = [], H = w / 2, line = (f: (q: number) => number) => Array.from({ length: J }, (_, j) => f((w * j) / (J - 1))), between = (a: number[], b: number[], m: number, first = false) => { for (let i = first ? 0 : 1; i <= m; i++) for (let j = 0; j < J; j++) { S.push(a[j]! + ((b[j]! - a[j]!) * i) / m); Q.push((w * j) / (J - 1)); } };
    // beside a fold the lines across the ribbon are askew, as the fold is; everywhere else they stand upright, so that the roll is round
    const span = (a: number[], b: number[], step: number, first = false) => { const hi = Math.max(...a) + (first ? 0 : w * 0.25), lo = Math.min(...b) - (b[0] === b[J - 1] ? 0 : w * 0.25), m = Math.ceil(w / 3.4); if (lo - hi < step) { between(a, b, Math.max(12, Math.ceil(Math.max(...b.map((v, j) => v - a[j]!)) / 4.4)), first); return; } const u = line(() => hi), v = line(() => lo); if (!first) between(a, u, m); between(u, v, Math.ceil((lo - hi) / step), first); if (b[0] !== b[J - 1]) between(v, b, m); };
    let from = line(() => 0); for (let k = 0; k < n; k++) { const e = way.c[k]! + way.edge(k), own = (v: number) => (k % 2 ? w - v : v), last = k === n - 1, a = line(v => e + (last ? -own(v) : own(v))); span(from, a, k < n - 2 ? 3.6 : 3, !k); const f = a.map(v => v + 2 * g.dl); between(a, f, 8); from = f; if (last) break; const c = line(v => e + g.p + w - own(v)), d = c.map(v => v + 2 * g.dl); span(f, c, k < n - 3 ? 3.6 : 2.8); between(c, d, 8); from = d; }
    const base = way.end - g.hw, head = line(() => base); span(from, head, 2.2); const to = S.length / J - 1; for (let i = 1; i <= 20; i++) { const u = (i / 20) * 0.999, m = Math.min(g.hw * (1 - u), H) / H; for (let j = 0; j < J; j++) { S.push(base + u * g.hw); Q.push(H + (-H + (w * j) / (J - 1)) * m); } }
    const nets = [new Net(way, J, S, Q, { low: true, high: true, first: true, to }, flip)]; for (const side of [-1, 1]) { const S2: number[] = [], Q2: number[] = []; for (let i = 0; i <= 8; i++) { const u = (i / 8) * (1 - H / g.hw), W = g.hw * (1 - u); for (let j = 0; j < 6; j++) { S2.push(base + u * g.hw); Q2.push(H + side * (H + ((W - H) * (side < 0 ? 5 - j : j)) / 5)); } } nets.push(new Net(way, 6, S2, Q2, { low: side < 0, high: side > 0, first: true, to: 8 }, flip, true)); }
    yield; for (const v of nets) { yield* v.make(s, 14); this.nets.push(v); yield; }
    // the words: all rows begin at one edge, and the longest of them stands in the middle of what is seen of the ribbon; one word alone stands in the middle of the first row. The folds at the left side of the page turn away from the light: that gray strip does not count
    const gray = w * 0.089, left = ((rows[1]!.length ? g.xl - g.dl + (flip ? 0 : gray) : g.x0 + hang * size) + g.xr + g.dl - (flip ? gray : 0) - wide(size)) / 2, latin = q.step < 0.8, by = latin ? 0.295 * size : ((q.up - q.down) / 2) * size;
    for (const [k, r] of rows.entries()) {
      const x = left - (k ? 0 : hang * size), ls: Letter[] = setRow(q, r, { size, x: flip ? 402 - x : x, by: flip ? 'right' : 'left', y: g.y0 + k * p + w / 2 + by, air: 0 }, k), c = way.c[k]!;
      for (const [i, l] of ls.entries()) { const [a, z] = flip ? [402 - l.box[2], 402 - l.box[0]] : [l.box[0], l.box[2]]; this.words.push({ k, lo: k % 2 ? c - z : c + a, hi: k % 2 ? c - a : c + z, q: s.cut(l.shape, { color: INK, z: THICK / 2 + 0.1, thick: 0.6, step: 5, seed: i, edge: { w: 0, color: '#3A332C' }, lift: v => way.high(k, flip ? 402 - v : v) }) }); if (i % 3 === 2) yield; } yield;
    }
    this.lead = s.letters(yield* stack(first, say.rows, say.size, 201, LINE - more * 0.4 + free * 0.42, 'middle', 0.6, 1), { color: '#FFFFFF', z: 1.2, thick: 1.4 });
    // a short ribbon is not run slower than a long one, only a little
    const turn = way.c[n - 1]! + way.edge(n - 1) + 3; this.wait = START + 1.7 * cl((turn / 2590) ** 0.6, 0.55, 1.15); this.dur = this.wait + RISE + REST; return s;
  }
  protected move(t: number) {
    this.lead.forEach((q, i) => drop(q, t, 0.02 + i * Math.min(0.012, 0.3 / this.lead.length), 0.28, 100, { rot: i % 2 ? 10 : -10 }));
    const { way, wait } = this, { g } = way, end = wait + RISE, turn = way.c[g.n - 1]! + way.edge(g.n - 1) + 3, speed = (turn * ROWS(0.01)) / (0.01 * (wait - START)), back = Math.max(0, (START - t) * speed);
    if (t >= end + 0.3) { this.nets.forEach(q => q.lie()); this.words.forEach(l => l.q.set()); return; }
    if (t < START && back > g.x0 + way.ro0 * 2.4 + 60) { this.nets.forEach(q => q.hide()); this.words.forEach(l => l.q.hide()); return; }
    if (t < end) way.frame(t < wait ? turn * ROWS((t - START) / (wait - START)) : turn + (way.end - turn) * UP((t - wait) / RISE) - 0.256 * g.w * smooth(bump(t, wait + 0.02, 0.22)), back);
    else { const f = p(t, end, 0.28); way.frame(way.end - Math.min(80, (way.end - turn) * 0.3), 0, 0, -Math.sin(Math.PI * f) * (1 - f)); }
    const s = Math.min(way.S, way.c[way.k]! + way.edge(way.k) - (way.k === g.n - 1 ? g.w : 0)), wing = Math.PI * (1 - out(p(t, end - 0.03, 0.2), 2)); this.nets.forEach((q, i) => q.at(back ? -1 : s, i ? wing : 0));
    for (const l of this.words) {
      if (back || l.lo > way.S + way.ro) l.q.hide(); else if (l.hi <= way.S) l.q.set(); else { const { k, q } = l, c = way.c[k]!, m = this.flip, y = g.y0 + k * g.p; q.set({}, v => { const x = m ? 402 - v[0]! : v[0]!; way.place(k % 2 ? c - x : c + x, v[1]! - y, v[2]! - way.high(k, x)); v[0] = m ? 402 - way.o[0]! : way.o[0]!; v[1] = way.o[1]!; v[2] = way.o[2]!; }); }
    }
  }
}
/** how wide the opening mark is, in sizes: it hangs out to the left, and the words stand under each other */
function open(q: Said) { const w = q.parts[0]!; const a = setRow(q, [w], { size: 100, air: 0 }); return a.length > 1 && /^\p{P}/u.test(w.t) ? a[1]!.box[0] / 100 : 0; }
