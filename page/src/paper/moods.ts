import { cl, out, p } from '../fit';
import { bits, even, leftward, rows, said, torn, type Bit } from './hello';
import { Scene } from './scene';
import { bounds, cut, finer, gap, moved, type Shape } from './shape';
import { bump, drop, near, Sheet, type Piece } from './sheet';
import { fit, row, type Type } from './type';

const WHITE = '#FFFFFF', KIND = ['#F6C400', '#A4D3FA', '#FFFFFF', '#A4D3FA'], RED = '#D74132', FIBER = '#FFF8EA';
/** the page of the design: from side to side, where the torn words begin and where they end */
const X0 = 20.5, X1 = 381.5, TOP = 311, END = 684, MID = 201;
/** how the torn letters stand: degrees, points up, degrees of the whole row; the letters are cut 1.6 times as high as they are wide, and higher when there is room */
const LEAN = [-5, 6, -4, 5, -6, 4, -7, 6], UP = [0, 4, 12, -5, 8, -6, 8, -4], TURN = [2, 5, 2.5, 4], HIGH = 1.6, MOST = 2.1;
type Rnd = () => number; const dice = (seed: number): Rnd => { let h = (seed * 7919 + 101) % 2147483647; const r = () => (h = (h * 48271) % 2147483647) / 2147483647; r(); r(); return r; };
/** noise along a closed line of the length n, between -1 and 1; wave = how long one swing is */
const along = (r: Rnd, n: number, wave: number) => { const m = Math.max(3, Math.round(n / wave)), v = Array.from({ length: m }, () => r() * 2 - 1); return (u: number) => { const q = (u / n) * m, i = Math.floor(q), f = q - i, s = f * f * (3 - 2 * f); return v[i % m]! * (1 - s) + v[(i + 1) % m]! * s; }; };
/** a closed line with straight pieces, none further than e from it */
function facets(r: ArrayLike<number>, e: number): number[] {
  const n = r.length / 2, keep = new Uint8Array(n), run = (a: number, b: number) => { let m = e, at = -1; const x = r[a * 2]!, y = r[a * 2 + 1]!, dx = r[(b % n) * 2]! - x, dy = r[(b % n) * 2 + 1]! - y, l = Math.hypot(dx, dy); for (let i = a + 1; i < b; i++) { const u = r[i * 2]! - x, v = r[i * 2 + 1]! - y, d = l < 1e-6 ? Math.hypot(u, v) : Math.abs(u * dy - v * dx) / l; if (d > m) { m = d; at = i; } } if (at > 0) { keep[at] = 1; run(a, at); run(at, b); } };
  let far = 0; for (let i = 1; i < n; i++) if (Math.hypot(r[i * 2]! - r[0]!, r[i * 2 + 1]! - r[1]!) > Math.hypot(r[far * 2]! - r[0]!, r[far * 2 + 1]! - r[1]!)) far = i; keep[0] = keep[far] = 1; run(0, far); run(far, n); const o: number[] = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(r[i * 2]!, r[i * 2 + 1]!); return o.length > 5 ? o : Array.from(r);
}

/** One letter before it is torn: its outline, how high it lies and how coarse the tear is */
interface Torn { shape: Shape; sign: boolean; k: number; z: number; wave: number; word: number; row: number; seed: number }

/** Two moods. The friendly words hop in on light feet. Then nothing happens for a moment. Then the others: torn letter by letter out of crumpled red paper, three hits from above, and with each of them every friendly letter jumps with fright. */
export class Moods extends Scene {
  static color = '#29704B'; static light = { az: 126, el: 34, sun: 4.15, color: '#FFFDF8', sky: '#FFFFFF', strength: 0.64 }; dur = 3.3;
  private one: Piece[] = []; private two: Piece[] = []; private kind: { q: Piece; at: number }[] = []; private hits: { at: number; y: number; w: number; pieces: Piece[] }[] = [];
  protected *cut() {
    const b = this.beat, s = new Sheet(Moods.color, Moods.light), marks = this.story.marks, say: Omit<Type, 'size'> = { weight: 1, by: 'middle', x: MID, air: 0.6 }, white = { color: WHITE, z: 0.5, thick: 1 };
    // the first half: the sentence and the friendly words in neat, clean letters
    const a = rows(b.a!, 361, 3, { ...say, size: 33.2 }), [l1, kind, r1] = said(b.b!, marks), K = bits(kind), type: Omit<Type, 'size'> = { by: 'middle', x: MID, track: -0.01, air: 1.6, dots: true }, put = (t: { rows: string[]; size: number }, y: number) => t.rows.flatMap((q, i) => row(q, { ...say, size: t.size, y: y + i * 34.2 * (t.size / 33.2) }, i));
    let y = 67.8 - Math.max(0, a.rows.length - 2) * 14; for (const q of put(a, y)) { this.one.push(s.cut(q.shape, white)); yield; } y += (a.rows.length - 1) * 34.2 * (a.size / 33.2);
    const whole = (n: number) => { const r = even(K, n, { ...type, size: 60 }); r[0] = l1 + r[0]; r[n - 1] += r1; return { r, size: Math.min(n > 1 ? 54 : 72 - 0.5 * kind.length, ...r.map(t => fit(t, 354, 90, type))) }; };
    let k1 = K.length ? whole(1) : { r: [] as string[], size: 0 }; if (k1.size < 43 && K.length > 1) { const w = whole(2); if (w.size > k1.size * 1.15) k1 = w; }
    const high = k1.r.length ? -bounds(row(k1.r[0]!, { ...type, size: k1.size }).flatMap(q => q.shape))[1] : 0; y += Math.max(24 + k1.size * 0.625, high + 17); const lines = k1.r.map((t, i) => row(t, { ...type, size: k1.size, y }, i)); let lead = k1.size * 0.93; yield;
    // what hangs down from the first row does not touch the second one
    while (lines[1]?.some(q => lines[0]!.some(l => q.box[0] < l.box[2] + 4 && q.box[2] > l.box[0] - 4 && gap(l.shape, moved(q.shape, 0, lead), 4) < 4))) lead++;
    const letters = lines.flatMap((L, i) => L.map(q => ({ ...q, shape: moved(q.shape, 0, i * lead) }))); y += (lines.length - 1) * lead; yield; let last = '', at = 0.46, word = '0 0';
    for (const [i, q] of letters.entries()) {
      const end = i === 0 || i === letters.length - 1, c = end ? WHITE : [0, 1, 2].map(j => KIND[(i - 1 + j) % 4]!).find(t => t !== last && !(t === WHITE && i === letters.length - 2))!; last = c; const now = `${q.row} ${q.word}`; if (i > 1) at += end ? 0.05 : now === word ? 0.05 : 0.14; word = now;
      this.kind.push({ q: s.cut(q.shape, { color: c, z: 1.2, thick: 1.4, warp: 1.2, seed: i }), at }); yield;
    }
    const quick = Math.min(1, 0.68 / Math.max(0.01, at - 0.46)); this.kind.forEach(q => { q.at = 0.46 + (q.at - 0.46) * quick; });
    // the second half
    const c = rows(b.a2!, 361, 3, { ...say, size: 33.2 }); y += 67.6; for (const q of put(c, y)) { this.two.push(s.cut(q.shape, white)); yield; } y += (c.rows.length - 1) * 34.2 * (c.size / 33.2);
    const [l2, wild, r2] = said(b.b2!, marks), W = bits(wild), T: Torn[] = []; for (const t of this.set(W, l2, r2, y + TOP - 269.2)) { if (t) T.push(...t); yield; }
    // the red paper was crushed in a fist and pulled flat again: that is printed on it
    const box = bounds(T.flatMap(t => t.shape)), print = { x: box[0] - 8, y: box[1] - 8, w: box[2] - box[0] + 16, h: box[3] - box[1] + 16 }; if (T.length) { const canvas = document.createElement('canvas'); for (const _ of crush(canvas, print.w, print.h)) yield; s.print(canvas); }
    const P: Piece[][] = []; for (const t of T) { const q: Piece[] = []; for (const piece of tear(s, t, print)) { q.push(piece); yield; } P.push(q); }
    // the hits: a word each; a long last word comes in two, or in three when there is no other
    const words = [...new Set(T.map(t => t.word))], groups: number[][] = words.map(w => T.flatMap((t, i) => (t.word === w ? [i] : []))); while (groups.length > 4) { let m = 0; groups.forEach((g, i) => { if (groups[i + 1] && g.length + groups[i + 1]!.length < groups[m]!.length + (groups[m + 1]?.length ?? 99)) m = i; }); groups.splice(m, 2, [...groups[m]!, ...groups[m + 1]!]); }
    while (groups.length < 3) { let m = groups.length - 1; groups.forEach((g, i) => { if (g.length > groups[m]!.length) m = i; }); const g = groups[m]; if (!g || g.length < 5) break; const n = Math.ceil(g.length / (groups.length < 2 ? 3 : 2)); groups.splice(m, 1, g.slice(0, n), g.slice(n)); }
    this.hits = groups.map((g, i) => { const pieces = g.flatMap(k => P[k]!), all = bounds(g.flatMap(k => T[k]!.shape)); return { at: [2, 2.5, 2.75, 3][i]!, y: (all[1] + all[3]) / 2, w: i ? 0.8 : 1, pieces }; }); this.dur = (this.hits.at(-1)?.at ?? 2) + 0.55; return s;
  }
  /** The torn words, in as many rows as fill the page best with large letters. Every row runs from side to side and is stretched until all of them fill the page to its end. */
  private *set(W: Bit[], l: string, r: string, top: number): Generator<Torn[] | undefined> {
    if (!W.length) return; const o: Omit<Type, 'size'> = { air: 0, track: 0 }, room = END - top, wide = X1 - X0 - 9, side = l && leftward(W[0]!.t);
    const halves = torn(W, 9);
    const parts = new Set(halves.filter((b, i) => !b.gap && i || (halves[i + 1] && !halves[i + 1]!.gap)).map(b => b.t));
    interface Plan { rows: { t: string; size: number; tall: number; full: boolean }[]; k: number; score: number } let best: Plan | null = null;
    for (const [w, B] of (halves.length > W.length ? [W, halves] : [W]).entries()) for (let n = 1; n <= Math.min(4, B.length); n++) for (const hold of [0, 0.4]) {
      const R = even(B, n, { ...o, size: 100 }, hold).map((t, i) => { const L = row(t, { ...o, size: 1 }), box = bounds(L.flatMap(q => q.shape)), extra = (i ? 0 : 24) + (i === n - 1 ? 24 : 0), words = t.split(' ').length - 1; return { t, size: (wide - extra) / (box[2] - box[0] + words * 0.16 + (L.length - 1) * (L.length > 5 ? -0.02 : 0.045)), tall: box[3] - box[1] + 0.05, wide: box[2] - box[0] }; });
      const free = room - (n - 1) * (n > 2 ? 9 : 16) - 14, tall = R.reduce((q, e) => q + e.size * e.tall, 0), k = Math.min(MOST, free / tall), fits = Math.min(1, k / 1.15), high = Math.max(k, 1.15); const signs = R.map(q => [...q.t].length), look = (e: { size: number }) => Math.log(e.size * fits * Math.sqrt(high)), mean = R.reduce((q, e, i) => q + look(e) * signs[i]!, 0) / signs.reduce((q, e) => q + e, 0), full = R.reduce((q, e) => q + e.size * fits * e.wide * e.size * fits * high * e.tall, 0) / (wide * room);
      const score = mean + 0.4 * Math.min(...R.map(look)) + 1.1 * full - (w ? 0.3 + 0.45 * R.filter(q => q.t.includes(' ') && q.t.split(' ').some(e => parts.has(e))).length : 0) - 0.4 * Math.max(0, high - HIGH) - 1.5 * Math.max(0, Math.log(Math.max(...R.map(e => e.size)) / Math.min(...R.map(e => e.size)) / 1.7)); if (!best || score > best.score) best = { rows: R.map(e => ({ ...e, size: e.size * fits, full: fits > 0.97 })), k: high, score }; yield;
    }
    const { rows: R } = best!; let { k } = best!, done: Torn[] = [], less = 1;
    for (let pass = 0; pass < 4; pass++) {
      done = []; let n = 0, word = 0; const under = new Float32Array(81).fill(-1e9);
      for (const [i, line] of R.entries()) {
        let size = line.size * less, set: Torn[] = []; const last = i === R.length - 1, first = side && R.length > 1 ? '' : l, end = side && R.length > 1 ? '' : r;
        for (let turn = 0; turn < 4; turn++) {
          set = this.line(line.t, size, k, i, n, word, i ? (side && last ? l : '') : first, last ? end : side && !i ? r : '', TURN[i]! * (R.length > 2 ? 0.7 : 1)); const w = bounds(set.flatMap(q => q.shape)), now = w[2] - w[0]; yield;
          if (now > wide * 1.002 || (now < wide * 0.99 && line.full && less === 1)) size *= 1 + (wide / now - 1) * 1.02; else break;
        }
        const w = bounds(set.flatMap(q => q.shape)), free = Math.max(0, wide - (w[2] - w[0])), dx = X0 + 4.5 + free * (R.length > 1 ? (i % 2 ? 0.8 : 0.2) : 0.5) - w[0], air = R.length > 2 ? 13 : 21;
        // it comes up under the row above until the two nearly touch
        let dy = i ? -1e9 : top + 5 - w[1]; const over = new Float32Array(81).fill(1e9), low = new Float32Array(81).fill(-1e9); for (const q of set) for (const g of q.shape) for (let j = 0; j < g.length; j += 2) { const c = Math.round((g[j]! + dx) / 5); for (let e = Math.max(0, c - 1); e <= Math.min(80, c + 1); e++) { over[e] = Math.min(over[e]!, g[j + 1]!); low[e] = Math.max(low[e]!, g[j + 1]!); } } if (i) for (let e = 0; e < 81; e++) if (over[e]! < 1e8 && under[e]! > -1e8) dy = Math.max(dy, under[e]! + air - over[e]!);
        for (let e = 0; e < 81; e++) if (low[e]! > -1e8) under[e] = Math.max(under[e]!, low[e]! + dy); set.forEach(q => { q.shape = moved(q.shape, dx, dy); }); done.push(...set); n += set.length; word += line.t.split(' ').length; yield;
      }
      // now that they stand: a little higher, or all of it smaller
      const all = bounds(done.flatMap(q => q.shape)), now = all[3] - all[1], want = room - 10; if (now > want * 1.01) { if (k > 1.25) k = Math.max(1.2, k * (want / now) ** 1.05); else less *= (want / now) ** 1.02; } else if (now < want * 0.98 && k < MOST - 0.01 && pass < 3) k = Math.min(MOST, k * (want / now) ** 0.95); else break;
    }
    const all = bounds(done.flatMap(q => q.shape)), slip = (room - 10 - (all[3] - all[1])) * 0.45 + top + 5 - all[1]; if (Math.abs(slip) > 0.5) done.forEach(q => { q.shape = moved(q.shape, 0, slip); }); yield done;
  }
  /** one row of letters, each turned a little and pushed against the one before it */
  private line(t: string, size: number, high: number, nth: number, from: number, word: number, l: string, r: string, turn: number): Torn[] {
    const L = row(t, { size: 1, air: 0 }), long = L.length > 5, k = cl(1.25 * Math.sqrt((size * Math.sqrt(high / 1.6)) / 190), 0.55, 1.3), o: Torn[] = [], m = cl(size * 0.4, 46, 92), side = 1.6 + 2.6 * k; let before = -1;
    // it keeps away from the last two: the wider the letter that lies lower, the further it may reach under the other one; a sign stands free
    const add = (shape: Shape, sign: boolean, z: number, w: number, more: number) => {
      const g = cut(shape).parts.flat().map(q => facets(q, 0.5 * k)), box = bounds(g); let x = 0;
      if (o.length) { const by = o.slice(-2).map(q => { const [a, , e] = bounds(q.shape), low = q.z < z ? e - a : box[2] - box[0]; return { shape: q.shape, a, e, far: sign || q.sign ? 3.2 + 6.8 * k : Math.max(side, 3.2 + 3.6 * k - 0.08 * Math.max(0, low - 0.35 * size)) }; }), a = by.at(-1)!.a; x = Math.max(...by.map(q => q.e + q.far)) - box[0] + 1; for (const step of [size * 0.12, size * 0.03, 0.5]) while (x - step > a - box[0] && by.every(q => gap(q.shape, moved(g, x - step, 0), q.far + 0.2) >= q.far)) x -= step; x += more; }
      o.push({ shape: moved(g, x, 0), sign, k, z, wave: size > 130 ? 5 : 2.6, word: w, row: nth, seed: from + o.length });
    };
    const stretch = (s: Shape, a: number, e: number): Shape => s.map(g => Array.from(g, (v, i) => (i % 2 ? v * e : v * a))), level = (n: number) => 3.6 + (long ? 5.2 : 2.8) * (n % 2) + 0.5 * (n % 3), mark = (q: string, right: boolean) => {
      const parts = row(q, { size: 1, air: 0 }).flatMap(e => e.shape).map(g => [g]).sort((a, e) => bounds(a)[0] - bounds(e)[0]); if (!parts.length) return; const g = parts.flatMap((e, i) => moved(stretch(e, m, m * 1.25), i * 4.5, 0)), c = bounds(g), up = c[3] < -0.3 * m * 1.25; add(moved(moved(g, 0, up ? -0.5 * size * high - c[1] + (right ? -4 : 0) : (0.27 * m * 1.25 - 0.27 * size * high) * (c[1] < -0.3 * m * 1.25 ? 1 : 0)), 0, 0, 1, 0), true, level(o.length), right ? word + L.at(-1)!.word : word, 0);
    };
    if (l) mark(l, false);
    L.forEach((q, i) => { const g = stretch(moved(q.shape, -q.box[0], 0), size, size * high), c = bounds(g), n = from + i, calm = [...q.sign].length > 1 ? 0.3 : 1, X = (c[0] + c[2]) / 2, Y = (c[1] + c[3]) / 2; add(moved(moved(g, -X, -Y), X, Y - (UP[n % 8]! * calm * size) / 170, 1, LEAN[n % 8]! * calm), !/[\p{L}\p{N}]/u.test(q.sign), level(o.length), word + q.word, before >= 0 && before !== q.word ? 0.27 * size : 0); before = q.word; });
    if (r) mark(r, true);
    const w = bounds(o.flatMap(q => q.shape)), X = (w[0] + w[2]) / 2, Y = (w[1] + w[3]) / 2; o.forEach(q => { q.shape = moved(moved(q.shape, -X, -Y), X, Y, 1, turn); }); return o;
  }
  protected move(t: number) {
    const jolt = this.hits.reduce((q, { at }) => q + (t >= at ? 5.5 * (1 - out(p(t, at, 0.16), 2)) : 0), 0), H = this.hits; this.sheet.pieces_[0]!.set({ y: jolt });
    /** what lies on the table when a hit comes jumps up, the friendly letters highest */
    const fright = (P: Piece[], h: number, r: number, from = 0) => { for (const [n, { at, y, w }] of H.entries()) { if (n < from) continue; for (const [k, q] of P.entries()) { const a = at + 0.00012 * Math.abs(q.cy - y), u = (t - a) / 0.25; if (u <= 0 || u >= 1) continue; const v = 4 * h * w * u * (1 - u) * (0.75 + 0.125 * ((k * 7) % 5)), s = near(v, 400); q.set({ x: (q.cx - MID) * (s - 1), y: jolt - 10 * w * bump(t, a, 0.25), h: v, rot: ((k + n) % 2 ? 1 : -1) * r * w * Math.sin(Math.PI * u), scl: s }); } } };
    const calm = (P: Piece[], at: number, step: number, dur: number) => P.forEach((q, i) => { if (t >= at + i * step + dur) q.set({ y: jolt }); else drop(q, t, at + i * step, dur, 100, { rot: i % 2 ? 9 : -9 }); });
    calm(this.one, 0.02, 0.012 * Math.min(1, 34 / this.one.length), 0.28); calm(this.two, 1.14, 0.008 * Math.min(1, 44 / this.two.length), 0.26);
    // a friendly letter falls, bounces once and stands
    this.kind.forEach(({ q, at }, i) => { if (t < at) { q.hide(); return; } const u = (t - at - 0.15) / 0.22, h = 100 * (1 - p(t, at, 0.15) ** 2) + (u > 0 && u < 1 ? 68 * u * (1 - u) : 0); q.set({ y: jolt, h, rot: (i % 2 ? 13 : -13) * (1 - out(p(t, at + 0.08, 0.3))), scl: near(h, 400) }); });
    // a hit: it swings in from below, close to our eyes, comes down faster and faster, and is dead still
    for (const { at, pieces } of H) { const e = p(t, at - 0.17, 0.17), q = e ** 1.7, h = 270 * (1 - q), s = near(h, 400); for (const b of pieces) { if (t < at - 0.17) b.hide(); else b.set({ x: (b.cx - MID) * (s - 1), y: jolt + (b.cy - 357) * (s - 1) + 650 * (1 - e) ** 2.2, h, rot: 7 * (1 - q), scl: s }); } }
    fright(this.kind.map(q => q.q), 45, 7); fright(this.one, 12, 3); fright(this.two, 16, 4); H.forEach(({ pieces, at }, i) => { if (t >= at) fright(pieces, 5, 0.8, i + 1); });
  }
}

/** The folds of crushed paper: flat fields between sharp folds, three sizes of them. What the light makes of them is worked out once, as how dark each place is. On one side of a fold everything is equally dark, so only along the folds every point is looked at. */
const LIGHT = 1.17, FINE = 2.5, FOLDS = [[64.5, 0.135, 0.5], [29.4, 0.095, 1.3], [13.3, 0.042, 0.2]] as const;
function* crush(c: HTMLCanvasElement, w: number, h: number) {
  const B = 4, I = Math.ceil((w * FINE) / B), J = Math.ceil((h * FINE) / B), W = (c.width = I * B), H = (c.height = J * B), g = c.getContext('2d', { willReadFrequently: true })!, r = dice(5), N = I + 1, S = B / FINE;
  const soft = (wave: number) => { const n = Math.ceil(Math.max(w, h) / wave) + 4, v = Array.from({ length: n * n }, () => r() * 2 - 1); return (px: number, py: number) => { const i = Math.floor(px / wave), j = Math.floor(py / wave), a = px / wave - i, b = py / wave - j, u = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), k = j * n + i; return (v[k]! * (1 - u) + v[k + 1]! * u) * (1 - q) + (v[k + n]! * (1 - u) + v[k + n + 1]! * u) * q; }; };
  // the folds are not straight: the paper was bent when they were pressed into it
  const bend = [soft(46), soft(23), soft(46), soft(23)], L = FOLDS.map(([cell, a, rot]) => { const half = Math.ceil((Math.hypot(w, h) + 80) / cell) + 4, side = half * 2, px = new Float32Array(side * side), py = new Float32Array(side * side); for (let i = 0; i < px.length; i++) { px[i] = (i % side) + r(); py[i] = Math.floor(i / side) + r(); } return { C: Math.cos(rot) / cell, S: Math.sin(rot) / cell, k: (a / 1.41) * cell, px, py, side, half, u: new Float32Array(N * 2), v: new Float32Array(N * 2), at: new Int32Array(N * 2) }; });
  yield; const X = new Float32Array(N * 2), Y = new Float32Array(N * 2), near = [0, 0, 0, 0], img = g.createImageData(W, B), D = img.data;
  /** one line of corners of the small squares: which fold center is the nearest, and on which side of it the corner is */
  const line = (j: number) => { const o = (j % 2) * N; for (let i = 0; i <= I; i++) { const x = i * S, y = j * S; X[o + i] = x + 9 * bend[0]!(x, y) + 4 * bend[1]!(x, y); Y[o + i] = y + 9 * bend[2]!(x, y) + 4 * bend[3]!(x, y); } for (const q of L) for (let i = 0; i <= I; i++) { const u = (q.u[o + i] = X[o + i]! * q.C - Y[o + i]! * q.S + q.half), v = (q.v[o + i] = X[o + i]! * q.S + Y[o + i]! * q.C + q.half), a = Math.floor(u), b = Math.floor(v); let d = 9, at = 0; for (let m = b - 1; m <= b + 1; m++) for (let n = a - 1; n <= a + 1; n++) { const e = m * q.side + n, z = Math.abs(q.px[e]! - u) + Math.abs(q.py[e]! - v); if (z < d) { d = z; at = e; } } q.at[o + i] = at * 4 + (u > q.px[at]! ? 1 : 0) + (v > q.py[at]! ? 2 : 0); } };
  const gx = new Float32Array(B * B), gy = new Float32Array(B * B); line(0);
  for (let j = 0; j < J; j++) {
    line(j + 1); const o = (j % 2) * N, p = ((j + 1) % 2) * N;
    for (let i = 0; i < I; i++) {
      const xx = (X[o + i + 1]! - X[o + i]!) / S, yx = (Y[o + i + 1]! - Y[o + i]!) / S, xy = (X[p + i]! - X[o + i]!) / S, yy = (Y[p + i]! - Y[o + i]!) / S; gx.fill(0); gy.fill(0); let same = true;
      for (const q of L) {
        const A = q.at, all = A[o + i]!, put = (e: number, code: number) => { const su = code & 1 ? q.k : -q.k, sv = code & 2 ? q.k : -q.k, a = su * q.C + sv * q.S, b = sv * q.C - su * q.S; gx[e]! += a * xx + b * yx; gy[e]! += a * xy + b * yy; };
        if (A[o + i + 1] === all && A[p + i] === all && A[p + i + 1] === all) { for (let e = 0; e < B * B; e++) put(e, all); continue; }
        same = false; near[0] = all >> 2; near[1] = A[o + i + 1]! >> 2; near[2] = A[p + i]! >> 2; near[3] = A[p + i + 1]! >> 2;
        for (let e = 0; e < B * B; e++) { const f = ((e % B) + 0.5) / B, t = (Math.floor(e / B) + 0.5) / B, u = (q.u[o + i]! * (1 - f) + q.u[o + i + 1]! * f) * (1 - t) + (q.u[p + i]! * (1 - f) + q.u[p + i + 1]! * f) * t, v = (q.v[o + i]! * (1 - f) + q.v[o + i + 1]! * f) * (1 - t) + (q.v[p + i]! * (1 - f) + q.v[p + i + 1]! * f) * t; let d = 9, at = 0; for (const s of near) { const z = Math.abs(q.px[s]! - u) + Math.abs(q.py[s]! - v); if (z < d) { d = z; at = s; } } put(e, (u > q.px[at]! ? 1 : 0) + (v > q.py[at]! ? 2 : 0)); }
      }
      let dark = 0; for (let e = 0; e < B * B; e++) { if (!same || !e) { const a = gx[e]!, b = gy[e]!; dark = 255 * cl(1 - (1 + ((0.4873 * a + 0.6707 * b + 0.5592) / Math.hypot(a, b, 1) - 0.5592) * 0.96) / LIGHT); } D[(Math.floor(e / B) * W + i * B + (e % B)) * 4 + 3] = dark; }
    }
    g.putImageData(img, 0, j * B); yield;
  }
}
const lit = (() => { const v = parseInt(RED.slice(1), 16), f = (c: number) => { const l = (c / 255) ** 2.2 * LIGHT; return Math.round(255 * Math.min(1, l) ** (1 / 2.2)); }; return '#' + [16, 8, 0].map(s => f((v >> s) & 255).toString(16).padStart(2, '0')).join(''); })();

/** One torn letter: the white inside of the paper, wider on the side where the tear ran, with its loose fibers, and on it the red skin. Both follow the letter with a ragged line; where two sides come close to each other they share the room. */
function* tear(s: Sheet, { shape, k, z, wave, seed }: Torn, at: { x: number; y: number; w: number; h: number }): Generator<Piece> {
  const r = dice(seed * 31 + 7), side = r() * 6.283, soft = dice(seed + 900), A = [0, 1, 2, 3].map(() => soft() * 6.283), high = (x: number, y: number) => z + wave * (0.35 + 0.22 * Math.sin(x * 0.052 + A[0]!) * Math.cos(y * 0.047 + A[1]!) + 0.18 * Math.sin((x + y) * 0.031 + A[2]!) - 0.1 * Math.cos((x - y) * 0.043 + A[3]!));
  interface Body { v: number[]; n: number[]; t: number[]; uv: number[]; rim: number[] } const body = (): Body => ({ v: [], n: [], t: [], uv: [], rim: [] }), red = body(), pale = body();
  const put = (b: Body, x: number, y: number, up: number, rim = 0) => { const h = high(x, y), gx = (high(x + 0.5, y) - h) / 0.5, gy = (high(x, y + 0.5) - h) / 0.5, l = Math.hypot(gx, gy, 1); b.v.push(x, y, h + up); b.n.push(-gx / l, -gy / l, 1 / l); b.uv.push((x - at.x) / at.w, (y - at.y) / at.h); b.rim.push(rim); return b.v.length / 3 - 1; };
  const { flat } = cut(shape), f = finer(flat, 14), core = f.p.length / 2; for (let i = 0; i < core; i++) put(red, f.p[i * 2]!, f.p[i * 2 + 1]!, 1.4); red.t.push(...f.t);
  const walls: number[] = []; for (const g of shape) for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) walls.push(g[j]!, g[j + 1]!, g[i]!, g[i + 1]!);
  /** how far it is from here, away from the letter, to the next side of the same letter */
  const free = (x: number, y: number, dx: number, dy: number) => { let d = 40; for (let i = 0; i < walls.length; i += 4) { const ax = walls[i]! - x, ay = walls[i + 1]! - y, ex = walls[i + 2]! - walls[i]!, ey = walls[i + 3]! - walls[i + 1]!, m = dx * ey - dy * ex; if (Math.abs(m) < 1e-9) continue; const u = (ax * ey - ay * ex) / m, v = (ax * dy - ay * dx) / m; if (u > 0.4 && u < d && v >= -0.01 && v <= 1.01) d = u; } return d; };
  const hairs: number[][] = [];
  for (const g of cut(shape).parts.flat()) {
    const n = g.length / 2, len = [0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; len.push(len[i]! + Math.hypot(g[j * 2]! - g[i * 2]!, g[j * 2 + 1]! - g[i * 2 + 1]!)); } const L = len[n]!, step = 0.5, m = Math.max(8, Math.round(L / step)), X = new Float32Array(m), Y = new Float32Array(m);
    for (let i = 0, e = 0; i < m; i++) { const u = (i / m) * L; while (len[e + 1]! < u) e++; const q = (u - len[e]!) / (len[e + 1]! - len[e]! || 1), j = (e + 1) % n; X[i] = g[e * 2]! + (g[j * 2]! - g[e * 2]!) * q; Y[i] = g[e * 2 + 1]! + (g[j * 2 + 1]! - g[e * 2 + 1]!) * q; }
    const rough = along(r, L, 40), N = [36, 13, 5, 2.1, 1.1, 21, 7, 2.6, 1.2].map(w => along(r, L, w)), R0 = red.v.length / 3, W0 = pale.v.length / 3; let room = 40, last = 40;
    for (let i = 0; i < m; i++) {
      const a = (i + m - 3) % m, c = (i + 3) % m, tx = X[c]! - X[a]!, ty = Y[c]! - Y[a]!, l = Math.hypot(tx, ty) || 1, nx = ty / l, ny = -tx / l, u = (i / m) * L, x = X[i]!, y = Y[i]!; if (i % 5 === 0) { last = room; room = free(x, y, nx, ny); if (!i) last = room; } const gap_ = Math.min(last, room);
      const ro = cl(0.85 + 0.7 * rough(u), 0.45, 1.45), want = 1.6 + k * (1.7 * N[0]!(u) + ro * (0.9 * N[1]!(u) + 0.55 * N[2]!(u) + 0.34 * N[3]!(u) + 0.2 * N[4]!(u))), fine = k * ro * (0.4 * N[7]!(u) + 0.3 * N[8]!(u)), skin = Math.max(-0.5, Math.min(want, gap_ / 2 - 1.9 * k + fine)), rim = cl(k * (1.6 + 3.1 * Math.max(0, Math.cos(Math.atan2(ny, nx) - side)) ** 0.8 + 1.3 * N[5]!(u) + 0.7 * N[6]!(u)), 2.2 * k, 5.4 * k) + fine;
      put(red, x - nx * 1.4, y - ny * 1.4, 1.4); put(red, x + nx * skin, y + ny * skin, 1.4); put(pale, x - nx, y - ny, 1); put(pale, x + nx * (skin + rim), y + ny * (skin + rim), 1);
      if (r() < step / 7) { const long = [0.9, 1.1, 1.4, 1.8, 2.6][Math.floor(r() * 5)]!, from = skin + rim - 0.7, h = [x + nx * from, y + ny * from]; let th = Math.atan2(ny, nx) + (r() - 0.5) * 2.8; const curl = r() - 0.5; for (let j = 0; j < 4; j++) { h.push(h[j * 2]! + (long / 4) * Math.cos(th), h[j * 2 + 1]! + (long / 4) * Math.sin(th)); th += curl; } hairs.push(h); }
    }
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; for (const [b, o] of [[red, R0], [pale, W0]] as const) { const a = o + i * 2, c = o + j * 2; b.t.push(a, a + 1, c + 1, a, c + 1, c); } }
  }
  for (const h of hairs) { const o = pale.v.length / 3; for (let j = 0; j < 5; j++) { const a = Math.max(0, j - 1), c = Math.min(4, j + 1), dx = h[c * 2]! - h[a * 2]!, dy = h[c * 2 + 1]! - h[a * 2 + 1]!, l = Math.hypot(dx, dy) || 1, w = 0.14 * (1 - 0.15 * j); put(pale, h[j * 2]! - (dy / l) * w, h[j * 2 + 1]! + (dx / l) * w, 0.9, 1); put(pale, h[j * 2]! + (dy / l) * w, h[j * 2 + 1]! - (dx / l) * w, 0.9, 1); } for (let j = 0; j < 4; j++) pale.t.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2, o + j * 2 + 3, o + j * 2 + 2); }
  yield s.body(pale.v, pale.n, pale.t, { color: FIBER, grain: 0.3, edge: { w: 1, color: WHITE } }, undefined, pale.rim);
  yield s.body(red.v, red.n, red.t, { color: lit, ink: '#000000' }, red.uv);
}
