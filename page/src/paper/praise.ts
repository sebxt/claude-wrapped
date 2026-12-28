import { cl, io, out, p, smooth } from '../fit';
import { toll } from '../words';
import { linear } from './gl';
import { bits, even, leftward, rows, said, torn } from './hello';
import { Scene } from './scene';
import { area, bounds, cut, gap, moved, wave, type Ring, type Shape } from './shape';
import { drop, Sheet, type Piece } from './sheet';
import { row, type Letter, type Type } from './type';

/** the folded paper: how steep its sides are, the sides in the sun and the ones turned away, the worn line on every fold, and the same paper before the sun comes up */
const SLOPE = 0.68, BRIGHT = '#FFD658', DEEP = '#FF9A1E', STRIP = 32, DULL = '#C2984F', RIM = '#E9B94A', Z = 5.5, THICK = 1.55, FLAT = 0.02, SUN = { az: 144, el: 34 };
/** the page: from side to side, the least air between two letters and between two words (in parts of the size) and between two rows, the last line */
const X0 = 16.5, X1 = 385.5, GAP = 0.036, WORD = 0.22, AIR = 9, END = 699, MID = 201;
type P = [number, number]; const D = Math.PI / 180, over = (q: number, k: number) => { q = cl(q) - 1; return 1 + q * q * ((k + 1) * q + k); };

interface Gold { at: number; up: number; left: Piece; right: Piece; gold: Piece }
/** Words of praise, folded from gold paper: every row is as wide as the page. Letter by letter they open like small books, flat and dull, in the low light of the early sun. When the last one lies, the sun comes up and a wave runs through them in which all their facets spring up: now it is gold. */
export class Praise extends Scene {
  static color = '#1D2F86'; static light = { ...SUN, sun: 3.75, color: '#FFF0D8', sky: '#DDE2F2', strength: 0.58 }; dur = 3.8;
  private lead: Piece[] = []; private letters: Gold[] = []; private up = 2.75;
  protected *cut() {
    const b = this.beat, s = new Sheet(Praise.color, Praise.light), say: Omit<Type, 'size'> = { weight: 1, by: 'middle', x: MID, air: 0.6 }, a = rows(b.a!, 366, 3, { ...say, size: 31 }), n = a.rows.length, y0 = 66 + (3 - n) * 8, step = 32.2 * (a.size / 31);
    for (const [i, t] of a.rows.entries()) for (const q of row(t, { ...say, size: a.size, y: y0 + i * step })) { this.lead.push(s.cut(q.shape, { color: '#F7F0E3', z: 1.2, thick: 1.4 })); yield; }
    // the worn line on a fold is printed on it: a strip with this color, from nothing to all of it
    const c = document.createElement('canvas'); c.width = STRIP; c.height = 4; const g = c.getContext('2d')!; for (let i = 0; i < STRIP; i++) { g.fillStyle = `rgba(255,240,190,${i / (STRIP - 1)})`; g.fillRect(i, 0, 1, 4); } s.print(c); yield;
    const [l, words, r] = said(b.b!, this.story.marks), R = yield* page(words, l, r, y0 + (n - 1) * step + 25.6); let at = 0.5, k = 0; const when: number[] = [];
    // word after word, letter after letter
    for (const L of R) for (const [i, q] of L.entries()) { if (when.length) at += i && L[i - 1]!.word === q.word ? 0.034 : 0.104; when.push(at); } const quick = Math.min(1, 1.92 / Math.max(0.01, at - 0.5)); this.up = Math.max(1.5, 0.5 + (at - 0.5) * quick + 0.38);
    let o: P[][][] = []; for (const q of R.flat()) {
      o = outline(q, l + r, o.flat()); yield; const flat = halves(s, q, o); yield; const gold = yield* fold(s, o, k); this.letters.push({ at: 0.5 + (when[k]! - 0.5) * quick, up: this.up + 0.00155 * ((q.box[0] + q.box[2]) / 2 - 20) + 0.0002 * ((q.box[1] + q.box[3]) / 2 - 160), left: flat[0], right: flat[1], gold }); k++; yield;
    }
    this.dur = Math.max(...this.letters.map(q => q.up + 0.36), this.up + 0.75); return s;
  }
  protected move(t: number) {
    this.lead.forEach((q, i) => { const at = 0.02 + i * 0.009; if (t >= at + 0.28) q.set(); else drop(q, t, at, 0.28, 100, { rot: i % 2 ? -10 : 10 }); });
    for (const { at, up, left, right, gold } of this.letters) {
      const w = p(t, up, 0.34), o = p(t, at, 0.3); if (t < at || w > 0) { left.hide(); right.hide(); } if (w <= 0) { gold.hide(); if (t >= at) { const a = 88 * (1 - out(o, 2)); left.set({ ty: a }); right.set({ ty: -a }); } continue; }
      tint(this.sheet, gold.id, smooth(p(w, 0, 0.5))); if (w >= 1) { gold.set(); continue; }
      // how high the sides stand now, and the light falls on them as they lie now
      const h = FLAT + (1 - FLAT) * over(w, 5), low = Z + THICK; gold.set({}, c => { c[2] = low + (c[2]! - low) * h; const x = c[3]! * h, y = c[4]! * h, z = c[5]!, l = Math.hypot(x, y, z); c[3] = x / l; c[4] = y / l; c[5] = z / l; });
    }
    const sun = this.sheet.light, run = Math.max(0.6, this.up - 0.7); sun.az = 60 + (SUN.az - 60) * io(p(t, 0.5, run), 2); sun.el = 13 + (SUN.el - 13) * io(p(t, this.up, 0.75), 2);
  }
}

/** in Chinese and Japanese a row may end after every sign */
const TIGHT = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;
/** one short row that would be more than twice as large as the next one takes the eye away from the others */
const giant = (S: number[]) => { const q = [...S].sort((a, b) => b - a); return q.length > 1 ? 1.2 * Math.max(0, q[0]! - q[1]! - 0.5) : 0; };
interface Row { L: Letter[]; size: number; /** it is not cut higher with the others */ stiff?: boolean }
/** small letters with a straight stem above the others */
const STEM = /^[bdhklłþ]$/;
/** letters that the phone's typeface draws are outlines of many small steps */
const own = (t: string) => /[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]/u.test(t);
/** a letter with other points; all its points are taken once more */
const formed = (q: Letter, f: (x: number, y: number) => [number, number]): Letter => { const shape = q.shape.map(g => { const o = new Array<number>(g.length); for (let i = 0; i < g.length; i += 2) [o[i], o[i + 1]] = f(g[i]!, g[i + 1]!); return o; }); return { ...q, shape, box: bounds(shape) }; };
/** The words in as many rows as fill the page: each from side to side, one close under the other. When they are too few or too many, the letters are cut a little higher or lower. */
function* page(words: string, l: string, r: string, top: number): Generator<void, Letter[][]> {
  const B = bits(words), ends = toll(B.map(q => q.t), document.documentElement.lang), type: Omit<Type, 'size'> = { track: -0.02 }, room = END - top, wide = X1 - X0 - 1, side = B.length > 0 && leftward(B[0]!.t); if (!B.length) return [];
  /** one row at the size at which it is as wide as the page; between its words is always so much air that two of them are never read as one */
  const set = (t: string): Row => { let size = 90, L: Letter[] = []; for (let k = 0; k < 4; k++) { L = row(t, { ...type, size, air: GAP * size }); let less = 0; L = L.map((q, i) => { const e = L[i - 1]; if (e && e.word !== q.word) less += /\p{Lu}/u.test(q.sign) && /\p{Lu}/u.test(e.sign) ? -0.05 : Math.min(0.065, (q.box[0] - e.box[2]) / size - WORD); else if (e && /[，。、！？；：]/.test(e.sign)) less += 0.36; return less ? formed(q, (x, y) => [x - less * size, y]) : q; }); const now = Math.max(...L.map(q => q.box[2])) - Math.min(...L.map(q => q.box[0])); if (Math.abs(now / wide - 1) < 0.0015) break; size *= wide / now; } const x0 = X0 + 0.5 - Math.min(...L.map(q => q.box[0])); return { L: L.map(q => formed(q, (x, y) => [x + x0, y])), size }; };
  /** the marks alone, one in each corner, for a word that stands under them */
  const crown = (size: number): Row => { const a = row(l, { ...type, size }), b = row(r, { ...type, size }), e = Math.max(...b.map(q => q.box[2])); const L = [...a.map(q => formed(q, (x, y) => [x + X0 - a[0]!.box[0], y])), ...b.map(q => formed(q, (x, y) => [x + X1 - e, y]))]; return { L, size, stiff: true }; };
  /** the highest and the lowest place of a letter in every column of 5 points */
  const columns = (q: Letter): [number, number, number][] => { const o = new Map<number, [number, number, number]>(); for (const g of q.shape) for (let j = 0, e = g.length - 2; j < g.length; e = j, j += 2) { const [a, b, c, d] = [g[e]!, g[e + 1]!, g[j]!, g[j + 1]!], n = Math.max(1, Math.ceil(Math.abs(c - a) / 5)); for (let i = 1; i <= n; i++) { const x = Math.round((a + ((c - a) * i) / n) / 5), y = b + ((d - b) * i) / n, v = o.get(x); if (!v) o.set(x, [x, y, y]); else { v[1] = Math.min(v[1], y); v[2] = Math.max(v[2], y); } } } return [...o.values()]; };
  /** Each row under the one before it, as close as the air lets it come: how far down each one goes, and how far each of its letters would have to. */
  const pack = (R: Row[], air: number, all: number) => { const under = new Float32Array(83).fill(-1e9), y: number[] = [], need: number[][] = []; let end = 0, from = 0; R.forEach(({ L, stiff }, i) => { const k = stiff ? 1 : all, C = L.map(columns), N = L.map((q, m) => { let d = -1e9; if (!i) return -q.box[1] * k; for (const [c, high] of C[m]!) for (let e = Math.max(0, c - 1); e <= c + 1 && e < 83; e++) d = Math.max(d, under[e]! + air - high * k); return d; }); let dy = Math.max(...N); if (i) for (const q of L) from = Math.min(from, q.box[1] * k + dy); if (dy < -1e8) dy = end + air - Math.min(...L.map(q => q.box[1])) * k; for (const q of C) for (const [c, , low] of q) { const v = low * k + dy; if (c >= 0 && c < 83 && v > under[c]!) under[c] = v; if (v > end) end = v; } y.push(dy); need.push(N); }); return { y: y.map(v => v - from), end: end - from, need }; };
  /** letters that are cut higher need more air between two words; the row stays as wide as it is */
  const loose = ({ L, size, stiff }: Row, k: number): Row => { let more = 0; const at = L.map((q, i) => { const e = L[i - 1]; if (e && e.word !== q.word) more += (q.box[0] - e.box[2]) * (Math.max(1, k) ** 0.7 - 1); return more - X0 - 0.5; }), s = wide / (wide + more); return { stiff, size: size * s, L: L.map((q, i) => formed(q, (x, y) => [X0 + 0.5 + (x + at[i]!) * s, y * s])) }; };
  interface Plan { R: Row[]; k: number; f: number; score: number; most: number } let best: Plan | null = null; const parts = torn(B, 12), signs = B.flatMap(b => (TIGHT.test(b.t) ? (b.t.match(/[\p{Ps}\p{Pi}]*[^\p{P}]\p{M}*\p{P}*/gu) ?? [b.t]).map((t, i) => ({ t, gap: b.gap && !i })) : [b])), ways = [B, ...(parts.length > B.length ? [parts] : []), ...(signs.length > B.length ? [signs] : [])];
  for (const [w, C] of ways.entries()) for (let n = 1; n <= Math.min(9, C.length); n++) for (const alone of n === 1 && B.length === 1 ? [false, true] : [false]) {
    const T = even(C, n, { ...type, size: 90 }, undefined, w ? undefined : ends.row); if (!alone) { if (side) { T[0] += n > 1 ? r : ''; T[n - 1] = l + T[n - 1]; if (n < 2) T[0] += r; } else { T[0] = l + T[0]; T[n - 1] += r; } }
    let R: Row[] = []; for (const t of T) { R.push(set(t)); yield; } if (alone) R.unshift(crown(Math.min(170, R[0]!.size))); R = R.map(({ L, size, stiff }, i) => ({ stiff, L: i === R.length - 1 ? L : L.map(q => (q.box[3] > 1 ? formed(q, (x, y) => [x, y > 0 ? y * 0.84 : y]) : q)), size }));
    const one = pack(R, AIR, 1), airs = (R.length - 1) * AIR, full = (room - airs) / Math.max(1, one.end - airs), most = n === 1 ? 2.1 : n === 2 ? 1.8 : 1.5, k = cl(full, 0.88, most), f = Math.min(1, full / 0.88), rest = Math.max(0, 1 - most / full), S = R.filter(q => !q.stiff).map(q => Math.log(q.size)), mean = S.reduce((q, v) => q + v, 0) / S.length, score = -Math.abs(Math.log(k)) * (n < 3 ? 0.6 : 1) - 5 * (1 - f) - 1.6 * rest - 0.5 * Math.sqrt(S.reduce((q, v) => q + (v - mean) ** 2, 0) / S.length) - (w ? 0.3 : 0) - giant(S); if (!best || score > best.score) best = { R, k, f, score, most };
  }
  const { f, most } = best!; let { k } = best!, air = AIR, R = best!.R.map(q => loose(q, k)), at = pack(R, air, k); yield;
  // Where only the tall stems of a row keep it away from the one above it, all of them are cut a little shorter, above the small letters, and never so much that an outline folds. A mark comes down a little, but not onto its neighbors.
  R = R.map((q, i) => {
    if (!i || q.L.length < 2) return q; const N = at.need[i]!, S = q.size, tall = q.L[N.indexOf(Math.max(...N))]!, stem = STEM.test(tall.sign), mine = q.L.map(e => (stem ? STEM.test(e.sign) : e.sign === tall.sign)), next = Math.max(...N.filter((_, j) => !mine[j])); if ((!stem && tall.box[3] > -0.2 * S) || own(tall.sign) || next < -1e8) return q;
    let less = Math.min((Math.max(...N) - next) / k, 0.09 * S); if (!stem) while (less > 2 && q.L.some((e, j) => mine[j] && [q.L[j - 1], q.L[j + 1]].some(n => n && gap(n.shape, moved(e.shape, 0, less), GAP * S) < 0.03 * S))) less -= 0.01 * S;
    return less > 2 ? { ...q, L: q.L.map((e, j) => (mine[j] ? formed(e, (x, y) => [x, y + less * (stem ? cl((-0.5 * S - y) / (0.12 * S)) : 1)]) : e)) } : q;
  }); at = pack(R, air, k); yield;
  for (let i = 0; i < 4 && f >= 1; i++) { const more = room - at.end; if (Math.abs(more) < 1 || (more > 0 && k >= most)) break; k = cl(k * (1 + more / (at.end - (R.length - 1) * AIR)), 0.86, most); at = pack(R, air, k); }
  if (room - at.end > 2 && R.length > 1) { air += Math.min(9, (room - at.end) / (R.length - 1)); at = pack(R, air, k); } const small = Math.min(1, room / at.end), down = top + (room - at.end * small) * 0.42;
  return R.map(({ L, stiff }, i) => L.map(q => formed(q, (x, y) => [MID + (x - MID) * small, (y * (stiff ? 1 : k) + at.y[i]!) * small + down])));
}

/** the flat letter in two halves, left and right of the line on which it is folded: for the time in which it opens */
function halves(s: Sheet, q: Letter, form: P[][][]): [Piece, Piece] {
  const cx = (q.box[0] + q.box[2]) / 2, { flat: f, parts } = cut(form.flatMap(paper)), high = Z + THICK, make = (k: number) => {
    const v: number[] = [], n: number[] = [], t: number[] = [], rim: number[] = [], put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, e: number) => { v.push(x, y, z); n.push(nx, ny, nz); rim.push(e); return rim.length - 1; };
    for (let i = 0; i < f.t.length; i += 3) { const c: P[] = [0, 1, 2].map(j => [f.p[f.t[i + j]! * 2]!, f.p[f.t[i + j]! * 2 + 1]!]), o: P[] = []; for (let j = 0; j < 3; j++) { const a = c[j]!, b = c[(j + 1) % 3]!, da = (a[0] - cx) * k, db = (b[0] - cx) * k; if (da >= 0) o.push(a); if (da * db < 0) { const u = da / (da - db); o.push([cx, a[1] + (b[1] - a[1]) * u]); } } if (o.length < 3) continue; const at = o.map(([x, y]) => put(x, y, high, 0, 0, 1, 0)); for (let j = 2; j < at.length; j++) t.push(at[0]!, at[j - 1]!, at[j]!); }
    for (const g of parts.flat()) for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) { let a: P = [g[j]!, g[j + 1]!], b: P = [g[i]!, g[i + 1]!]; const da = (a[0] - cx) * k, db = (b[0] - cx) * k; if (da < 0 && db < 0) continue; const m: P = da * db < 0 ? [cx, a[1] + ((b[1] - a[1]) * da) / (da - db)] : a; if (da < 0) a = m; else if (db < 0) b = m; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[1] - a[1]) / l, y = -(b[0] - a[0]) / l, w = [put(a[0], a[1], Z, x, y, 0, 1), put(b[0], b[1], Z, x, y, 0, 1), put(b[0], b[1], high, x, y, 0, 1), put(a[0], a[1], high, x, y, 0, 1)]; t.push(w[0]!, w[1]!, w[2]!, w[0]!, w[2]!, w[3]!); }
    const o = s.body(v, n, t, { color: DULL, grain: 0.12, var: 0.045, edge: { w: 1, color: RIM } }, undefined, rim); o.around(cx, (q.box[1] + q.box[3]) / 2); o.cz = high; return o;
  }; return [make(-1), make(1)];
}

/** The gold of a side lies between the deep and the bright one; the engine mixes it from the color of the piece and that of its edges. An edge loses its grain, so only a tenth of the way goes to it and its color lies ten times as far. k = how far the piece is from the dull paper to gold; before the middle of it no fold is worn. */
const TINTS = (() => { const g = linear(DEEP), b = linear(BRIGHT), low = [g[0]!, g[1]! * 0.95, g[2]! * 0.95], top = [b[0]!, b[1]! * 1.05, b[2]! * 1.05]; return { low, top, dull: linear(DULL) }; })();
function tint(s: Sheet, id: number, k: number) { const { low, top, dull } = TINTS, a = id * 32 + 12; for (let i = 0; i < 3; i++) { const c = dull[i]! + (low[i]! - dull[i]!) * k; s.table[a + i] = c; s.table[a + 4 + i] = c + 10 * k * (top[i]! - low[i]!); } s.table[a + 11] = k > 0.5 ? 2 : 0; }

/** One letter folded from paper: every stroke has a sharp ridge along its middle and falls away to both sides. Its outline is cut with a few straight cuts, so that a round letter becomes a few flat sides with a fold between them; then each point of the outline is joined with the ridge above it, the middle of the largest circle that fits into the letter there. */
function* fold(s: Sheet, form: P[][][], seed: number): Generator<void, Piece> {
  const v: number[] = [], n: number[] = [], t: number[] = [], uv: number[] = [], rim: number[] = [], S = [Math.cos(SUN.az * D) * Math.cos(SUN.el * D), Math.sin(SUN.az * D) * Math.cos(SUN.el * D), Math.sin(SUN.el * D)] as const, w = Math.hypot(SLOPE, 1), tones = new Map<string, number>(); let dice = (seed * 7919 + 101) % 2147483647; const rnd = () => (dice = (dice * 48271) % 2147483647) / 2147483647; rnd(); rnd();
  const bend = (x: number, y: number) => 1.2 * wave(x * 0.017 + seed * 2.3, y * 0.017, seed), put = (x: number, y: number, h: number, nx: number, ny: number, tone: number, e: number) => { const o = bend(x, y), gx = SLOPE * nx + (bend(x + 0.4, y) - o) / 0.4, gy = SLOPE * ny + (bend(x, y + 0.4) - o) / 0.4, l = Math.hypot(gx, gy, 1); v.push(x, y, Z + h + o + 0.6); n.push(-gx / l, -gy / l, 1 / l); uv.push((e * (STRIP - 1) + 0.5) / STRIP, 0.5); rim.push(tone / 10); return rim.length - 1; };
  const low = TINTS.low[1]!, top = TINTS.top[1]!;
  for (const R of form) {
    yield;
    // under it lies a flat sheet of the same shape: no light comes through a fold
    const f = cut(paper(R)).flat, o = rim.length; for (let i = 0; i < f.p.length; i += 2) put(f.p[i]!, f.p[i + 1]!, -0.35, 0, 0, 0.5, 0); f.t.forEach(i => t.push(i + o));
    for (const { n: [nx, ny], p: A, c: C, r, k: sharp } of yield* roof(R)) {
      const key = `${nx.toFixed(3)} ${ny.toFixed(3)}`; let k = tones.get(key); if (k === undefined) tones.set(key, (k = 0.975 + 0.05 * rnd())); const light = cl(((-SLOPE * nx * S[0] - SLOPE * ny * S[1] + S[2]) / w - 0.12) / 0.6), green = linear(`#00${Math.round(154 + 60 * light).toString(16)}00`)[1]! * k, tone = cl((green - low) / (top - low)); let before: number[] | null = null;
      for (let at_ = -1; at_ <= A.length; at_++) {
        // one step before the first and after the last point it goes on a little under the next side, so that nothing shines through between them
        const i = Math.max(0, Math.min(A.length - 1, at_)), flap = at_ - i, [x0, y0] = A[i]!, [x1, y1] = C[i]!, h = r[i]!, m0 = Math.max(h, 1e-6), fx = (flap * 0.25 * (y1 - y0)) / m0, fy = (-flap * 0.25 * (x1 - x0)) / m0, x = x0, y = y0, cx = x1, cy = y1, dx = h > 1e-6 ? (cx - x) / h : nx, dy = h > 1e-6 ? (cy - y) / h : ny, rough = 0.25 + 0.75 * cl((0.5 + 0.55 * wave(cx * 0.14, cy * 0.14, 3) - 0.35) / 0.27), fold = sharp[i]! > 0.004 ? 0.8 * (0.4 + 0.6 * cl((sharp[i]! - 0.12) / 0.5)) * rough : 0;
        const at = [0, Math.min(0.3, h * 0.2), Math.min(0.55, h * 0.36), Math.max(h - 0.8, h * 0.5), Math.max(h - 0.4, h * 0.75), h], e = [0.55, 0.55, 0, 0, fold * 0.5, fold], now = at.map((u, j) => { const go = flap ? cl(u / 1.5 - 0.1) : 0; return put(x + dx * u + fx * go, -(y + dy * u + fy * go), u * SLOPE - (0.14 + 0.22 * cl(1 - (h - u) / 0.7)) * go, nx, -ny, tone, e[j]!); }); now.push(put(cx + 0.6 * nx, -(cy + 0.6 * ny), h * SLOPE - 0.62, nx, -ny, tone, fold));
        if (before) for (let j = 0; j < 6; j++) for (const [a, b, c] of [[before[j]!, now[j]!, now[j + 1]!], [before[j]!, now[j + 1]!, before[j + 1]!]] as const) { const m = (v[b * 3]! - v[a * 3]!) * (v[c * 3 + 1]! - v[a * 3 + 1]!) - (v[c * 3]! - v[a * 3]!) * (v[b * 3 + 1]! - v[a * 3 + 1]!); if (Math.abs(m) > 1e-6) t.push(a, b, c); } before = now;
      }
    }
    yield;
  }
  return s.body(v, n, t, { color: DEEP, grain: 0.17, var: 0.045 }, uv, rim);
}

/** The outline of a letter, cut with a few straight cuts: each of its parts with its holes, the paper always on the left. The letters are cut a little outside of the line, the marks more: they are as strong as the words. Where a cut would cross another one, or the letter beside it, that part is cut closer to its line: a body over crossed cuts has holes. */
function outline(q: Letter, marks: string, beside: P[][] = []): P[][][] {
  const big = Math.min(1.6, 0.006 * (q.box[3] - q.box[1]) / 0.7) * (marks.includes(q.sign) ? 2.6 : 1);
  const make = (part: number[][], k: number) => part.map((g, i) => { const c = own(q.sign) || !k ? straight(turned(g), k ? 0.9 * k : 0.1) : cuts(turned(g), 7 * k); return grow(c.length > 2 && sum(c) > 0 !== (i === 0) ? c.reverse() : c, big * k); }).filter(c => c.length > 2);
  return cut(q.shape).parts.map(part => { let R: P[][] = []; for (const k of [1, 0.6, 0.3, 0]) if (!crossed((R = make(part, k)), beside)) break; return R; }).filter(R => R.length);
}
/** two cuts of an outline cross each other, or one of them crosses the letter beside it */
function crossed(R: P[][], beside: P[][]): boolean {
  const lines = (S: P[][]) => S.flatMap(c => c.map((a, i): [P, P] => [a, c[(i + 1) % c.length]!])), A = lines(R), B = [...A, ...lines(beside)], side = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return A.some(([a, b], i) => B.some(([c, d], j) => j > i && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0));
}
/** every cut moved outward by d */
function grow(c: P[], d: number): P[] {
  const n = c.length; if (n < 3) return c; const u = c.map((a, i): P => { const b = c[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const o = c.map((a, i): P => { const e = u[(i + n - 1) % n]!, f = u[i]!, x = e[1] + f[1], y = -e[0] - f[0], l = Math.max(0.35, (x * x + y * y) / 2); return [a[0] + (x / l) * d, a[1] + (y / l) * d]; });
  // a cut that is shorter than what the corners took from it is left out
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = o[i]!, b = o[j]!; if ((b[0] - a[0]) * u[i]![0] + (b[1] - a[1]) * u[i]![1] < 0.3) o[i] = o[j] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  return apart(o, 0.5);
}
const paper = (R: P[][]): Shape => R.map(c => c.flatMap(([x, y]) => [x, -y]));
/** an outline as points with y upward */
const turned = (g: Ring): P[] => { const o: P[] = []; for (let i = 0; i < g.length; i += 2) o.push([g[i]!, -g[i + 1]!]); return o; }, sum = (c: P[]) => area(c.flat());
/** a sign from the phone's typeface: its outline with straight cuts, none further than `off` from it */
function straight(c: P[], off: number): P[] {
  const n = c.length, keep = new Uint8Array(n), run = (a: number, b: number) => { let m = off, at = -1; const [x, y] = c[a]!, [u, w] = c[b % n]!, l = Math.hypot(u - x, w - y); for (let i = a + 1; i < b; i++) { const [px, py] = c[i]!, d = l < 1e-6 ? Math.hypot(px - x, py - y) : Math.abs((px - x) * (w - y) - (py - y) * (u - x)) / l; if (d > m) { m = d; at = i; } } if (at > 0) { keep[at] = 1; run(a, at); run(at, b); } };
  let far = 0; for (let i = 1; i < n; i++) if (Math.hypot(c[i]![0] - c[0]![0], c[i]![1] - c[0]![1]) > Math.hypot(c[far]![0] - c[0]![0], c[far]![1] - c[0]![1])) far = i; keep[0] = keep[far] = 1; run(0, far); run(far, n); return c.filter((_, i) => keep[i]);
}
/** A smooth outline with few straight cuts. Corners stay. A curve is cut along the same few directions everywhere (every 30 degrees, flat at its top, bottom and sides), so that all letters share the same tones; a tight curve gets fewer cuts, none much shorter than 7 points. */
function cuts(ring: P[], least = 7): P[] {
  let c = apart(ring, 0.05); const n = c.length; if (n < 3) return c; if (sum(c) < 0) c = c.reverse();
  const dx = c.map((a, i) => c[(i + 1) % n]![0] - a[0]), dy = c.map((a, i) => c[(i + 1) % n]![1] - a[1]), len = dx.map((x, i) => Math.hypot(x, dy[i]!)), dir = dx.map((x, i) => Math.atan2(dy[i]!, x) / D), turn = dir.map((a, i) => ((a - dir[(i + n - 1) % n]! + 540) % 360) - 180), o: P[] = [];
  let corner = turn.flatMap((a, i) => (Math.abs(a) > 22 ? [i] : [])); const closed = !corner.length; if (closed) corner = [c.reduce((m, a, i) => (a[1] > c[m]![1] ? i : m), 0)];
  const meet = (a: P, u: P, b: P, w: P): P | null => { const k = u[0] * w[1] - u[1] * w[0]; if (Math.abs(k) < 0.05) return null; const m = ((b[0] - a[0]) * w[1] - (b[1] - a[1]) * w[0]) / k; return [a[0] + u[0] * m, a[1] + u[1] * m]; };
  corner.forEach((i, j) => {
    let end = corner[(j + 1) % corner.length]!; if (end <= i) end += n; const ix = Array.from({ length: end - i + 1 }, (_, k) => (i + k) % n), Q = ix.map(k => c[k]!), l = [0]; for (let k = 0; k < ix.length - 1; k++) l.push(l[k]! + len[ix[k]!]!); const L = l.at(-1)!, th = [dir[i]!]; for (let k = 1; k < ix.length - 1; k++) th.push(th[k - 1]! + turn[ix[k]!]!);
    const bent = [0]; for (let k = 1; k < th.length; k++) bent.push(bent[k - 1]! + Math.abs(th[k]! - th[k - 1]!)); const T = bent.at(-1)!, at = (u: number): P => { let k = 0; while (k < l.length - 2 && l[k + 1]! < u) k++; const f = cl((u - l[k]!) / (l[k + 1]! - l[k]! || 1)); return [Q[k]![0] + (Q[k + 1]![0] - Q[k]![0]) * f, Q[k]![1] + (Q[k + 1]![1] - Q[k]![1]) * f]; };
    let g = 30; while (T > g * 1.2 && L / (T / g) < least && g < 40) g *= 1.5; const first = Q[0]!, last = Q.at(-1)!;
    if (T <= g * 0.62 || L < least * 1.5) {
      // nearly straight, or too small for more than one cut
      const m = Math.hypot(last[0] - first[0], last[1] - first[1]) || 1, ux = (last[0] - first[0]) / m, uy = (last[1] - first[1]) / m; o.push(first); if (Math.max(...Q.map(a => Math.abs((a[0] - first[0]) * uy - (a[1] - first[1]) * ux))) > 0.6 && L > 12) { let k = 0; while (k < bent.length - 1 && bent[k + 1]! < T / 2) k++; const k1 = Math.min(k + 1, bent.length - 1), f = bent[k1]! > bent[k]! ? cl((T / 2 - bent[k]!) / (bent[k1]! - bent[k]!)) : 0, half = (e: number) => (l[e]! + l[e + 1]!) / 2; o.push(at(half(k) + (half(k1) - half(k)) * f)); } return;
    }
    const z = th.map(a => Math.round(a / g)), br = z.flatMap((a, k) => (k && a !== z[k - 1] ? [l[k]!] : [])); let seg = [0, ...br, L]; if (closed && br.length) seg = [...br, br[0]! + L];
    for (let k = 1; k < seg.length - 1; ) if (seg[k]! - seg[k - 1]! < least * 0.62 || (k === seg.length - 2 && seg.at(-1)! - seg[k]! < least * 0.62)) seg.splice(k, 1); else k++;
    const on = (u: number) => at(closed ? u % L : u), line = seg.slice(1).map((s1, k): [P, P] => {
      const s0 = seg[k]!, a = on(s0), b = on(s1), m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let u: P = [(b[0] - a[0]) / m, (b[1] - a[1]) / m]; const edge = !closed && (s0 === 0 || s1 === L), v = Math.atan2(u[1], u[0]) / D, f = Math.round(v / g) * g; if (!edge && Math.abs(v - f) < 12) u = [Math.cos(f * D), Math.sin(f * D)];
      // the cut touches the curve: it is moved out from the line between its ends
      let off = 0; if (!edge) for (let e = 0; e < 9; e++) { const x = on(s0 + (s1 - s0) * (0.1 + 0.1 * e)), h = (x[1] - a[1]) * u[0] - (x[0] - a[0]) * u[1]; if (Math.abs(h) > Math.abs(off)) off = h; } return [[a[0] - off * u[1], a[1] + off * u[0]], u];
    });
    if (!closed) o.push(first); for (let k = closed ? 0 : 1; k < line.length; k++) { const b = on(seg[k]!), x = k ? meet(...line[k - 1]!, ...line[k]!) : null; o.push(x && Math.hypot(x[0] - b[0], x[1] - b[1]) < 0.16 * Math.min(seg[k]! - seg[k - 1]!, seg[k + 1]! - seg[k]!) ? x : b); }
  });
  return apart(o, 0.6);
}
/** no two corners closer than so many points */
const apart = (c: P[], d: number): P[] => { const o: P[] = []; for (const a of c) { const b = o.at(-1); if (!b || Math.hypot(a[0] - b[0], a[1] - b[1]) > d) o.push(a); } while (o.length > 3 && Math.hypot(o[0]![0] - o.at(-1)![0], o[0]![1] - o.at(-1)![1]) <= d) o.pop(); return o; };

/** One side of a fold: the way into the paper, points along the cut, the points of the ridge above them, how far away these are, and how sharp the fold is there */
interface Side { n: P; p: P[]; c: P[]; r: number[]; k: number[] }
function* roof(R: P[][]): Generator<void, Side[]> {
  const A: P[] = [], U: P[] = [], N: P[] = [], L: number[] = [], before: number[] = [], o: Side[] = []; for (const q of R) { const from = A.length, m = q.length; q.forEach((a, i) => { const b = q[(i + 1) % m]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; A.push(a); U.push(u); N.push([-u[1], u[0]]); L.push(l); before.push(from + ((i + m - 1) % m)); }); }
  const count = A.length;
  /** the largest circle inside the paper that touches its edge at x, y */
  const ball = (x: number, y: number, nx: number, ny: number, s1: number, s2: number, corner: number): [number, number, number] => {
    let r = 1e9, ox = 0, oy = 0, who = -1; for (let i = 0; i < count; i++) {
      const wx = x - A[i]![0], wy = y - A[i]![1];
      if (i !== s1 && i !== s2) { const [mx, my] = N[i]!, den = 1 - nx * mx - ny * my; if (den > 1e-7) { const num = mx * wx + my * wy, d = num / den; if (num > -1e-7 && d < r) { const u = (wx + d * nx - d * mx) * U[i]![0] + (wy + d * ny - d * my) * U[i]![1]; if (u > -1e-4 && u < L[i]! + 1e-4) { r = Math.max(0, d); ox = mx; oy = my; who = i; } } } }
      if (i !== corner) { const dv = -2 * (nx * wx + ny * wy); if (dv > 1e-7) { const d = (wx * wx + wy * wy) / dv; if (d < r - 1e-7) { r = d; const m = Math.max(d, 1e-7); ox = (wx + d * nx) / m; oy = (wy + d * ny) / m; who = i + count; } } }
    } return r > 1e8 ? [0, 0, -1] : [r, (1 - nx * ox - ny * oy) / 2, who];
  };
  // from u to u along a cut or around a corner: x, y and the way into the paper. Where the circle begins to touch another side, the ridge has a corner: every such place is looked for.
  const add = (n: P, U: number[], at: (u: number) => [number, number, number, number], s1: number, s2: number, corner: number) => {
    const side: Side = { n, p: [], c: [], r: [], k: [] }, look = (u: number) => { const [x, y, nx, ny] = at(u); return { u, x, y, nx, ny, b: ball(x, y, nx, ny, s1, s2, corner) }; }, put = ({ x, y, nx, ny, b: [d, sharp] }: ReturnType<typeof look>) => { side.p.push([x, y]); side.c.push([x + d * nx, y + d * ny]); side.r.push(d); side.k.push(sharp); };
    let last = look(U[0]!); put(last); for (const u of U.slice(1)) { const next = look(u); for (let k = 0; k < 4 && next.b[2] !== last.b[2]; k++) { let a = last, e = next; for (let i = 0; i < 9; i++) { const m = look((a.u + e.u) / 2); if (m.b[2] === last.b[2]) a = m; else e = m; } if (a !== last) put(a); if (e === next) break; put(e); last = e; } put(next); last = next; } o.push(few(side));
  };
  for (let i = 0; i < count; i++) {
    if (i % 6 === 5) yield; const m = Math.max(3, Math.round(L[i]! / 0.9)), [nx, ny] = N[i]!; add(N[i]!, Array.from({ length: m + 1 }, (_, j) => (j === 0 ? 1e-4 : j === m ? 1 - 1e-4 : j / m)), u => [A[i]![0] + u * L[i]! * U[i]![0], A[i]![1] + u * L[i]! * U[i]![1], nx, ny], i, -1, -1);
    const j = before[i]!; if (U[j]![0] * U[i]![1] - U[j]![1] * U[i]![0] < -1e-6) {
      // the outline turns into the paper: both neighbors reach around the corner and meet in a valley
      const a0 = Math.atan2(N[j]![1], N[j]![0]), da = ((((Math.atan2(N[i]![1], N[i]![0]) - a0 + 3 * Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI, h = Math.max(2, Math.ceil(Math.abs(da / D) / 8)), fan = (from: number) => Array.from({ length: h + 1 }, (_, k) => a0 + (da * (from + k)) / (2 * h));
      for (const [way, nn] of [[fan(0), N[j]!], [fan(h), N[i]!]] as const) add(nn, way, a => [A[i]![0], A[i]![1], Math.cos(a), Math.sin(a)], j, i, i);
    }
  }
  return o;
}
/** the same side with only the points that its ridge needs, and one every few points for the worn line */
function few(s: Side): Side {
  const n = s.p.length, keep = new Uint8Array(n), run = (a: number, b: number) => { let m = 0.06, at = -1; const A = [...s.c[a]!, s.r[a]!], B = [...s.c[b]!, s.r[b]!], P0 = s.p[a]!, P1 = s.p[b]!, l = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]); for (let i = a + 1; i < b; i++) { const u = l > 1e-3 ? Math.hypot(s.p[i]![0] - P0[0], s.p[i]![1] - P0[1]) / l : (i - a) / (b - a), d = Math.hypot(...[...s.c[i]!, s.r[i]!].map((v, j) => v - A[j]! - (B[j]! - A[j]!) * u)); if (d > m) { m = d; at = i; } } if (at < 0 && b - a > 5 && l > 4) at = (a + b) >> 1; if (at > 0) { keep[at] = 1; run(a, at); run(at, b); } }; keep[0] = keep[n - 1] = 1; run(0, n - 1);
  const f = <T>(v: T[]) => v.filter((_, i) => keep[i]); return { n: s.n, p: f(s.p), c: f(s.c), r: f(s.r), k: f(s.k) };
}
