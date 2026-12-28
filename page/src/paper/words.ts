import { cl, out, p, smooth } from '../fit';
import { Scene } from './scene';
import { path, rect, type Ring, type Shape } from './shape';
import { bump, DAY, drop, lighter, mix, near, Sheet, slide, type Piece } from './sheet';
import { block, broken, digits, fit, parts, row, seenAs, SIGNS, wide, type Letter, type Type } from './type';

const D = Math.PI / 180, WHITE = '#FFFFFF', INK = '#1D1A17', SHELF = 697;
/** the sheets of the pile: white ones, and now and then one, two or three of clay */
export const IVORY = ['#F7F0E3', '#F3EADA', '#FBF6EC'], CLAY = ['#E2613A', '#DC5832'];
/** the papers of the books: the back, the letters on it, the second paper. Which of them a pile of so many books has, from the shelf up; higher piles begin again */
export const BACKS: [paper: string, ink: string, second: string][] = [['#1D1A17', WHITE, '#FFC83D'], ['#F7F0E3', INK, '#F4502E'], ['#F4502E', WHITE, '#1D2F86'], ['#17784A', WHITE, '#FFC83D'], ['#8CC4F5', INK, WHITE], ['#1D2F86', WHITE, '#8CC4F5'], ['#FFC83D', INK, '#F4502E']];
export const PILES = [[2], [2, 6], [2, 3, 6], [0, 2, 3, 6], [0, 1, 2, 3, 6], [0, 1, 2, 3, 4, 6], [0, 1, 2, 3, 4, 5, 6]];

/** A text in as few rows as its size lets it, at most `most`: a row less is worth a size that is a little smaller (by `save`), the rows are as even as possible, none ends with a short word that belongs to the next one, and the words of `whole` (the title of a book) stay together. Also for a text without spaces, and for one that runs from right to left. */
export function rows(text: string, width: number, most: number, o: Type, whole = '', save = 0.08): { rows: string[]; size: number } {
  const held = !!whole && text.includes(whole), raw = (held ? text.replace(whole, '\ue000') : text).trim(), plain = (q: string) => seenAs(q.replace('\ue000', whole).trim()), bits = parts(raw);
  const free = { ...o, size: 100, air: 0 }, seen = new Map<string, number>(), long = (t: string) => { let v = seen.get(t); if (v === undefined) seen.set(t, v = (wide(t, free) * o.size) / 100); return v; }; let best = [plain(raw)], score = Infinity;
  const go = (from: number, r: string[]) => {
    if (from === bits.length) { const l = r.map(long), size = Math.min(1, width / Math.max(...l)), mean = l.reduce((a, b) => a + b, 0) / l.length, s = 1 - size + r.length * save + l.reduce((q, v) => q + ((v - mean) / width) ** 2, 0) * 0.02 + (l.length > 1 && l[0]! < l.at(-1)! ? 0.0015 : 0) + r.slice(0, -1).filter(t => /(^|\s)(?!(?:you|me|us|it)$)\p{Ll}{1,4}$/u.test(t)).length * 0.01; if (s < score) { score = s; best = r; } return; }
    if (r.length === most) return; let t = ''; const all: [number, string][] = []; for (let e = from; e < bits.length; e++) { t += bits[e]!; const q = plain(t); if (all.length && long(q) > width * 2.2) break; all.push([e + 1, q]); } for (const [e, q] of r.length + 1 === most ? all.filter(q => q[0] === bits.length) : all) go(e, [...r, q]);
  };
  go(0, []); if (score === Infinity) return broken(text, width, most, o); const size = Math.min(...best.map(t => fit(t, width, o.size, o)));
  // a title that is too long for one row is broken after all
  if (held && size < o.size * 0.82) return rows(text, width, most, o, '', save); return { rows: best, size };
}
/** a rectangle with round corners */
export const round = (x: number, y: number, w: number, h: number, r: number, n = 5): Ring => [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]].flatMap(([a, b, t]) => Array.from({ length: n + 1 }, (_, i) => (t! + (i * 90) / n) * D).flatMap(q => [a! + r * Math.cos(q), b! + r * Math.sin(q)]));

/** a strip that is curved from its upper to its lower edge like the back of a book, with round corners: whole rows, so that the light runs evenly from end to end */
export function curved(s: Sheet, l: number, r: number, a: number, b: number, round: number, up: number, o: { color: string; z: number; thick: number }): Piece {
  const n = Math.round(cl((b - a) / 3, 7, 18)), v: number[] = [], m: number[] = [], rim: number[] = [], t: number[] = [], ys = Array.from({ length: n + 1 }, (_, i) => Math.sin(((i / n) * 2 - 1) * 1.45) / Math.sin(1.45)); const half = (b - a) / 2, mid = (a + b) / 2;
  const R = ys.map(q => { const y = mid + q * half, d = Math.max(0, round - Math.min(y - a, b - y)), c = round - Math.sqrt(Math.max(0, round * round - d * d)), k = Math.abs(q), g = ((up * 2.4 * k ** 1.4) / half) * Math.sign(q); return { y, x0: l + c, x1: r - c, z: o.z + up * (1 - k ** 2.4), n: [0, g / Math.hypot(g, 1), 1 / Math.hypot(g, 1)] }; });
  const put = (x: number, y: number, z: number, d: number[], e: number) => { v.push(x, y, z); m.push(...d); rim.push(e); return v.length / 3 - 1; }, wall = (x: number, y: number, z: number, X: number, Y: number, Z: number, d: number[]) => { const c = put(x, y, z, d, 1), e = put(X, Y, Z, d, 1), f = put(X, Y, Z + o.thick, d, 1), g = put(x, y, z + o.thick, d, 1); t.push(c, e, f, c, f, g); };
  for (const q of R) { put(q.x0, q.y, q.z + o.thick, q.n, 0); put(q.x1, q.y, q.z + o.thick, q.n, 0); } for (let i = 0; i < n; i++) t.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  for (let i = 0; i < n; i++) { const c = R[i]!, e = R[i + 1]!; wall(c.x0, c.y, c.z, e.x0, e.y, e.z, [-1, 0, 0]); wall(c.x1, c.y, c.z, e.x1, e.y, e.z, [1, 0, 0]); } const c = R[0]!, e = R[n]!; wall(c.x0, c.y, c.z, c.x1, c.y, c.z, [0, -1, 0]); wall(e.x0, e.y, e.z, e.x1, e.y, e.z, [0, 1, 0]);
  return s.body(v, m, t, { color: o.color, edge: { w: 0, color: lighter(o.color, 0.35) } }, undefined, rim);
}

/** One book, seen from its back. */
export interface Back { /** its middle, its upper edge, how wide and how thick it is */ x: number; y: number; w: number; h: number; look: [paper: string, ink: string, second: string]; /** the bands at both ends: how far from the end, how wide */ bands: [number, number][]; /** a small sign on both sides of the title, around 0, 0 */ sign?: Shape; at?: number; /** the title, set where it stands */ title: Letter[]; /** it lies on the shelf: its lower edge is hidden */ low?: boolean }
/** Two boards, a round back between them, bands, signs and letters that follow its curve. */
export function* bind(s: Sheet, { x, y, w, h, look: [paper, ink, second], bands, sign, at = 0, title, low }: Back): Generator<void, Piece[]> {
  const e = Math.min(h < 35 ? 1.1 : 1.9, h * 0.1), a = y + e, b = y + h - e, end = y + h + (low ? 3.5 : 0), up = 2.6 + h * 0.085, l = x - w / 2, r = x + w / 2, curve = (k: number) => (_: number, v: number) => up * k * (1 - Math.min(1, Math.abs((v - (a + b) / 2) / ((b - a) / 2))) ** 2.4), step = cl(h / 7, 1.2, 4.5), all: Piece[] = [];
  all.push(s.cut([round(l, y, w, end - y, Math.min(2.2, h * 0.25))], { color: paper === INK ? '#3A342D' : mix(paper, '#000000', 0.38), z: 1.2, thick: 1.2 })); all.push(curved(s, l + 0.8, r - 0.8, a, b, Math.min(2.4, h * 0.25), up, { color: paper, z: 2.4, thick: 1.2 }));
  for (const [d, q] of bands) for (const v of [l + d, r - d - q]) all.push(curved(s, v, v + q, a, b, 0, up, { color: second, z: 3.5, thick: 0.8 })); yield;
  if (sign) for (const v of at ? [x - at, x + at] : [x]) all.push(s.cut(sign.map(q => Array.from(q, (c, i) => c + (i % 2 ? y + h / 2 : v))), { color: second, z: 3.8, thick: 0.7, lift: curve(1), step }));
  // the letters lie close on the back: their shadow stays on their own book
  for (const [i, q] of title.entries()) { if (i % 6 === 0) yield; all.push(s.cut(q.shape, { color: ink, z: 3.6 + up * 0.14, thick: 0.6, lift: curve(0.88), step })); } yield; return all;
}
const star = (n: number, r: number, k: number): Shape => [Array.from({ length: 4 * n }, (_, i) => { const q = i >> 1, a = (q * Math.PI) / n, l = q % 2 ? r * k : r; return i % 2 ? -l * Math.cos(a) : l * Math.sin(a); })];
export const SIGN = [star(4, 1, 0.34), path('M0 -1L.63 0L0 1L-.63 0Z'), star(5, 1, 0.42)];

/** so far a sheet lies under the next one */
const TUCK = 2.6;
/** One sheet of the pile, seen from its edge: a long strip with a soft bend at an end that sticks out. It flies in with its ends hanging, and never gets longer. */
class Leaf {
  /** the one that flies, and the one that lies: where the next sheet throws its thin shadow on it, it is darker */ private q: Piece; private still: Piece; private mid: number; private half: number; private y: number; readonly lean: number;
  constructor(s: Sheet, a: number, b: number, top: number, low: number, sag: [number, number], color: string, next?: { a: number; b: number; sag: [number, number] }) {
    this.q = this.strip(s, a, b, top, low, sag, color, true); this.still = this.strip(s, a, b, top, low, sag, color, false, next); this.mid = (a + b) / 2; this.half = (b - a) / 2; this.y = (this.q.top + this.q.bottom) / 2; this.lean = ((SHELF - this.q.bottom) / 320) ** 2;
  }
  private strip(s: Sheet, a: number, b: number, top: number, low: number, sag: [number, number], color: string, bends: boolean, next?: { a: number; b: number; sag: [number, number] }): Piece {
    const far = [0, 4, 8, 12.5, 17.5, 26], w = b - a, hang = (x: number, q: { a: number; b: number; sag: [number, number] }) => q.sag[0] * Math.max(0, 1 - (x - q.a) / 26) ** 2 + q.sag[1] * Math.max(0, 1 - (q.b - x) / 26) ** 2, places = (q: { a: number; b: number; sag: [number, number] }, all: boolean) => [...(all || q.sag[0] ? far : [0]).map(d => q.a + d), ...(all || q.sag[1] ? far : [0]).map(d => q.b - d)];
    const X = [...places({ a, b, sag }, bends), ...(bends ? [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => a + 26 + ((w - 52) * i) / 10) : []), ...(next ? [...places(next, false), next.a - 0.05, next.b + 0.05] : [])].filter(x => x >= a && x <= b).sort((q, r) => q - r).filter((x, i, l) => !i || x - l[i - 1]! > 0.02), d = X.map(x => hang(x, { a, b, sag })), n = X.length, v: number[] = [], m: number[] = [], rim: number[] = [], t: number[] = [], rise = 1.5 / (low - top), l = Math.hypot(rise, 1), tall = low - top;
    const put = (i: number, at: number, up: number, dark: number, side?: [number, number]) => { const y = top + at + d[i]!; v.push(X[i]!, y, 2 + rise * (y - top) + up); m.push(...(side ? [side[0], side[1], 0] : [0, -rise / l, 1 / l])); rim.push(dark); return v.length / 3 - 1; }, wall = (i: number, k: number, j: number, o: number, side: [number, number]) => { const c = put(i, k, 0, 1, side), e = put(j, o, 0, 1, side), f = put(j, o, 0.7, 1, side), g = put(i, k, 0.7, 1, side); t.push(c, e, f, c, f, g); };
    const R = next ? 4 : 2; for (let i = 0; i < n; i++) { const x = X[i]!, on = next && x >= next.a - 0.01 && x <= next.b + 0.01 ? 1 : 0, at = next ? cl(TUCK + 0.75 + hang(x, next) - d[i]!, 0.1, tall - 1) : 0; put(i, 0, 0.7, on); if (next) { put(i, at, 0.7, on); put(i, at + 0.7, 0.7, 0); } put(i, tall, 0.7, 0); if (i) for (let r = 1; r < R; r++) { const c = (i - 1) * R + r - 1, e = i * R + r - 1; t.push(c, e, e + 1, c, e + 1, c + 1); } }
    for (let i = 1; i < n; i++) { const u = (d[i]! - d[i - 1]!) / (X[i]! - X[i - 1]!), c = Math.hypot(u, 1); wall(i - 1, 0, i, 0, [u / c, -1 / c]); wall(i, tall, i - 1, tall, [-u / c, 1 / c]); } wall(0, tall, 0, 0, [-1, 0]); wall(n - 1, 0, n - 1, tall, [1, 0]);
    return s.body(v, m, t, { color, edge: { w: 0, color: next ? mix(color, '#2A3450', 0.2) : lighter(color, 0.35) } }, undefined, rim);
  }
  hide() { this.q.hide(); this.still.hide(); }
  lie(x: number) { this.q.hide(); this.still.set({ x }); }
  /** rot = how it is turned, sag = how far its ends hang (degrees, at the ends) */
  fly(x: number, y: number, h: number, rot: number, sag: number) {
    const { mid, half } = this, r = rot * D, s = Math.abs(sag) < 0.01 ? 1e-4 : sag * D; this.still.hide();
    this.q.set({}, c => { const u = (c[0]! - mid) / half, n = this.y - c[1]!, a = r - s * u, C = Math.cos(a), S = Math.sin(a), nx = c[3]!, ny = -c[4]!; c[0] = mid + x + (half * (Math.sin(r) - S)) / s - n * S; c[1] = this.y - (y + (half * (C - Math.cos(r))) / s + n * C); c[2]! += h; c[3] = nx * C - ny * S; c[4] = -(nx * S + ny * C); });
  }
}
/** when the first sheet lands, when the pile is there, when its very last sheet lands and the number falls, when the sentence about the book comes, when the first book lands */
const LEAD = 1.07, FIRST = 0.72, FULL = 2, LAST = 2.13, NEXT = 2.92, BOOK = 3.55;

/** So many words: under the sentence the sheets come, one, another one, and then they pour in until the pile sways. The number falls into its line. Then the sentence that names the book, and copies of it land beside the pile, thud, thud, until they are as high as the sheets. */
export class Words extends Scene {
  static color = '#2454D6'; static light = DAY; dur = 4.75;
  private lead: Piece[] = []; private tail: Piece[] = []; private below: Piece[] = []; private number: Piece[] = []; private shelf!: Piece; private leaves: Leaf[] = []; private when: number[] = []; private full = FULL; protected books: { all: Piece[]; at: number }[] = [];
  protected *cut() {
    const b = this.beat, s = new Sheet(Words.color), copies = Math.max(1, Math.min(100, Math.round(b.book?.[2] ?? 1))), big = digits(b.n!, this.story.lang), say: Omit<Type, 'size'> = { weight: SIGNS.test(b.a! + b.a2!) ? 0 : 1, by: 'middle', x: 201, track: -0.012, air: 0.5 }, num: Omit<Type, 'size'> = { track: -0.04, air: 2.2, by: 'middle', x: 201 }, most = fit(big, 370, 184, num); yield;
    // How large everything is. The piles are as high as the copies need; few copies do not get thicker than a book can be, and then the words are larger. a, c, a2 = the sentences in rows of one size.
    const HIGH = [130, 204, 258, 300, 328][copies - 1] ?? 338.8, need = (ts: number, size: number, r: number[]) => 60 + ts * (0.66 + 0.21 + 0.66 + 1.52 + 0.21 + LEAD * (r[0]! + r[1]! + r[2]! - 3)) + 9 + size * (0.66 + 0.165) + 7 + 28; type Set1 = { ts: number; size: number; high: number; r: string[][] }; let set: Set1 | null = null;
    for (const [k, size] of [[1, most], [1, most * 0.84], [0.88, most * 0.84], [0.8, most * 0.7]] as const) {
      const high = HIGH * k; let best: Set1 | null = null; for (let ts = 45; ts >= 14; ts -= ts > 30 ? 1.5 : 1) { const q = [rows(b.a!, 360, 3, { ...say, size: ts }), rows(b.c!, 340, 2, { ...say, size: ts }), rows(b.a2!, 360, 3, { ...say, size: ts }, b.book?.[0])], one = Math.min(...q.map(r => r.size)); if (need(one, size, q.map(r => r.rows.length)) <= SHELF - high + 0.5 && (!best || one > best.ts)) best = { ts: one, size, high, r: q.map(r => r.rows) }; yield; if (best && best.ts >= ts - 1.5) break; } if (best && (!set || best.ts > set.ts + 1)) set = best; if (set && set.ts >= 27) break;
    }
    const { ts, size, high, r } = set ?? { ts: 14, size: most * 0.6, high: HIGH * 0.75, r: [[b.a!], [b.c!], [b.a2!]] }, left = Math.max(0, SHELF - high - need(ts, size, r.map(q => q.length))), more = Math.min(copies === 1 ? 14 : 46, left * 0.4), H1 = high + more, air = left - more, L = LEAD * ts;
    const y0 = 60 + air * 0.22 + 0.66 * ts, yn = y0 + (r[0]!.length - 1) * L + 0.21 * ts + 9 + air * 0.12 + 0.66 * size, y1 = yn + 0.165 * size + 7 + air * 0.12 + 0.66 * ts, y2 = y1 + (r[1]!.length - 1) * L + 1.52 * ts + air * 0.24, small = { color: WHITE, z: 1, thick: 1.2 };
    this.lead = s.letters(block(r[0]!, { ...say, size: ts, y: y0 }, LEAD), small); yield; this.tail = s.letters(block(r[1]!, { ...say, size: ts, y: y1 }, LEAD), small); yield; this.below = s.letters(block(r[2]!, { ...say, size: ts, y: y2 }, LEAD), small); yield; this.number = s.letters(row(big, { ...num, size, y: yn }), { color: WHITE, z: 5, warp: 4 }); yield;
    this.shelf = s.cut([rect(-80, SHELF, 562, 43)], { color: '#1D2F86', z: 12 });
    yield* this.sheets(s, H1 * cl(b.n! / Math.max(1, (b.book?.[1] ?? 0) * copies) || 1, 0.946, 1.03)); yield* this.shelve(s, copies, H1, b.book?.[0] ?? '');
    this.dur = this.books.at(-1)!.at + 0.3; return s;
  }
  /** the pile on the left */
  private *sheets(s: Sheet, high: number): Generator<void> {
    let seed = 29; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, uni = (a: number, b: number) => a + (b - a) * rnd(), pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]!, normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()), hs: number[] = []; let sum = 0; while (sum < high - 3.2) { const h = pick([3, 3.4, 3.8, 3.8, 4.4]); hs.push(h); sum += h; }
    // the clay ones never come in a steady beat
    const n = hs.length, clay = new Set<number>(); for (let i = 2; i < n - 2; ) { const m = pick([1, 1, 1, 2, 2, 3]); for (let k = i; k < Math.min(n - 1, i + m); k++) clay.add(k); i += m + pick([2, 3, 4, 5, 6, 8]); } let y = SHELF;
    const all = hs.map((q, i) => {
      const h = (q * high) / sum, lean = 2.6 * Math.sin(i / 11 + 0.8) + 1.4 * Math.sin(i / 4.3), sag: [number, number] = [0, 0]; let a = 26 + lean + normal() * 1.7, b = 188 + lean + normal() * 1.7; if (i > 4 && rnd() < 0.13) { const o = uni(4, 8.5); a -= o; sag[0] = o * uni(0.12, 0.34); } if (i > 4 && rnd() < 0.13) { const o = uni(4, 8.5); b += o; sag[1] = o * uni(0.12, 0.34); } if (rnd() < 0.1) a += uni(3, 7); if (rnd() < 0.1) b -= uni(3, 7);
      const low = y + (i ? 0 : 3.5); y -= h; return { a, b, sag, low, top: y - (i === n - 1 ? 0 : TUCK), color: pick(clay.has(i) ? CLAY : IVORY) };
    }); for (const [i, q] of all.entries()) { this.leaves.push(new Leaf(s, q.a, q.b, q.top, q.low, q.sag, q.color, all[i + 1])); if (i % 6 === 5) yield; }
    this.full = FIRST + (FULL - FIRST) * cl(n / 84, 0.3, 1) ** 0.3; this.when = this.leaves.map((_, i) => FIRST + (this.full - FIRST) * (i / Math.max(1, n - 3)) ** 0.5);
  }
  /** the pile on the right: copies of one book, all of them alike but for their paper */
  protected *shelve(s: Sheet, n: number, high: number, title: string): Generator<void> {
    const h = high / n, w = 160, papers = PILES[Math.min(n, 7) - 1]!, o: Omit<Type, 'size'> = { track: -0.004, air: 0.45, by: 'middle' }, kind = [...title].reduce((a, t) => a + t.codePointAt(0)!, 0); let best = { rows: [] as string[], size: 0 }, bands: [number, number][] = [[9, 5], [18, 5]];
    // the title as large as the back lets it be: in one row, or in two or three on a thick book. A long title takes the room of the second band. Where it could not be read, the back stays empty.
    let worth = 0; for (const b of [[[9, 5], [18, 5]], [[8, 5]]] as [number, number][][]) { const free = w - 2 * (b.at(-1)![0] + b.at(-1)![1]) - 10; for (let k = 1; k <= (SIGNS.test(title) && [...title].length < 6 ? 1 : 4); k++) { const most = Math.min(44, (h * 0.83 - 2.5) / (0.95 * k)); if (most < 11.5) break; const q = rows(title, free, k, { ...o, size: most }, '', 0), v = q.size * 0.87 ** (k - 1) * (b.length > 1 ? 1 : 0.93); if (q.rows.length === k && v > worth && (q.size >= 11.5 || !worth)) { best = q; bands = b; worth = v; } yield; } }
    if (best.size < 11.5) best = { rows: [], size: 0 };
    const { size } = best, inner = w / 2 - bands.at(-1)![0] - bands.at(-1)![1], half = best.rows.length ? Math.max(...best.rows.map(t => wide(t, { ...o, size }))) / 2 : 0, free = inner - half, r = Math.min(10, h * 0.23, half ? free * 0.36 : 10), sign = r > (half ? 3 : 4.5) ? SIGN[kind % 3]!.map(q => Array.from(q, v => v * r)) : undefined, gap = Math.min(0.15, 1.5 / n), up = [0, -4, 3, -2, 3, -4, 4];
    for (let i = 0; i < n; i++) {
      const x = 297 + up[i % 7]! * (n > 14 ? 0.6 : 1), y = SHELF - (i + 1) * h, cy = y + h / 2, rowsAt = block(best.rows, { ...o, size, x, y: 0 }, 0.98), caps = rowsAt.length ? [Math.min(...rowsAt.map(q => q.box[1])), Math.max(...rowsAt.map(q => q.box[3]))] : [0, 0], base = (best.rows.length - 1) * 0.98 * size, mid = Math.max((base - 0.66 * size) / 2, (caps[0]! + caps[1]!) / 2 - h * 0.05), titleAt = block(best.rows, { ...o, size, x, y: cy - mid }, 0.98);
      const all = yield* bind(s, { x, y, w, h, look: BACKS[papers[i % papers.length]!]!, bands, sign, at: half ? half + free / 2 : 0, title: titleAt, low: !i }); for (const q of all) q.around(x, y + h / 2); this.books.push({ all, at: BOOK + i * gap });
    }
  }
  /** the higher the pile, the more it sways; it calms down when nothing more comes */
  private sway(t: number) { if (t < FIRST) return 0; const f = this.full; return 14 * smooth(p(t, FIRST + 0.3, f - FIRST - 0.3)) * Math.exp(-Math.max(0, t - f) / 0.3) * (1 - smooth(p(t, f + 0.7, 0.3))) * Math.sin(2 * Math.PI * 1.9 * (t - f)); }
  protected move(t: number) {
    const words = (q: Piece[], at: number, step: number, all: number, dur: number) => q.forEach((o, i) => drop(o, t, at + i * Math.min(step, all / q.length), dur, 100, { rot: i % 2 ? 10 : -10 }));
    words(this.lead, 0.02, 0.01, 0.4, 0.28); slide(this.shelf, t, 0.12, 0.5, { x: 482, h: 30 }); const w = this.sway(t), n = this.leaves.length, late = LAST - FULL + this.full;
    this.leaves.forEach((o, i) => {
      // the last two are one more sheet, a little behind the others
      const last = i >= n - 2, d = last ? 0.34 : 0.26 - 0.11 * Math.min(1, i / 20), q = p(t, (last ? late : this.when[i]!) - d, d); if (q <= 0) { o.hide(); return; } if (q >= 1) { o.lie(w * o.lean); return; } const e = out(q, 1.8), k = 1 - q * q;
      if (last) o.fly(-235 * (1 - e) + w * o.lean, 42 * k, 20 * k, 8 * (1 - q), 26 * (1 - q) * Math.cos(3 * q)); else o.fly(-235 * (1 - e) + w * o.lean, (34 + 2 * ((i * 7) % 5)) * k, 3 + 1.2 * (i % 14), (5 + ((i * 5) % 7)) * (1 - q), 26 * (1 - q) * Math.cos(3 * q));
    });
    this.number.forEach((q, i) => { const f = p(t, LAST + i * 0.035, 0.17); if (f <= 0) { q.hide(); return; } const h = 120 * (1 - f ** 1.7); q.set({ h, rot: (i % 2 ? 6 : -6) * (1 - f), scl: near(h, 600) }); });
    words(this.tail, LAST + 0.36, 0.012, 0.3, 0.26); words(this.below, NEXT, 0.0105, 0.46, 0.28);
    // thrown in from the right, it turns a little and lands flat
    this.books.forEach(({ all, at }, k) => { const q = p(t, at - 0.24, 0.24); for (const o of all) { if (q <= 0) o.hide(); else o.set({ x: 260 * (1 - out(q, 1.7)), y: -30 * (1 - q * q), h: 12 * (1 - q), rot: q < 1 ? (k % 2 ? -6 : 7) * (1 - q) : (k % 2 ? 0.8 : -0.8) * bump(t, at, 0.1) }); } });
  }
}
