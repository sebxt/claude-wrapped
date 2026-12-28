import { cl, out, p } from '../fit';
import { Scene } from './scene';
import { bounds, grown, moved, type Shape } from './shape';
import { drop, fall, near, Sheet, type Paper, type Piece } from './sheet';
import { block, broken, digits, fit, fromRight, row, seenAs, wide, type Letter, type Type } from './type';

const INK = '#1D1A17', RED = '#A51C0A', RIM = '#E2836C', X = 21.8, R = 381.5, NUM = 191.5, END = 684, EM = 46, LEAD = 41.6, NEED = 2.4, WISH = 5;
/** The places of the wrong letters in a word: one that is extra, one that stands for another, two that have changed places; where a letter is missing, its twin when there is one, else the one that moved up into the gap. */
export function wrong(right: string[], w: string[]): Set<number> {
  const n = right.length, m = w.length, d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i && j ? 0 : i + j))), same = (i: number, j: number) => right[i] === w[j], swap = (i: number, j: number) => i > 1 && j > 1 && right[i - 1] === w[j - 2] && right[i - 2] === w[j - 1] && right[i - 1] !== right[i - 2];
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (same(i - 1, j - 1) ? 0 : 1.5), swap(i, j) ? d[i - 2]![j - 2]! + 1 : 1e9);
  const red = new Set<number>(); let i = n, j = m;
  while (i || j) {
    const v = d[i]![j]!; if (j && v === d[i]![j - 1]! + 1) { red.add(j - 1); j--; } else if (i && j && same(i - 1, j - 1) && v === d[i - 1]![j - 1]) { i--; j--; } else if (swap(i, j) && v === d[i - 2]![j - 2]! + 1) { red.add(j - 1).add(j - 2); i -= 2; j -= 2; }
    else if (i && v === d[i - 1]![j]! + 1) { const t = right[i - 1], twin = [j - 1, j].filter(q => q >= 0 && q < m && w[q] === t); for (const q of twin.length ? twin : [Math.min(j, m - 1)]) red.add(q); i--; } else { red.add(j - 1); i--; j--; }
  }
  return red;
}
interface Loose { /** larger by */ k: number; /** degrees */ a: number; /** off the line */ up: number }
/** a letter with its left edge at 0, and the row that is made of them */
interface Part { shape: Shape; w: number; side: Edges }
interface Line { o: { q: Part; x: number; red: boolean }[]; right: number; edge: Edges }
/** the outline as it is seen from two sides: for every half point of x (of y, when turn = 1) the least and the most of the other direction */
interface Edges { at: number; lo: number[]; hi: number[] }
function edges(s: Shape, turn: 0 | 1): Edges {
  const b = bounds(s); if (!s.length) return { at: 0, lo: [], hi: [] }; const at = Math.floor(b[turn] * 2), n = Math.floor(b[turn + 2]! * 2) - at + 1, lo = new Array<number>(n).fill(1e9), hi = new Array<number>(n).fill(-1e9);
  for (const r of s) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const [k, m] = r[i + turn]! < r[j + turn]! ? [i, j] : [j, i], u = r[k + turn]!, v = r[k + 1 - turn]!, du = r[m + turn]! - u, dv = r[m + 1 - turn]! - v;
    for (let q = Math.floor(u * 2); q <= Math.floor((u + du) * 2); q++) for (const e of [q, q + 1]) { const w = v + dv * (du > 1e-9 ? cl((e / 2 - u) / du) : e - q); lo[q - at] = Math.min(lo[q - at]!, w); hi[q - at] = Math.max(hi[q - at]!, w); }
  }
  return { at, lo, hi };
}
/** how far b must be moved, down or to the right, until it is so far away from a */
function apart(a: Edges, b: Edges, far: number): number {
  let m = -1e9; for (let d = Math.ceil(-far * 2); d <= far * 2; d++) { const c = Math.sqrt(far * far - (d * d) / 4), to = Math.min(a.at + a.hi.length, b.at + b.lo.length - d); for (let q = Math.max(a.at, b.at - d); q < to; q++) m = Math.max(m, a.hi[q - a.at]! + c - b.lo[q + d - b.at]!); } return m;
}

/** The ways in which one word was spelled. The right one first; then the wrong ones come, one row after the other, faster and faster, and the number counts every new way with a digit of paper. A wrong letter is red, larger, and comes off the sheet. */
export class Spell extends Scene {
  static color = '#F4BE00'; static light = { az: 126, el: 34, sun: 4.15, color: '#FFFDF8', sky: '#FFFFFF', strength: 0.64 }; dur = 3.5;
  /** the side from which the last number comes: against the direction of the text */ private from = -340; private words: Piece[] = []; private rows: Piece[][] = []; private red: { rim: Piece; q: Piece; lift: (x: number, y: number) => number }[][] = []; /** the digits of the count: each lies there from one row to another */ private count: { q: Piece; from: number; to: number }[] = []; private land: number[] = [];
  protected *cut() {
    const b = this.beat, list = b.s!.map(w => [...w.normalize('NFC')]), n = list.length, s = new Sheet(Spell.color, Spell.light), say: Omit<Type, 'size'> = { weight: 1, x: X - 0.2 };
    // the sentence around the number
    const rtl = fromRight(b.a!); if (rtl) this.from = 340; const side: Partial<Type> = rtl ? { x: R + 0.2, by: 'right' } : {}, single = fit(seenAs(b.a!), R - X, 30, say), head = single < 22 ? broken(b.a!, R - X, 2, { ...say, size: 25 }) : { rows: [seenAs(b.a!)], size: single }, last = seenAs(b.c!), more = head.rows.length - 1, base = NUM + 19 * more, top = block(head.rows, { ...say, ...side, size: head.size, y: 66 + (19 - head.size * 1.1) * more }, 1.1), num: Type = { size: 175, x: X - 3.2, y: base, track: -0.045, air: 3.4, ...side }, end = digits(b.n ?? n, this.story.lang), free = X + wide(end, num) + 12, line = rtl ? X + R - Math.min(...top.map(l => l.box[0])) : Math.max(...top.map(l => l.box[2])), rest = Math.max(fit(last, R - free, 31, say), fit(last, Math.max(1, Math.min(R, line) - free), 40, say));
    this.words = [...s.letters(top, { color: INK, z: 0.4, thick: 0.9 }), ...s.letters(row(last, { ...say, ...side, size: rest, x: rtl ? X + R - free : free, y: base }), { color: INK, z: 0.6, thick: 1.1 })]; yield;
    for (let i = 1; i <= n; i++) { const at = row(i === n ? end : digits(i, this.story.lang), num), put = (l: typeof at, to: number) => { this.count.push({ q: s.cut(l.flatMap(q => q.shape), { color: INK, z: 2.8, warp: 3.5, seed: i }), from: i - 1, to }); }; if (i < n && at.length === 2) { if (i === 10) put(at.slice(0, 1), n - 2); put(at.slice(1), i - 1); } else put(at, i - 1); yield; }
    // the rows: set in the size of the design first, each on a line of its own; how far one has to stand below the other then says how large they can be
    const T = 0.008, AIR = EM * 0.043, HIGH = END - base, black = list.map(w => row(w.join(''), { size: EM, weight: 1, track: T, air: 0 })), bad = list.map((w, i) => { const at = black[i]!.map(l => l.i); return new Set([...wrong(list[0]!, w)].map(k => Math.max(...at.filter(a => a <= k), -1)).filter(k => k >= 0)); });
    let r = 12; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, many = (t: string) => [...t.normalize('NFC')].filter(c => !/\p{M}/u.test(c)).length > 1;
    const parts = new Map<string, Part>(), part = (key: string, make: () => Shape): Part => { let q = parts.get(key); if (!q) { const s = make(), b = bounds(s), shape = moved(s, -b[0], 0); parts.set(key, q = { shape, w: b[2] - b[0], side: edges(shape, 1) }); } return q; };
    const plain = (l: Letter) => part(l.sign, () => l.shape), loose = (t: string, v: Loose) => part(`${t} ${v.k} ${v.a} ${v.up}`, () => { const s = row(t, { size: EM, air: 0 })[0]?.shape ?? [], b = bounds(s), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; return moved(moved(s, -x, -y), 0, y * v.k + (v.k - 1) * EM * 0.1 + v.up, v.k, v.a); });
    const first = black.map((ls, i) => new Map(ls.filter(l => bad[i]!.has(l.i)).map(l => [l.i, many(l.sign) ? { k: 1, a: (i % 2 ? -1 : 1) * 1.2, up: 0 } : { k: [1.17, 1.2, 1.23, 1.25][Math.floor(rnd() * 4)]!, a: (rnd() < 0.5 ? -1 : 1) * (8.5 + rnd() * 5.5), up: -1.5 }] as const))), pose = first.map(q => new Map([...q].map(([k, v]) => [k, { ...v }] as const)));
    /** from left to right; a black letter keeps the typeface's own step, next to a red one the shapes decide */
    const set = (i: number): Line => {
      const o: Line['o'] = []; let x = 0, before: Part | null = null, last: Letter | null = null;
      for (const l of black[i]!) { const v = pose[i]!.get(l.i), q: Part = v ? loose(l.sign, v) : plain(l); if (!before) x = v ? -3 : 0; else if (v || o.at(-1)!.red) x += Math.max(before.w - (v ? 2 : 3), apart(before.side, q.side, AIR)); else x += l.box[0] - last!.box[0]; o.push({ q, x, red: !!v }); before = q; last = l; }
      const right = before ? x + before.w : 0; if (rtl) for (const e of o) e.x -= right; return { o, right, edge: edges(o.flatMap(e => moved(e.q.shape, e.x, 0)), 0) };
    };
    const rows = list.map((_, i) => set(i)), step = (i: number) => (i < 0 || i > n - 2 ? 0 : apart(rows[i]!.edge, rows[i + 1]!.edge, NEED)), grid = (lead: number) => { const size = Math.min(84, (EM * (R - X)) / Math.max(...rows.map(q => q.right)), HIGH / (1.17 + (lead / EM) * (n - 1))); return { size, down: Math.min(size * Math.max(1.12, lead / EM), (HIGH - size * 1.17) / (n - 1)) }; }; yield;
    // a red letter that is in the way of the rows above and below is turned, moved off the line or cut a little smaller; what still does not fit makes all rows smaller
    let lead = LEAD; for (let turn = 0; turn < 4; turn++) {
      const g = grid(lead), room = (g.down / g.size) * EM, over = (i: number) => { const o = step(i) - room; return 10 * Math.max(0, o) + 0.8 * Math.max(0, o + WISH); };
      for (let i = 0; i < n; i++) for (const [k, v] of pose[i]!) {
        if (over(i - 1) + over(i) < 0.01 || many(black[i]!.find(l => l.i === k)!.sign)) continue; const base = first[i]!.get(k)!, way = Math.sign(base.a); let best = Infinity, keep = base;
        const look = (q: Loose) => { Object.assign(v, q); rows[i] = set(i); const c = over(i - 1) + over(i) + 0.06 * Math.abs(q.a - base.a) + 0.12 * Math.abs(q.up - base.up) + (q.a * way < 0 ? 2 : 0) + 30 * (1 - q.k / base.k); if (c < best) { best = c; keep = q; } }; look(base);
        for (const f of [1, 0.95, 0.9, 0.86]) { for (const a of [8.5, 11.5, 14.5]) for (const up of [-5, -2.5, 0]) for (const to of [way, -way]) look({ k: base.k * f, a: to * a, up }); yield; } Object.assign(v, keep); rows[i] = set(i);
      }
      const most = Math.max(...rows.map((_, i) => step(i))); lead = Math.max(lead, most); if (turn && most <= room + 0.05) break;
    }
    const { size, down } = grid(lead), y0 = base + size * 1.17 + Math.max(0, HIGH - size * 1.17 - down * (n - 1)) * 0.3, z = size / EM, all = rows.map((q, i) => q.o.map(e => { const shape = moved(e.q.shape, (rtl ? R + 0.2 : X - 0.2) + e.x * z, y0 + i * down, z); return { shape, red: e.red, box: bounds(shape) }; })); yield;
    let c = 0; for (const letters of all) {
      this.rows.push(letters.filter(l => !l.red).map((l, i) => s.cut(l.shape, { color: INK, z: 0.4, thick: 1, warp: 0.8, seed: i }))); this.red.push(letters.filter(l => l.red).map(l => {
        // a wrong letter does not lie down: it holds on at one end and comes off the sheet at the other, down and to the right, where its shadow is long
        const [x0, y0, x1, y1] = l.box, [a, h] = [[0.35, 5.4], [0.62, 6.4], [0.8, 5], [0.5, 7]][c % 4] as [number, number], lift = (x: number, y: number) => h * Math.max(0, (a * (x - x0)) / (x1 - x0) + ((1 - a) * (y - y0)) / (y1 - y0)) ** 1.35, paper: Paper = { color: RED, z: 2.25, thick: 2.2, step: 5, lift, seed: c++ }; return { rim: s.cut(grown(l.shape, 0.42), { ...paper, color: RIM, z: 2 }), q: s.cut(l.shape, paper), lift };
      })); yield;
    }
    let at = 0.75; this.land = list.map((_, i) => { if (i) at += i === n - 1 ? 0.375 : i === 1 ? 0.5 : i < 4 ? 0.25 : Math.min(0.125, 0.875 / Math.max(1, n - 5)); return at; }); this.dur = at + 0.5; return s;
  }
  protected move(t: number) {
    this.words.forEach((q, i) => drop(q, t, 0.02 + i * 0.009, 0.26, 100, { rot: i % 2 ? 9 : -9 })); const n = this.land.length;
    this.land.forEach((T, r) => {
      const slow = r < 2 || r === n - 1; this.rows[r]!.forEach((q, i) => drop(q, t, T - (slow ? 0.36 : 0.28) + i * (slow ? 0.01 : 0.006), 0.2, 70, { rot: i % 2 ? 7 : -7 }));
      // the wrong letter tumbles in and hits the row late; its loose end slaps down after it
      this.red[r]!.forEach(({ rim, q, lift }, i) => { const a = T - 0.17 + i * 0.03, e = p(t, a, 0.17); if (t < a) { rim.hide(); q.hide(); return; } const s = (r + i) % 2 ? -1 : 1, h = 150 * (1 - fall(e, 1.6)), flap = 2.6 * (1 - out(p(t, a + 0.15, 0.3), 2)), way = { x: 70 * s * (1 - e), y: -35 * (1 - e), h, rot: -s * 95 * (1 - e) ** 1.3, scl: near(h, 400) }, bend = flap > 1e-3 ? (c: Float32Array) => { c[2]! += lift(c[0]!, c[1]!) * flap; } : undefined; for (const o of [rim, q]) o.around(q.cx, q.cy).set(way, bend); });
    });
    // the count: each number falls on the one before it, which is gone as soon as the new one is over it, so that two numbers are never seen on each other
    this.count.forEach(({ q, from, to }) => { const last = from === n - 1, T = this.land[from]!, dur = last ? 0.17 : 0.07, end = last ? 1e9 : this.land[to + 1]! - (to === n - 2 ? 0.09 : 0.07); if (t < T - dur || t >= end) { q.hide(); return; } const e = p(t, T - dur, dur), k = 1 - fall(e, 1.6), h = (last ? 170 : 50) * k; q.set({ x: last ? this.from * (1 - e) ** 2 : 0, h, rot: -5 * k, scl: near(h, 400) }); });
  }
}

