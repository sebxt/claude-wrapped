import { cl, p, smooth } from '../fit';
import { high, pile, type Slip } from './pile';
import { Scene } from './scene';
import { bounds, gap, moved, type Shape } from './shape';
import { DAY, drop, fall, Sheet, type Piece } from './sheet';
import { block, broken, digits, fit, row, seenAs, type Letter, type Type } from './type';

const INK = '#1D1A17', CREAM = '#FFF6E6', D = 180 / Math.PI;
/** paper and ink of the slips, and how many of a hundred are cut from each: in the pile, and close to the number, where the white digits need a strong color behind them */
const PAPERS: [paper: string, ink: string][] = [['#F4502E', CREAM], ['#F4502E', INK], ['#E2613A', INK], ['#FFC83D', INK], ['#F7F0E3', INK], ['#2454D6', CREAM], ['#1D2F86', '#FFC83D']];
const MOOD = { hot: { first: 0, all: [27, 13, 14, 23, 12, 8, 3], near: [0, 62, 38, 0, 0, 0, 0] }, warm: { first: 3, all: [8, 4, 20, 34, 22, 9, 3], near: [0, 20, 80, 0, 0, 0, 0] } };
/** there are never more slips than this: the page is full */
const MOST = 1300;
/** our eye is so high above the table; everything is thrown from below, from us, toward a point above the page: so nothing flies across the sentence */
const EYE = 550, CX = 201, CY = -100, HIT = 3.25, LAST = 4.45;
/** a smooth way through points, at rest at the last one */
function curve(T: number[], P: [number, number][]) {
  const n = T.length, h = T.slice(1).map((t, i) => t - T[i]!), one = (y: number[]) => {
    const a = new Array<number>(n).fill(0), b = new Array<number>(n).fill(1), c = new Array<number>(n).fill(0), d = new Array<number>(n).fill(0), v = h.map((q, i) => (y[i + 1]! - y[i]!) / q); for (let i = 1; i < n - 1; i++) { a[i] = h[i - 1]!; b[i] = 2 * (h[i - 1]! + h[i]!); c[i] = h[i]!; d[i] = 6 * (v[i]! - v[i - 1]!); } a[n - 1] = h[n - 2]!; b[n - 1] = 2 * h[n - 2]!; d[n - 1] = -6 * v[n - 2]!;
    for (let i = 1; i < n; i++) { const f = a[i]! / b[i - 1]!; b[i]! -= f * c[i - 1]!; d[i]! -= f * d[i - 1]!; } const m = new Array<number>(n).fill(0); for (let i = n - 1; i >= 0; i--) m[i] = (d[i]! - (i < n - 1 ? c[i]! * m[i + 1]! : 0)) / b[i]!;
    return (q: number) => { q = Math.min(1, q); let i = 0; while (i < n - 2 && q > T[i + 1]!) i++; const k = h[i]!, s = (T[i + 1]! - q) / k, t = (q - T[i]!) / k; return s * y[i]! + t * y[i + 1]! + (((s ** 3 - s) * m[i]! + (t ** 3 - t) * m[i + 1]!) * k * k) / 6; };
  }, x = one(P.map(q => q[0])), y = one(P.map(q => q[1])); return (q: number): [number, number] => [x(q), y(q)];
}

/** a slip is drawn as so many flat parts, one after the other, and is so thick */
const NU = 8, THICK = 0.6;
/** its corners are cut by hand: how far that moves the place f (0 to 1, along it), k (0 to 1, across it); o = 0 along it, 1 across it */
const skew = (j: number[], o: 0 | 1, f: number, k: number) => (1 - k) * ((1 - f) * j[o]! + f * j[2 + o]!) + k * ((1 - f) * j[4 + o]! + f * j[6 + o]!);
/** the heap: how high it is at every point of the page and of the 60 points around it */
const M = 60, W = 402 + 2 * M, H = 812 + 2 * M;
/** the points of the heap on which a slip lies, the places of the slip that lie there, and how high these are */
const AT = new Int32Array(6e4), F = new Float32Array(6e4), K = new Float32Array(6e4), Z = new Float32Array(6e4);
function bed({ x: X, y: Y, a, L, B, j }: Slip): Int32Array {
  const C = Math.cos(a), S = Math.sin(a), c = Math.abs(C) < 1e-3 ? 1e-3 : C, s = Math.abs(S) < 1e-3 ? 1e-3 : S, high = (L * Math.abs(S) + B * Math.abs(C)) / 2 + 2, l = (L / 2 + 2) / Math.abs(c), b = (B / 2 + 2) / Math.abs(s); let n = 0;
  for (let y = Math.max(0, Math.floor(Y + M - high)); y < Math.min(H, Y + M + high); y++) {
    const dy = y + 0.5 - M - Y, p = (-dy * S) / c, q = (dy * C) / s; for (let x = Math.max(0, Math.floor(Math.max(p - l, q - b) + X + M)); x < Math.min(W, Math.min(p + l, q + b) + X + M); x++) {
      const dx = x + 0.5 - M - X, u = (dx * C + dy * S) / L + 0.5, v = (dy * C - dx * S) / B + 0.5, f = u - skew(j, 0, u, v) / L, k = v - skew(j, 1, u, v) / B; if (Math.abs(f - 0.5) * L < L / 2 + 0.7 && Math.abs(k - 0.5) * B < B / 2 + 0.7) { AT[n] = y * W + x; F[n] = f; K[n++] = k; }
    }
  }
  return AT.subarray(0, n);
}
/** A slip comes to rest: it bends softly over what lies under it, just so high that it goes through nothing. From then on it belongs to the heap. Gives back the points of the heap on which it lies. */
function lay(q: Slip, heap: Float32Array, bend: number): Int32Array {
  const at = bed(q), m = at.length, need = new Array<number>(13).fill(-1e9), edge = (o: 0 | 1) => Array.from({ length: NU + 1 }, (_, i) => high(q, (i / NU - 0.5) * q.L + skew(q.j, 0, i / NU, o), (o - 0.5) * q.B + skew(q.j, 1, i / NU, o)));
  const drawn = () => { const a = edge(0), b = edge(1); for (let n = 0; n < m; n++) { const f = F[n]! * NU, k = K[n]!, i = f < 0 ? 0 : f >= NU ? NU - 1 : f | 0, t = f - i; Z[n] = (a[i]! + (a[i + 1]! - a[i]!) * t) * (1 - k) + (b[i]! + (b[i + 1]! - b[i]!) * t) * k; } };
  q.p = [0, 0, 0, 0, 0.12]; drawn(); for (let n = 0; n < m; n++) { const i = cl(Math.round(F[n]! * 12), 0, 12); need[i] = Math.max(need[i]!, heap[at[n]!]! + 0.12 - Z[n]!); }
  // a curve of the fourth degree through five places of the softest bend above all of that, and then up until it lies free everywhere
  const [a, b, c, d, e] = [0, 3, 6, 9, 12].map(i => need.reduce((s, h, o) => Math.max(s, h - bend * (((i - o) * q.L) / 12) ** 2), -1e9)) as [number, number, number, number, number];
  q.p = [(2 * (a - 4 * b + 6 * c - 4 * d + e)) / 3, (2 * (e - 2 * d + 2 * b - a)) / 3, (16 * (b + d) - 30 * c - a - e) / 6, (a - 8 * b + 8 * d - e) / 6, c]; drawn(); let up = -1e9; for (let n = 0; n < m; n++) up = Math.max(up, heap[at[n]!]! + 0.12 - Z[n]!); q.p[4]! += up; for (let n = 0; n < m; n++) heap[at[n]!] = Z[n]! + up + THICK; return at;
}
/** draws outlines, without the points that lie nearer than skip to the one before: a wide rim around all of them takes long */
const trace = (g: CanvasRenderingContext2D, s: Shape, skip = 0) => { for (const r of s) { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) if (!i || Math.hypot(r[i]! - x, r[i + 1]! - y) > skip) { x = r[i]!; y = r[i + 1]!; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); } };
/** the points of the heap that these shapes cover, each with so wide a rim around it (8 points at most) */
function covered(...on: [Shape, number][]): Uint8Array { const [, y0, , y1] = bounds(on.flatMap(q => q[0])), top = Math.floor(y0 + M - 10), c = document.createElement('canvas'); c.width = W; c.height = Math.ceil(y1 + M + 10) - top; const g = c.getContext('2d', { willReadFrequently: true })!; g.translate(M, M - top); g.lineJoin = 'round'; for (const [s, rim] of on) { g.beginPath(); trace(g, s); g.fill('evenodd'); if (rim) { g.lineWidth = 2 * rim; g.beginPath(); trace(g, s, rim / 3); g.stroke(); } } const d = g.getImageData(0, 0, W, c.height).data, o = new Uint8Array(W * H); for (let i = 0; i < d.length / 4; i++) o[top * W + i] = +(d[i * 4 + 3]! > 127); return o; }
/** does a slip lie on one of these letters, or nearer to it than 9 points? */
const near = ({ x, y, a, L, B }: Slip, words: Letter[]) => { const c = Math.cos(a) / 2, s = Math.sin(a) / 2, r = [[-L, -B], [L, -B], [L, B], [-L, B]].flatMap(([u, v]) => [x + u! * c - v! * s, y + u! * s + v! * c]), [x0, y0, x1, y1] = bounds([r]); return words.some(({ box: b, shape }) => b[0] < x1 + 9 && b[2] > x0 - 9 && b[1] < y1 + 9 && b[3] > y0 - 9 && gap([r], shape, 9) < 9); };
/** The last two slips lie beside the number: each as near to its place as it can without a touch of what is there already (full). It gives way down and toward the edge of the page (side: -1 left, 1 right); one for which there is no room is cut a little smaller. */
function* beside(q: Slip, side: -1 | 1, full: Uint8Array): Generator<void, Slip> {
  for (let k = 1; ; k *= 0.92) {
    const L = q.L * k, B = q.B * k, half = (L * Math.cos(q.a) + B * Math.abs(Math.sin(q.a))) / 2, o = { ...q, L, B, x: cl(q.x, 6 + half, 396 - half) }, at = bed(o), some = at.filter((_, i) => i % 9 === 0), free = (by: number) => some.every(c => !full[c + by]) && at.every(c => !full[c + by]), room = side < 0 ? o.x - half - 6 : 396 - half - o.x; let least = Infinity, out = 0, down = 0;
    for (let y = 0; y <= 60; y += 2) for (let x = 0; x <= room; x += 2) { const far = x + y * 1.3; if (far < least && free(side * x + y * W)) { least = far; out = x; down = y; } } yield; if (least < Infinity || k < 0.3) return { ...o, x: o.x + side * out, y: o.y + down };
  }
}

/** A word, once for each time: one slip falls on the empty sheet. Another one. Another one. Then all of them, thrown past our eyes, until the page is full; the number hits the pile, and a last single slip sails past, large, close to our eyes, and settles on it. */
export class Word extends Scene {
  static color = '#8CC4F5'; static light = DAY; dur = 4.6;
  private words: Piece[] = []; private times: Piece[] = []; private number: Piece[] = []; private fly: { q: Piece; T: number; D: number; spin: number; f: number; ph: number; amp: number; pitch: number; sw: number; ax: number; far: number; was: number }[] = []; private way!: (q: number) => [number, number];
  protected *cut() {
    const b = this.beat, s = new Sheet(Word.color), n = Math.max(1, Math.min(MOST, b.n!)), mood = MOOD[b.mood ?? 'hot'], say: Omit<Type, 'size'> = { weight: 1, by: 'middle', x: 201, track: -0.014, air: 1.15 }; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, uni = (a: number, c: number) => a + (c - a) * rnd();
    // the sentence and the number
    const t = broken(b.a!, 366, 2, { ...say, size: 52 }), lead = 1.3 - (0.3 * t.size) / 52, big = digits(b.n!, this.story.lang), num: Omit<Type, 'size'> = { track: -0.045, air: 3, by: 'middle', x: 201 }, size = fit(big, 370, 184, num), top = block(t.rows, { ...say, size: t.size, y: t.rows.length > 1 ? 158 - lead * t.size : 132 }, lead), digitsAt = row(big, { ...num, size, y: 333 - (184 - size) * 0.3 }), last = seenAs(b.c!), low = fit(last, 300, 52, say), end = row(last, { ...say, size: low, y: 421 - (184 - size) * 0.12 }), flat = (l: Letter[]) => l.flatMap(q => q.shape); yield;
    // the word as it was written, form by form, printed once each; the last slip flies close to our eyes, so its word is printed finer
    const forms = (b.f?.length ? b.f : [[b.w!, n] as [string, number]]).slice(0, 12), main = Math.max(0, forms.findIndex(f => f[0] === b.w)), all = forms.reduce((a, f) => a + f[1], 0), many = forms.map(f => (b.n! <= MOST ? f[1] : Math.max(1, Math.round((f[1] / all) * MOST)))), SZ = 13, slipOf = forms.map(([f]) => { const l = row(seenAs(f), { size: SZ, weight: 1, track: 0.004, air: 0.2 }), x = l.length ? bounds(flat(l)) : [0, 0, 10, 0]; return { l, w: x[2]! + 9.2, caps: f.toUpperCase() === f && f.toLowerCase() !== f }; }), mean = slipOf.reduce((a, f, i) => a + f.w * many[i]!, 0) / many.reduce((a, c) => a + c, 0), k = cl((MOST / n) ** 0.28, 1, 2.6) * cl(Math.sqrt(58 / mean), 0.72, 1);
    const fine = [...slipOf.map(() => 4 * k), 12], areas = [...slipOf, slipOf[main]!].map((f, i) => ({ f, K: Math.min(fine[i]!, 2000 / f.w) })), wide = Math.max(512, ...areas.map(a => Math.ceil(a.f.w * a.K) + 8)); let x = 0, y = 0, line = 0; const spots = areas.map(({ f, K }) => { const w = Math.ceil(f.w * K) + 8, h = Math.ceil(17 * K) + 8; if (x + w > wide) { x = 0; y += line; line = 0; } const at = { x: x + 4, y: y + 4, w: f.w * K, h: 17 * K }; x += w; line = Math.max(line, h); return at; });
    const c = document.createElement('canvas'); c.width = wide; c.height = y + line; const g = c.getContext('2d')!; areas.forEach(({ f, K }, i) => { const at = spots[i]!; g.setTransform(K, 0, 0, K, at.x + 4.6 * K, at.y + ((17 + SZ * (f.caps ? 0.66 : 0.58)) / 2) * K); g.beginPath(); for (const l of f.l) trace(g, l.shape); g.fill('evenodd'); }); s.print(c); yield;
    // one slip for each time, in no order; the last two fall beside the number
    let rest = n - many.reduce((a, q) => a + q, 0); many[0]! += rest; for (let i = 0; many[0]! < 0 && i < 12; i++) { rest = Math.min(many[i + 1] ?? 0, -many[0]!); many[i + 1]! -= rest; many[0]! += rest; } const order = many.flatMap((m, i) => new Array<number>(Math.max(0, m)).fill(i)); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
    const over = Math.min(2, Math.floor(n / 6)), under = order.slice(0, n - over), tops = order.slice(n - over); if (over) { const i = under.indexOf(main); if (i >= 0) { under[i] = tops[over - 1]!; tops[over - 1] = main; } }
    const pick = (near: number) => { let r = rnd() * 100; for (let i = 0; i < 7; i++) { r -= mood.all[i]! * (1 - near) + mood.near[i]! * near; if (r < 0) return i; } return 2; }, { slips } = yield* pile({ words: flat(top), last: flat(end), num: flat(digitsAt), long: under.map(i => slipOf[i]!.w * k), k, color: pick, rnd }); const figure = flat(digitsAt), ink = covered([figure, 1]), heap = new Float32Array(W * H), held: boolean[] = [], bend = 0.01 / k; yield;
    // one that lies too near to the words gives way, down if it can
    const words = [...top, ...end]; for (const q of slips) if (near(q, words)) for (let r = 2; r < 60; r += 2) { const o = [2, 1, 3, 0, 4, 7, 5, 6].map(e => ({ ...q, x: q.x + r * Math.cos((e * Math.PI) / 4), y: q.y + r * Math.sin((e * Math.PI) / 4) })).find(o => !near(o, words)); if (o) { q.x = o.x; q.y = o.y; break; } } yield;
    // and no white paper and no white letters lie at the white digits, or the two would run into each other
    for (const q of slips) if ([0, 4, 5].includes(q.color) && near(q, digitsAt)) q.color = pick(1); yield;
    let work = 0; for (const [i, q] of slips.entries()) { q.form = under[i]!; held.push(lay(q, heap, bend).some(c => ink[c])); if ((work += q.L * q.B) > 2e4) { work = 0; yield; } } let most = 0, sum = 0, area = 0; for (let i = 0; i < ink.length; i++) if (ink[i]) { most = Math.max(most, heap[i]!); sum += heap[i]!; area++; } yield;
    // the number lies over everything that is under it; the last two keep clear of it and of its shadow: the one before the last lies at its right end, the last one at the foot of its first digit
    const z = most + 4, far = (z + 3 - sum / area) / Math.tan(DAY.el / D), full = covered([flat(end), 8], [figure, 3], ...[0.25, 0.5, 0.75, 1].map((q): [Shape, number] => [moved(figure, -Math.cos(DAY.az / D) * far * q, Math.sin(DAY.az / D) * far * q), 0])), nb = bounds(figure), kt = Math.min(k, 1.9), foot = digitsAt[0]!.box[3]; yield;
    for (const [i, f] of tops.entries()) {
      const last = i === over - 1, L = slipOf[f]!.w * kt, q: Slip = { x: last ? Math.max(6 + L * 0.36, nb[0] + 8) : Math.min(396 - L * 0.36, nb[2] - 20), y: foot - (last ? 8 : 5) + 13 * cl((L - 60) / 70), a: last ? -0.36 : 0.27, L, B: 17 * kt, p: [0, 0, 0, 0, z], r: 0.04, e: [2.2 * kt, 3.4 * kt], j: Array.from({ length: 8 }, () => uni(-1, 1)), color: last ? (b.mood === 'warm' ? 0 : 5) : 3, form: last ? slipOf.length : f };
      const o = yield* beside(q, last ? -1 : 1, full); slips.push(o); for (const c of lay(o, heap, bend)) full[c] = 1; yield;
    }
    // the first ones, each alone: they lie at the very bottom, in the open, and apart from each other
    const first: number[] = []; for (const [gap, any] of [[120, 0], [70, 0], [120, 1], [40, 1]]) for (let i = 0; i < Math.min(140, over ? slips.length - over : slips.length) && first.length < Math.min(6, slips.length / 3); i++) { const q = slips[i]!; if (!first.includes(i) && (any || under[i] === main) && q.x > 60 && q.x < 342 && q.y > 440 && q.y < 690 && first.every(o => Math.hypot(slips[o]!.x - q.x, slips[o]!.y - q.y) > gap!)) { first.push(i); q.color = mood.first; } }
    this.words = s.letters(top, { color: INK, z: 0.6, thick: 1.1 }); this.times = s.letters(end, { color: INK, z: 0.6, thick: 1.1 }); this.number = s.letters(digitsAt, { color: '#FFFFFF', z, warp: 5, thick: 3 }); yield;
    const m = slips.length; for (const [i, q] of slips.entries()) { const piece = this.slip(s, q, spots[q.form]!, c); this.fly.push({ q: piece, T: 1.5 + 1.52 * cl(i / Math.max(1, m - 3)) ** 0.56, D: uni(0.42, 0.62), spin: uni(-150, 150), f: uni(1.2, 2.6), ph: uni(0, 6.28), amp: uni(25, 70), pitch: uni(-35, 35), sw: uni(8, 30), ax: q.a * D, far: held[i] ? 0 : Math.hypot(Math.max(0, nb[0] - q.x, q.x - nb[2]), Math.max(0, nb[1] - q.y, q.y - nb[3])) / 100, was: -1 }); if (i % 20 === 19) yield; }
    if (over) { const f = this.fly; if (over > 1) f[m - 2]!.T = HIT + 0.36; f[m - 1]!.T = LAST; f[m - 1]!.D = 1; const e = slips[m - 1]!; this.way = curve([0, 0.26, 0.54, 0.8, 1], [[330, 900], [100, 725], [275, 595], [100, Math.max(435, e.y + 60)], [e.x, e.y]]); }
    first.forEach((i, q) => { const f = this.fly[i]!; f.T = [0.75, 1, 1.22, 1.36, 1.45, 1.52][q]!; f.D = 0.5; f.spin *= 0.35; f.amp = 16; f.pitch *= 0.3; }); return s;
  }
  private slip(s: Sheet, q: Slip, at: { x: number; y: number; w: number; h: number }, c: HTMLCanvasElement): Piece {
    const C = Math.cos(q.a), S = Math.sin(q.a), v: number[] = [], n: number[] = [], uv: number[] = [], rim: number[] = [], t: number[] = [], [paper, ink] = PAPERS[q.color]!;
    const put = (i: number, k: number, up: number, side?: [number, number]) => {
      const f = i / NU, u = (f - 0.5) * q.L + skew(q.j, 0, f, k), w = (k - 0.5) * q.B + skew(q.j, 1, f, k), z = high(q, u, w), dz = (high(q, u + 0.4, w) - high(q, u - 0.4, w)) / 0.8;
      v.push(q.x + u * C - w * S, q.y + u * S + w * C, 0.4 + z + up); if (side) n.push(side[0] * C - side[1] * S, side[0] * S + side[1] * C, 0); else { const l = Math.hypot(dz, q.r, 1); n.push((-dz * C + q.r * S) / l, (-dz * S - q.r * C) / l, 1 / l); }
      uv.push(side ? 0 : (at.x + f * at.w) / c.width, side ? 0 : (at.y + k * at.h) / c.height); rim.push(side ? 1 : 0); return v.length / 3 - 1;
    };
    for (let i = 0; i <= NU; i++) { put(i, 0, THICK); put(i, 1, THICK); } for (let i = 0; i < NU; i++) { const a = i * 2; t.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    const wall = (i: number, k: number, i2: number, k2: number, side: [number, number]) => { const a = put(i, k, 0, side), b = put(i2, k2, 0, side), d = put(i2, k2, THICK, side), e = put(i, k, THICK, side); t.push(a, b, d, a, d, e); };
    for (let i = 0; i < NU; i++) { wall(i, 0, i + 1, 0, [0, -1]); wall(i + 1, 1, i, 1, [0, 1]); } wall(NU, 0, NU, 1, [1, 0]); wall(0, 1, 0, 0, [-1, 0]);
    return s.body(v, n, t, { color: paper, ink, edge: { w: 0, color: paper } }, uv, rim).around(q.x, q.y);
  }
  protected move(t: number) {
    this.words.forEach((q, i) => drop(q, t, 0.02 + i * 0.011, 0.28, 100, { rot: i % 2 ? 10 : -10 })); const m = this.fly.length;
    this.fly.forEach((f, i) => {
      const q = (t - f.T + f.D) / f.D; if (q <= 0) { if (f.was !== 0) { f.q.hide(); f.was = 0; } return; } if (i === m - 1 && f.D === 1 && q < 1) { this.leaf(f.q, q, f.ax); f.was = 1; return; }
      // the blow of the number runs through the pile: what lies around it jumps, what lies under it is held
      let hop = 0; if (t > HIT && t < HIT + 0.5 && f.T < HIT) { const w = cl((t - HIT - f.far * 0.04) / 0.26); hop = 40 * cl(f.far / 0.25) * Math.exp(-f.far / 1.5) * 4 * w * (1 - w); } if (q >= 1 && hop < 0.01) { if (f.was !== 2) { f.q.set(); f.was = 2; } return; } f.was = 1;
      // thrown hard, braked by the air, the last bit it only sinks and rocks
      const K = cl(1 - q), fl = Math.sin(f.ph + f.f * 6.283 * (1 - K)) * Math.min(1, K * 2.2), h = 410 * (0.8 * K ** 2.6 + 0.2 * K) + hop + 10 * Math.min(1, K * 6), u = EYE / Math.max(80, EYE - h), [ox, oy] = q < 1 ? [CX, CY] : [200, 280], a = f.ax / D, x = f.q.cx - Math.sin(a) * fl * f.sw, y = f.q.cy + Math.cos(a) * fl * f.sw;
      f.q.set({ x: ox + (x - ox) * u - f.q.cx, y: oy + (y - oy) * u - f.q.cy, h, rot: f.spin * K ** 1.3, tx: f.amp * fl + hop * 0.34 * Math.sin(i), ty: f.pitch * fl, axis: f.ax, scl: u });
    });
    // the number: one blow, no soft landing
    const k = 1 - fall(p(t, HIT - 0.26, 0.26), 1.7), h = 340 * k, u = EYE / (EYE - h), mid = (this.number.length - 1) / 2; this.number.forEach((q, i) => { if (t < HIT - 0.26) q.hide(); else q.set({ x: (q.cx - CX) * (u - 1), y: (q.cy - CY) * (u - 1), h, scl: u, rot: -(i - mid) * 5 * k }); });
    this.times.forEach((q, i) => drop(q, t, HIT + 0.14 + i * 0.016, 0.26, 90, { rot: i % 2 ? 9 : -9 }));
  }
  /** the last one: alone and close to our eyes, three times as large, it sails from side to side like a leaf, its outer end up where it turns; in the last third it sinks and settles */
  private leaf(o: Piece, q: number, axis: number) {
    const { way } = this, [x, y] = way(q), v = (way(q + 0.01)[0] - way(q - 0.01)[0]) / 2, a = (way(q + 0.05)[0] - 2 * x + way(q - 0.05)[0]) / 0.25, k = 1 - smooth((q - 0.6) / 0.4), u = 1 / (1 - (1 - 1 / (3.3 - 0.5 * Math.min(1, q / 0.6))) * k);
    o.set({ x: x - o.cx, y: y - o.cy, h: 115 * (1 - 1 / u), rot: -24 * Math.tanh(v / 7) * k, tx: 12 * Math.sin(9 * q + 1) * k, ty: -cl(0.32 * a, -34, 34) * k, axis, scl: u });
  }
}
