import { cl, p, smooth } from '../fit';
import { Scene } from './scene';
import { drop, Sheet, type Piece } from './sheet';
import { digits, parts, row, seenAs, wide, type Letter, type Type } from './type';

type Dot = [number, number];
const RAD = Math.PI / 180, CX = 201, /** the hearts lie between x 8 and 394 and between y 26 and 700 */ EDGE = 193, TOP = 26, HIGH = 674, INK = '#1D1A17', REDS = ['#F04423', '#E93B1D', '#F4502E'];
/** a small heart is folded down the middle, and its wings stand up: then it is so wide; MID = its middle, from above */
const FOLD = 0.915, MID = 0.46, FOOT = 0.47;
const bez = (q: number[], n: number): Dot[] => Array.from({ length: n }, (_, i) => { const u = (i + 1) / n, v = 1 - u, a = v * v * v, b = 3 * u * v * v, c = 3 * u * u * v, d = u * u * u; return [a * q[0]! + b * q[2]! + c * q[4]! + d * q[6]!, a * q[1]! + b * q[3]! + c * q[5]! + d * q[7]!]; });
/** the right half of a small heart, 1 wide, from the notch over the lobe to the tip; fine = how many corners it has */
const half = (fine: number): Dot[] => [[0, 0.2], ...bez([0, 0.2, 0.055, 0.06, 0.155, 0, 0.265, 0], Math.max(2, Math.round(7 * fine))), ...bez([0.265, 0, 0.4, 0, 0.5, 0.1, 0.5, 0.255], Math.max(2, Math.round(7 * fine))), ...bez([0.5, 0.255, 0.5, 0.47, 0.24, 0.66, 0, 0.93], Math.max(3, Math.round(11 * fine)))];
/** The heart that stays free, its right half. The larger the hearts around it, the deeper is its notch and the straighter its lower half: else it would look round. tall = a little higher or lower than it would be */
const large = (w: number, wide: number, tall = 1): Dot[] => { const f = cl((w - 14) / 30), n = 0.17 + 0.08 * f, t = ((1.07 + 0.05 * f) * wide * tall) / 0.95; return ([[0, n], ...bez([0, n, 0.05, 0.05 + 0.05 * f, 0.15, 0, 0.262, 0], 40), ...bez([0.262, 0, 0.4, 0, 0.5, 0.11, 0.5, 0.275], 40), ...bez([0.5, 0.275, 0.5, 0.6 - 0.05 * f, 0.255 - 0.02 * f, 0.785 - 0.03 * f, 0, 0.95], 60)] as Dot[]).map(([x, y]) => [x * wide, y * t]); };
/** where the outline of the free heart crosses a row: from, to, from, to (the fold is x = 0) */
const crossed = (b: Dot[], y: number) => { const c: number[] = []; for (let j = 0; j + 1 < b.length; j++) { const [p, q] = [b[j]!, b[j + 1]!]; if (p[1] > y !== q[1] > y) c.push(p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1])); } c.sort((p, q) => p - q); if (c.length % 2) c.unshift(-1); return c; };

/** Two hearts of width 1 that lie dx beside each other touch when they are less than UNDER[100 dx] below each other. REACH = how far apart they are when they touch, for every direction from 0 to 90 degrees; ARM = from the middle of a heart to its edge, from -90 to 90 */
const UNDER: number[] = [], REACH: number[] = [], ARM: number[] = [];
function measure() {
  if (ARM.length) return; const h = half(2), side = h.reduce((a, q, i) => (q[0] > h[a]![0] ? i : a), 0), edge = (a: number, b: number) => Array.from({ length: Math.floor(FOLD * 100) + 1 }, (_, k) => { const x = (k * 0.005) / FOLD; for (let i = a; i < b; i++) { const [u, v] = h[i]!, [s, t] = h[i + 1]!; if (u !== s && x >= Math.min(u, s) - 1e-9 && x <= Math.max(u, s) + 1e-9) return v + ((t - v) * (x - u)) / (s - u); } return h[side]![1]; }), up = edge(0, side), low = edge(side, h.length - 1), N = up.length - 1;
  for (let k = 0; k <= 2 * N; k += 2) { let m = 0; for (let i = k - N; i <= N; i++) m = Math.max(m, low[Math.abs(i)]! - up[Math.abs(i - k)]!); UNDER.push(m); }
  for (let a = 0; a <= 90; a++) { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); let r = 1; while (r > 0.5 && r * s >= under(r * c)) r -= 0.004; REACH.push(r); }
  for (let a = -90; a <= 90; a++) { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); let r = 0; for (let i = 0; i + 1 < h.length; i++) { const x = h[i]![0] * FOLD, y = h[i]![1] - MID, u = h[i + 1]![0] * FOLD - x, v = h[i + 1]![1] - MID - y, k = u * s - v * c, q = -(x * s - y * c) / k; if (Math.abs(k) > 1e-9 && q > -1e-6 && q < 1 + 1e-6) r = Math.max(r, (x + u * q) * c + (y + v * q) * s); } ARM.push(r); }
}
const under = (dx: number) => { const k = Math.abs(dx) * 100, i = Math.floor(k); return i >= UNDER.length - 1 ? 0 : UNDER[i]! + (UNDER[i + 1]! - UNDER[i]!) * (k - i); };
/** half the width that a heart takes from a row that lies dy under or over it */
const beside = (dy: number) => { for (let k = UNDER.length - 1; k >= 0; k--) if (UNDER[k]! > Math.abs(dy)) return Math.min(FOLD, (k + 1) / 100); return 0; };
const reach = (dx: number, dy: number) => REACH[Math.round(Math.atan2(Math.abs(dy), Math.abs(dx)) / RAD)]!;

/** a line on which the middles of hearts lie; d = the length up to each corner */
interface Way { d: number[]; x: number[]; y: number[] }
/** the line that a small heart takes when it is led around the large one, always so far from its edge: from the notch over the lobe to a sharp tip. rough = steps for the width of a heart */
function* contour(w: number, wide: number, dist: number, rough: number, tall = 1): Generator<void, Way> {
  const b = large(w, wide, tall), q: Dot[] = [b[0]!], fine = Math.max(1.6, w / rough); let rest = 0; for (let i = 0; i + 1 < b.length; i++) { const [x, y] = b[i]!, [u, v] = b[i + 1]!, l = Math.hypot(u - x, v - y); let t = fine - rest; for (; t < l; t += fine) q.push([x + ((u - x) * t) / l, y + ((v - y) * t) / l]); rest = l - (t - fine); } q.push(b[b.length - 1]!);
  const N = q.length, M = 2 * N - 1, X = new Float64Array(M), Y = new Float64Array(M), span = Math.min(N - 1, Math.ceil((1.3 * w + 1.5 * dist) / fine) + 2); q.forEach(([x, y], i) => { X[N - 1 + i] = x; X[N - 1 - i] = -x; Y[N - 1 + i] = Y[N - 1 - i] = y; });
  const free = (x: number, y: number, i: number) => { let m = 1e9; for (let k = -span; k <= span; k++) { const j = (i + k + M) % M, dx = X[j]! - x, dy = Y[j]! - y, d = Math.hypot(dx, dy); if (d - 0.6 * w < m) m = Math.min(m, d - ARM[Math.round(Math.atan2(dy, Math.abs(dx)) / RAD) + 90]! * w); } return m; }, d = [0], px: number[] = [], py: number[] = [];
  const put = (x: number, y: number) => { const n = px.length; if (n) { const l = Math.hypot(x - px[n - 1]!, y - py[n - 1]!); if (l < 1e-6) return; d.push(d[n - 1]! + l); } px.push(x); py.push(y); };
  const lead = (x: number, y: number, u: number, v: number, i: number) => { let a = dist + 0.2 * w, b = a; while (free(x + u * b, y + v * b, i) < dist) if ((b += 0.12 * w) > a + 3 * w) return; a = Math.max(0, b - 0.12 * w); for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (free(x + u * m, y + v * m, i) < dist) a = m; else b = m; } if (x + u * b > -1e-6) put(x + u * b, y + v * b); };
  lead(0, q[0]![1], 0, -1, N - 1); for (let i = 1; i < N - 1; i++) { const dx = q[i + 1]![0] - q[i - 1]![0], dy = q[i + 1]![1] - q[i - 1]![1], l = Math.hypot(dx, dy); lead(q[i]![0], q[i]![1], dy / l, -dx / l, N - 1 + i); if (i % 30 === 0) yield; }
  const n = px.length, a = px[n - 4]!, e = px[n - 1]!; if (e > 1e-6) put(0, py[n - 1]! + ((py[n - 1]! - py[n - 4]!) * e) / Math.max(1e-6, a - e)); return { d, x: px, y: py };
}
const long = (q: Way) => q.d[q.d.length - 1]!;
/** the place after s points of the way; behind its end it goes straight on */
const place = (q: Way, s: number, j = 0): Dot => { while (j + 2 < q.d.length && q.d[j + 1]! < s) j++; const u = (s - q.d[j]!) / (q.d[j + 1]! - q.d[j]!); return [q.x[j]! + (q.x[j + 1]! - q.x[j]!) * u, q.y[j]! + (q.y[j + 1]! - q.y[j]!) * u]; };
/** hearts along the way, two neighbors always `gap` apart: k steps, or as many as there is room for. When the first one lies on the fold, the second one leaves room for its mirror picture. */
function walk(q: Way, w: number, gap: number, from: number, k = 1e4, end = 1e9): number[] {
  const o = [from]; let s = from, i = 0; while (o.length <= k) { while (i + 2 < q.d.length && q.d[i + 1]! < s) i++; const [x, y] = place(q, s, i), away = (t: number) => { const [u, v] = place(q, t, i); return Math.hypot(u - x, v - y) - reach(u - x, v - y) * w - gap; }; let a = s, b = s + 0.5 * w; while (away(b) < 0) { a = b; b += 0.15 * w; } for (let n = 0; n < 12; n++) { const m = (a + b) / 2; if (away(m) < 0) a = m; else b = m; } s = from === 0 && o.length === 1 ? Math.max(b, begin(q, w, gap)) : b; if (s > end + 1e-6) break; o.push(s); } return o;
}
const back = (q: Way): Way => { const L = long(q); return { d: q.d.map(v => L - v).reverse(), x: q.x.slice().reverse(), y: q.y.slice().reverse() }; };
/** the way up to where it leaves the page */
const upTo = (q: Way, most: number): Way | null => { const i = q.x.findIndex(x => x > most); if (i < 0) return q; if (i < 2) return null; const u = (most - q.x[i - 1]!) / (q.x[i]! - q.x[i - 1]!), y = q.y[i - 1]! + (q.y[i]! - q.y[i - 1]!) * u; return { d: [...q.d.slice(0, i), q.d[i - 1]! + (q.d[i]! - q.d[i - 1]!) * u], x: [...q.x.slice(0, i), most], y: [...q.y.slice(0, i), y] }; };

/** One line of hearts, its right half. on = a heart lies on the fold at its beginning, end = also at its end; else two lie beside the fold. */
interface Line { q: Way; closed: boolean; on: boolean; end: boolean; k: number; gap: number }
const begin = (q: Way, w: number, gap: number) => { const x = (FOLD * w + gap) / 2, i = Math.max(1, q.x.findIndex(v => v >= x)); return q.d[i - 1]! + (q.d[i]! - q.d[i - 1]!) * cl((x - q.x[i - 1]!) / (q.x[i]! - q.x[i - 1]! || 1)); };
/** the gap with which k steps end exactly at the end */
const even = (l: Line, w: number, k: number, g = 0.05 * w, turns = 6): { gap: number; s: number[] } => { let s: number[] = []; for (let i = 0; i < turns; i++) { const to = long(l.q) - (l.closed && !l.end ? begin(back(l.q), w, g) : 0); s = walk(l.q, w, g, l.on ? 0 : begin(l.q, w, g), k); const off = (s[k]! - to) / k; if (Math.abs(off) < 1e-5 * w) break; g -= off; } return { gap: g, s }; };
const held = (l: Line) => 2 * (l.k + 1) - +l.on - +(l.closed && l.end);

/** The hearts: how wide one is before it is folded, their middles (x from the fold of the page), and the free heart with how far down it begins */
interface Bed { w: number; high: number; free: Dot[]; at: Dot[] }
interface Loose { w: number; high: number; free: Dot[]; /** these stay */ ring: Dot[]; x: number[]; y: number[]; /** how much each one gives way */ fx: number[]; fy: number[] }

/** Up to 165 hearts: they lie around the free heart in one line, or in two, three, four, and every line is a heart again. What would be wider than the page is left out. */
function* lines(n: number): Generator<void, Bed> {
  const count = n < 36 ? 1 : n < 65 ? 2 : n < 111 ? 3 : 4, least = 0.02; let best: { w: number; wide: number; L: Line[]; bad: number } | null = null, w = Math.min(60, ([1330, 2330, 3260, 4350][count - 1]! / n) * 1.1), top = 0;
  for (let turn = 0; turn < 60 && w > 4; turn++, w *= 0.988) {
    if (best && w < top * 0.9) break; const air = 0.06 * w, tall = large(w, 2 * (EDGE - w * FOLD - air)).at(-1)![1] + (1 + 2.3 * 0.93 * (count - 1)) * w; if (tall > HIGH) continue; const end = EDGE - (w * FOLD) / 2, wide = 2 * (EDGE - w * FOLD - air), L: Line[] = [{ q: yield* contour(w, wide, air, 6), closed: true, on: true, end: true, k: 0, gap: 0 }];
    for (let i = 1; i < count; i++) { const q = yield* contour(w, wide, air + 0.93 * i * w, 6); for (const half of [upTo(q, end), upTo(back(q), end)]) if (half) L.push({ q: half, closed: false, on: true, end: true, k: 0, gap: 0 }); }
    const most = (l: Line) => { const s = walk(l.q, w, least * w, l.on ? 0 : begin(l.q, w, 0), 1e4, long(l.q) - (l.closed && !l.end ? begin(back(l.q), w, 0) : 0)); l.k = s.length - 1; return s; }; L.forEach(most); let sum = L.reduce((a, l) => a + held(l), 0); if (sum < n) continue;
    // an odd one: two hearts instead of one on the fold, at the tip of the only line or in the notch of the outermost
    if ((sum - n) % 2) { const l = L[Math.max(0, L.length - 2)]!; if (l.closed) l.end = false; else l.on = false; most(l); sum = L.reduce((a, l) => a + held(l), 0); if (sum < n) continue; } if (L.some(l => l.k < 1)) continue;
    // too many: they are taken out where the others have the least room between them then
    const room = (l: Line, k: number) => (even(l, w, k, 0.05 * w, 3).gap); L.forEach(l => (l.gap = room(l, l.k))); let ok = true; while (sum > n && ok) { let b: Line | null = null, g = 1e9; for (const l of L) if (l.k > 1) { const r = room(l, l.k - 1); if (r < g) { g = r; b = l; } } if (b) { b.k--; b.gap = g; sum -= 2; } else ok = false; } yield; if (!ok) continue;
    if (!top) top = w; const g = L.map(l => l.gap / w), bad = Math.max(...g) - Math.min(...g) + 2.2 * (1 - w / top) + Math.max(0, Math.max(...g) - 0.12); if (!best || bad < best.bad) best = { w, wide, L, bad };
  }
  const q = best!, at: Dot[] = [], of: number[] = []; w = q.w; q.L.forEach((l, i) => { for (const s of even(l, w, l.k, l.gap).s) { const [x, y] = place(l.q, s); at.push([x < 0.02 * w ? 0 : x, y]); of.push(i); } });
  const up = Math.min(...at.map(v => v[1])) - MID * w, high = Math.max(...at.map(v => v[1])) + FOOT * w - up, loose: Loose = { w, high, free: large(w, q.wide).map(([x, y]) => [x, y - up]), ring: [], x: [], y: [], fx: [], fy: [] };
  at.forEach(([x, y], i) => { if (!of[i]) loose.ring.push([x, y - up]); else { loose.x.push(x); loose.y.push(y - up); loose.fx.push(x ? 1 : 0); loose.fy.push(1); } }); return yield* settle(loose, 40, false);
}

/** One row of hearts from a to b, as they lie on the right half; m = how many in the whole row (when it crosses the fold) or on this side */
interface Row { y: number; a: number; b: number; fold: boolean; m: number }
/** More hearts: the first ones draw the free heart; the others lie in rows from the margins of the page to it, and every row is full from its first to its last place. */
function* rows(n: number): Generator<void, Bed> {
  type Plan = { w: number; free: Dot[]; ring: Dot[]; R: Row[]; bad: number }; let best: Plan | null = null, top = 0, w = Math.sqrt(212000 / n);
  for (let turn = 0; turn < 60; turn++, w *= 0.993) {
    if (best && w < top * 0.955) break; const air = 0.097 * w * Math.min(1, (20 / w) ** 0.4), hw = (w * FOLD) / 2, step = w * (FOLD + 0.03), side = Math.max(1, Math.round((EDGE - 2 * hw - air - 159) / step + 1)), wide = 2 * (EDGE - 2 * hw - air - (side - 1) * step), y0 = MID * w, y1 = HIGH - FOOT * w, count = Math.floor((y1 - y0) / ((0.835 + 0.065 * cl((w - 5) / 8)) * w) + 1e-6) + 1, pitch = (y1 - y0) / (count - 1), size = (q: Way) => q.y[q.y.length - 1]! - Math.min(...q.y);
    // the free heart is made a little higher or lower, so that the hearts on its lobes and the one under its tip stand in rows, too
    let q = yield* contour(w, wide, air, 10), tall = 1; for (let i = 0; i < 2; i++) { const m = size(q); tall += (Math.round(m / pitch) * pitch - m) / (1.07 * wide); q = yield* contour(w, wide, air, 10, tall); }
    const l: Line = { q, closed: true, on: true, end: true, k: 0, gap: 0 }; l.k = walk(q, w, 0.02 * w, 0, 1e4, long(q)).length - 1; const e = even(l, w, l.k), ring = e.s.map(s => place(q, s)); ring[0]![0] = 0; ring[l.k]![0] = 0; yield;
    // it sits a little lower than the middle, because its lower half is narrow
    const up = Math.min(...q.y), lift = y0 + pitch * Math.round(((y1 - y0 - size(q)) * 0.56) / pitch) - up, free = large(w, wide, tall).map(([x, y]): Dot => [x, y + lift]), R: Row[] = [], end = EDGE - hw; for (const v of ring) v[1] += lift;
    for (let i = 0; i < count; i++) {
      const y = y0 + pitch * i, no: Dot[] = [], c = crossed(free, y); for (const [x, v] of ring) { const r = Math.abs(v - y) < w ? beside((v - y) / w) * w : 0; if (r) no.push([x - r - 0.02 * w, x + r + 0.02 * w]); } for (let j = 0; j < c.length; j += 2) no.push([c[j]!, c[j + 1]!]);
      no.sort((a, b) => a[0] - b[0]); let at = 0; const put = (a: number, b: number) => { const fold = a === 0; if (b >= a - 1e-6 && (fold ? y < ring[0]![1] || y > ring[l.k]![1] : b > end - 1e-6)) R.push({ y, a, b, fold, m: Math.floor(((b - a) * (fold ? 2 : 1)) / (w * (FOLD + 0.012)) + 1e-6) + 1 }); }; for (const [a, b] of no) { if (a > at) put(at, Math.min(a, end)); at = Math.max(at, b); if (at > end) break; } if (at <= end + 1e-6) put(at, end);
    }
    // too many: they are taken out where it is seen least
    let d = 2 * l.k + R.reduce((s, r) => s + (r.fold ? r.m : 2 * r.m), 0) - n, worst = 1; if (d < 0) continue; const gap = (r: Row, m: number) => (m < 2 ? 2.6 : ((r.b - r.a) * (r.fold ? 2 : 1)) / (m - 1) / (2 * hw)); while (d > 0) { let g = 1e9, b: Row | null = null; for (const r of R) if (r.m > 1 && (d % 2 ? r.fold : !r.fold || d > 1)) { const c = gap(r, r.m - 1); if (c < g) { g = c; b = r; } } if (!b) break; b.m--; d -= b.fold ? 1 : 2; worst = Math.max(worst, g); } if (d) continue;
    if (!top) top = w; const bad = worst + 3 * (1 - w / top); if (!best || bad < best.bad) best = { w, free, ring, R, bad }; yield;
  }
  const q = best!, y0 = MID * q.w, y1 = HIGH - FOOT * q.w, end = EDGE - (q.w * FOLD) / 2, o: Loose = { w: q.w, high: HIGH, free: q.free, ring: q.ring, x: [], y: [], fx: [], fy: [] };
  for (const r of q.R) { for (let i = 0; i < r.m; i++) { const x = r.fold ? (r.m > 1 ? -r.b + (2 * r.b * i) / (r.m - 1) : 0) : r.m > 1 ? r.a + ((r.b - r.a) * i) / (r.m - 1) : r.b; if (x < -1e-6) continue; const line = r.y < y0 + 0.01 || r.y > y1 - 0.01; let d = 1e9; for (const [a, b] of q.ring) d = Math.min(d, Math.hypot(a - x, b - r.y)); const give = cl((4.3 * q.w - d) / (2 * q.w)); o.x.push(Math.abs(x) < 1e-6 ? 0 : x); o.y.push(r.y); o.fx.push(line || x < 1e-6 || x > end - 0.01 ? 0 : give); o.fy.push(line ? 0 : give); } yield; }
  return yield* settle(o, 60, true);
}
/** What lies near the ring gives way a little, so that no two hearts lie on each other and (fill) no hole is left; the left half is always the mirror picture of the right one. */
function* settle(q: Loose, turns: number, fill: boolean): Generator<void, Bed> {
  const { w, high, ring, x: X, y: Y, fx, fy } = q, n = X.length, k = ring.length, all = 2 * (n + k), ax = new Float64Array(all), ay = new Float64Array(all), hw = (w * FOLD) / 2, end = EDGE - hw, gw = Math.ceil((2 * EDGE) / w) + 4, gh = Math.ceil(high / w) + 4, head = new Int32Array(gw * gh), next = new Int32Array(all), cell = (x: number, y: number) => (Math.floor(y / w) + 1) * gw + Math.floor((x + EDGE) / w) + 1;
  const S: number[] = [], f = w / 6; if (fill) { const near = new Uint8Array(gw * gh); for (const [x, y] of ring) { const c = cell(x, y); for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) if (u * u + v * v < 56) { const i = c + v * gw + u; if (i >= 0 && i < near.length) near[i] = 1; } } for (let y = f / 2, i = 0; y < high; y += f) { const c = crossed(q.free, y); for (let x = f / 2; x < EDGE; x += f) if (near[cell(x, y)] && !(x > (c[0] ?? 1e9) && x < c[1]!) && !(x > (c[2] ?? 1e9) && x < c[3]!)) S.push(x, y); if (i++ % 20 === 0) yield; } }
  const sx = new Float64Array(all), sy = new Float64Array(all), sn = new Int32Array(all), mx = new Float64Array(n), my = new Float64Array(n);
  for (let turn = 0; turn < turns; turn++) {
    head.fill(-1); for (let i = 0; i < n + k; i++) { const [x, y] = i < n ? [X[i]!, Y[i]!] : ring[i - n]!; ax[i] = x; ax[i + n + k] = -x; ay[i] = ay[i + n + k] = y; } for (let i = 0; i < all; i++) { const c = cell(ax[i]!, ay[i]!); next[i] = head[c]!; head[c] = i; } mx.fill(0); my.fill(0);
    if (fill && turn < turns * 0.7) { sx.fill(0); sy.fill(0); sn.fill(0); for (let i = 0; i < S.length; i += 2) { const x = S[i]!, y = S[i + 1]!, c = cell(x, y); let b = -1, m = 1e9; for (let v = -gw; v <= gw; v += gw) for (let u = -1; u <= 1; u++) for (let j = head[c + v + u] ?? -1; j >= 0; j = next[j]!) { const e = (ax[j]! - x) ** 2 + (ay[j]! - y) ** 2; if (e < m) { m = e; b = j; } } if (b >= 0 && b < n) { sx[b]! += x; sy[b]! += y; sn[b]!++; } if (i % 16000 === 0) yield; } for (let i = 0; i < n; i++) if (sn[i]) { mx[i] = (sx[i]! / sn[i]! - X[i]!) * 0.5; my[i] = (sy[i]! / sn[i]! - Y[i]!) * 0.5; } }
    let c = 0; for (let i = 0; i < n; i++) if (fx[i] || fy[i]) { const o = cell(X[i]!, Y[i]!); for (let v = -gw; v <= gw; v += gw) for (let u = -1; u <= 1; u++) for (let j = head[o + v + u] ?? -1; j >= 0; j = next[j]!) if (j !== i) { const dx = X[i]! - ax[j]!, dy = Y[i]! - ay[j]!, d = Math.hypot(dx, dy) || 1e-3; if (d > w) continue; const r = (reach(dx, dy) + 0.012) * w - d; if (r > 0.008 * w) { const s = Math.min(0.05 * w, 0.5 * r) / d; mx[i]! += dx * s; my[i]! += dy * s; c++; } } }
    for (let i = 0; i < n; i++) { if (fx[i]) X[i] = Math.min(end, Math.max(hw * 1.02, X[i]! + fx[i]! * mx[i]!)); if (fy[i]) Y[i] = Math.min(high - FOOT * w, Math.max(MID * w, Y[i]! + fy[i]! * my[i]!)); } yield; if (!c && (!fill || turn > turns * 0.7)) break;
  }
  return { w, high, free: q.free, at: [...ring, ...X.map((x, i): Dot => [x, Y[i]!])].flatMap(([x, y]): Dot[] => (x < 0.01 * w ? [[0, y]] : [[x, y], [-x, y]])) };
}
/** where n hearts lie */
export function* bed(n: number): Generator<void, Bed> { measure(); return yield* n < 166 ? lines(Math.max(4, n)) : rows(n); }

/** a sentence cut into k rows of about the same width; where there are no spaces it is cut between two signs */
function split(t: string, k: number, o: Type): string[] {
  const w = parts(t), some = (a: number, b?: number) => seenAs(w.slice(a, b).join('').trim()); if (k < 2) return [some(0)]; if (w.length < k) return []; let best: string[] = [], least = 1e9; const cut = (from: number, k: number, got: string[], most: number) => { if (most >= least) return; if (k === 1) { const r = some(from), m = Math.max(most, wide(r, o)); if (m < least) { least = m; best = [...got, r]; } return; } for (let i = from + 1; i <= w.length - k + 1; i++) { const r = some(from, i); cut(i, k - 1, [...got, r], Math.max(most, wide(r, o))); } }; cut(0, k, [], 0); return best;
}
interface Words { size: number; lead: string[]; tail: string[]; number: number; /** the base lines */ at: number[]; foot: number; under: number[] }
/** The sentence and the number stand in the free heart, as large as it lets them be. free = its right half on the page */
function* inHeart(a: string, big: string, c: string, free: Dot[]): Generator<void, Words> {
  const say: Type = { weight: 1, track: -0.014, size: 100 }, num: Type = { track: -0.012, size: 100 }, tip = free.at(-1)![1], notch = free[0]![1], k = (free.reduce((m, q) => Math.max(m, q[0]), 0) * 2) / 316, one = row(big, num), up = Math.max(...one.map(l => -l.box[1])) / 100, low = Math.max(...one.map(l => l.box[3])) / 100, bw = wide(big, num) / 100, mid = (one[0]!.box[0] + one.at(-1)!.box[2]) / 2, tails = one.filter(l => l.box[3] > 8).map(l => [(l.box[0] - mid) / 100, (l.box[2] - mid) / 100] as const);
  // half the room in a row
  const room = new Float64Array(Math.ceil(tip) + 2); for (let y = 0; y < room.length; y++) { const q = crossed(free, y + 0.01); room[y] = y < notch + 4 || q.length < 2 ? 0 : q[q.length - 1]!; } const at = (y0: number, y1: number) => Math.min(room[Math.max(0, Math.floor(y0))] ?? 0, room[Math.min(room.length - 1, Math.max(0, Math.ceil(y1)))] ?? 0); yield;
  const A = [1, 2, 3, 4].map(k => split(a, k, say)).filter(r => r.length).map(r => ({ r, w: r.map(t => wide(t, say) / 200) })), C = c ? [1, 2].map(k => split(c, k, say)).filter(r => r.length).map(r => ({ r, w: r.map(t => wide(t, say) / 200) })) : [{ r: [] as string[], w: [] as number[] }]; yield; let best: Words | null = null, score = -1e9;
  for (const over of A) for (const under of C) { for (let s = 39.2 * Math.min(1, 0.12 + 0.9 * k); s > 15; s *= 0.965) for (let n = Math.min(168 * k, 4.6 * s); n > 1.5 * s; n *= 0.965) {
    const v = (s / 39.2) * 1.6 + n / 122 - (n > 122 * k ? 0.6 * (n / 122 - k) : 0) - 0.02 * over.r.length; if (v <= score) break; const m = over.r.length, lead = 0.97 * s, y1 = 0.74 * s + lead * (m - 1), foot = y1 + 0.42 * s + up * n, drop = Math.max(1.02 * s, tails.some(([l, r]) => Math.min(Math.abs(l), Math.abs(r), l * r < 0 ? 0 : 9) * n < (under.w[0] ?? 0) * s + 2) ? low * n + 0.72 * s + 1.5 : 0), end = foot + (under.r.length ? drop + lead * (under.r.length - 1) : 0);
    // of all heights the one where the narrowest place is widest
    let slack = 0, top = 0; for (let y = notch + 5; y + end < tip; y += 2) { let q = 1e9; for (let i = 0; i < m && q > slack; i++) q = Math.min(q, at(y + lead * i, y + 0.74 * s + lead * i + 0.1 * s) - over.w[i]! * s); if (q > slack) q = Math.min(q, at(y + foot - up * n, y + foot) - (bw * n) / 2 - 1.5); for (let i = 0; i < under.r.length && q > slack; i++) q = Math.min(q, at(y + foot + drop + lead * i - 0.7 * s, y + foot + drop + lead * i) - under.w[i]! * s); if (q > slack) { slack = q; top = y; } }
    if (slack < 10 * Math.min(1, k)) continue; score = v; best = { size: s, lead: over.r, tail: under.r, number: n, at: over.r.map((_, i) => top + 0.74 * s + lead * i), foot: top + foot, under: under.r.map((_, i) => top + foot + drop + lead * i) }; break;
  } yield; }
  return best ?? { size: 20, lead: [a], tail: [c], number: 50, at: [notch + 40], foot: notch + 100, under: [notch + 130] };
}

/** One small heart: two wings that turn around the fold. x, y = its middle, a = how it lies, l and r = how far its wings stand up; the rest is its flight */
interface Heart { id: number; x: number; y: number; a: number; wing: [number, number]; q: [Piece, Piece]; /** it flies in from this side of the fold of the page */ side: number; /** how far along the edge of the large heart, and how far from it */ s: number; off: number; /** when it lands, and how long it flies */ at: number; dur: number; beat: number; ph: number; up: number; jit: number; /** how far from the number */ out: number; is: number }

/** Every thank-you is a small red heart. They fly in like butterflies, part at the tip of a large heart that nobody has cut, draw it up both sides and lie down around it; the number comes last. */
export class Thanks extends Scene {
  static color = '#F7F0E3'; static light = { az: 128, el: 36, sun: 3.9, color: '#FFF5E8', sky: '#EEF0F4', strength: 0.72 }; dur = 2.9;
  private lead: Piece[] = []; private tail: Piece[] = []; private num: Piece[] = []; private hearts: Heart[] = []; private w = 0; /** how high the fold lies around which the wings turn */ private hinge = 0; /** the last word waits until all digits have passed its place */ private wait = 0; /** the way in: every point its place and the direction away from the large heart */ private way!: Float64Array; private from = 0;
  protected *cut() {
    const b = this.beat, n = Math.max(1, b.n ?? 1), s = new Sheet(Thanks.color, Thanks.light), q = yield* bed(n), w = (this.w = q.w), top = TOP + (HIGH - q.high) / 2, free = q.free.map(([x, y]): Dot => [x, y + top]), text = yield* inHeart((b.a ?? '').trim(), digits(n, this.story.lang), (b.c ?? '').trim(), free);
    const say: Omit<Type, 'size'> = { weight: 1, track: -0.014, by: 'middle', x: CX }, small = { color: INK, z: 0.6, thick: 1 }, set = (r: string[], y: number[]): Letter[] => r.flatMap((t, k) => row(t, { ...say, size: text.size, y: y[k]! }, k)); this.lead = s.letters(set(text.lead, text.at), small); this.tail = s.letters(set(text.tail, text.under), small); this.num = s.letters(row(digits(n, this.story.lang), { track: -0.012, by: 'middle', x: CX, size: text.number, y: text.foot }), { color: INK, z: 3.5, warp: 3.5 }); yield;
    // the way: up from below the page to the tip, then along the edge to the notch; its corners are made round
    const edge = free.slice().reverse(), S = [0]; for (let i = 1; i < edge.length; i++) S.push(S[i - 1]! + Math.hypot(edge[i]![0] - edge[i - 1]![0], edge[i]![1] - edge[i - 1]![1])); const all = S.at(-1)!, tip = edge[0]![1], start = (this.from = Math.ceil(812 + 0.6 * w + 14 - tip)), N = Math.ceil(start + all) + 1, raw = new Float64Array(N * 5), way = (this.way = new Float64Array(N * 5)); let j = 0;
    for (let i = 0; i < N; i++) { const t = i - start; if (t < 0) { raw.set([0, tip - t, 0.3, 0.85 * cl(1 + t / start), 1], i * 5); continue; } while (j + 2 < edge.length && S[j + 1]! < t) j++; const [x, y] = edge[j]!, [u, v] = edge[j + 1]!, l = S[j + 1]! - S[j]!, k = (t - S[j]!) / l; raw.set([x + (u - x) * k, y + (v - y) * k, -(v - y) / l, (u - x) / l, 0], i * 5); }
    const G = Array.from({ length: 61 }, (_, i) => Math.exp(-0.5 * ((i - 30) / 12) ** 2)), sum = G.reduce((a, v) => a + v, 0); for (let i = 0; i < N; i++) for (let c = 0; c < 5; c++) { let v = 0; for (let k = -30; k <= 30; k++) { const o = i + k * 2, m = Math.max(0, Math.min(N - 1, o)); v += (raw[m * 5 + c]! + (c < 2 && o < 0 ? (raw[c]! - raw[5 + c]!) * -o : 0)) * G[k + 30]!; } way[i * 5 + c] = v / sum; } yield;
    // the hearts: with the size of one they are cut finer, and the paper is a little thicker
    const fine = cl(w / 26, 0.35, 1.5), H = half(fine), M = w > 34 ? 5 : w > 15 ? 3 : w > 7 ? 2 : 1, thick = 0.55 * (w / 12.4) ** 0.55, low = 0.35 * (w / 12.4) ** 0.4, L = [0]; this.hinge = low + thick; for (let i = 1; i < H.length; i++) L.push(L[i - 1]! + Math.hypot(H[i]![0] - H[i - 1]![0], H[i]![1] - H[i - 1]![1])); const fold = H.map((_, i) => 0.2 + 0.73 * (L[i]! / L.at(-1)!)), away = H.slice(1).map(([u, v], i) => { const [x, y] = H[i]!, l = Math.hypot(u - x, v - y); return [(v - y) / l, -(u - x) / l] as const; });
    let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, between = (a: number, b: number) => a + (b - a) * rnd(), bell = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()), cy = text.foot - 20, slow = (12.4 / w) ** 0.35; let done = 0;
    for (const [x0, y] of q.at) {
      const x = CX + x0, Y = y + top, a = 0.045 * bell(), wing: [number, number] = [between(24, 36) * RAD, between(24, 36) * RAD], color = REDS[Math.floor(rnd() * 3)]!, ca = Math.cos(a), sa = Math.sin(a);
      const cut = (sg: number, f: number) => {
        const v: number[] = [], m: number[] = [], t: number[] = [], rim: number[] = [], cf = Math.cos(f), sf = Math.sin(f), put = (u: number, h: number, dz: number, nx: number, ny: number, nz: number, e: number) => { const X = sg * u * w * (cf + 0.1 * u), V = (h - MID) * w; v.push(x + X * ca - V * sa, Y + X * sa + V * ca, u * w * sf * (1 + 0.35 * u) + low + dz); m.push(nx * ca - ny * sa, nx * sa + ny * ca, nz); rim.push(e); return rim.length - 1; };
        H.forEach(([u, h], i) => { for (let k = 0; k <= M; k++) { const g = (u * k) / M, dx = cf + 0.2 * g, dz = sf * (1 + 0.7 * g), l = Math.hypot(dx, dz); put(g, fold[i]! + ((h - fold[i]!) * k) / M, thick, (-sg * dz) / l, 0, dx / l, 0); } }); const tri = (p: number, q: number, s: number) => (sg > 0 ? t.push(p, q, s) : t.push(p, s, q));
        for (let i = 0; i + 1 < H.length; i++) for (let k = 0; k < M; k++) { const p = i * (M + 1) + k, q = p + M + 1; tri(p, p + 1, q + 1); tri(p, q + 1, q); }
        for (let i = 0; i + 1 < H.length; i++) { const [u, h] = H[i]!, [g, o] = H[i + 1]!, [ax, ay] = away[i]!, e = sg * ax * cf, z = ax * sf, p = put(u, h, 0, e, ay, z, 1), q = put(g, o, 0, e, ay, z, 1), c = put(g, o, thick, e, ay, z, 1), d = put(u, h, thick, e, ay, z, 1); tri(p, q, c); tri(p, c, d); }
        return s.body(v, m, t, { color, dark: 0.8 }, undefined, rim);
      };
      const side = x0 ? Math.sign(x0) : rnd() < 0.5 ? -1 : 1, X = Math.abs(x0); let near = 1e9, i0 = 0; edge.forEach(([u, v], i) => { const d = (u - X) ** 2 + (v - Y) ** 2; if (d < near) { near = d; i0 = i; } }); near = Math.sqrt(near); const along = S[i0]!, path = Math.min(start, 230) + along * (1 + (0.6 * near) / 158) + 0.4 * near, out = Math.hypot(x0, Y - cy) / 100;
      this.hearts.push({ id: s.pieces_.length, x, y: Y, a, wing, q: [cut(1, wing[1]), cut(-1, wing[0])], side, s: along, off: near, at: 1 + 0.82 * (along / all) + 0.46 * cl(near / 130) ** 0.8 + between(-0.05, 0.05), dur: (0.34 + path / 720) * between(0.9, 1.16), beat: between(6.5, 9) * slow, ph: rnd() * 6.28, up: between(0.25, 0.75), jit: between(-34, 40), out, is: 1 }); if (++done % 12 === 0) yield;
    }
    const wait = (this.wait = Math.max(0, 0.11 * (this.num.length - 3))); this.dur = Math.max(2.35 + wait + 0.014 * this.tail.length + 0.28, 1.91 + 0.11 * this.num.length + 0.36, 2.31 + wait + 0.25 + 0.12 * Math.max(...this.hearts.map(h => h.out - 0.9))) + 0.02; return s;
  }
  /** the place of a heart when it has done the part e of its way */
  private fly(h: Heart, e: number, o: [number, number]) {
    const W = this.way, i = Math.max(0, Math.min(W.length / 5 - 1.001, e * (this.from + h.s))), k = Math.floor(i), u = i - k, a = k * 5, g = (c: number) => W[a + c]! + (W[a + c + 5]! - W[a + c]!) * u, b = cl((e - 0.4) / 0.6) ** 2; let x = g(0) + g(2) * (h.off + 0.18 * this.w * (1 - b)) + g(4) * h.jit; const y = g(1) + g(3) * h.off; if (x > 176) x = 176 + 30 * Math.tanh((x - 176) / 30); o[0] = CX + h.side * (x + (Math.abs(h.x - CX) - x) * b); o[1] = y + (h.y - y) * b;
  }
  protected move(t: number) {
    this.lead.forEach((q, i) => drop(q, t, 0.02 + i * 0.0125, 0.28, 100, { rot: i % 2 ? 10 : -10 })); this.tail.forEach((q, i) => drop(q, t, 2.35 + this.wait + i * 0.014, 0.28, 100, { rot: i % 2 ? 10 : -10 }));
    // the digits come from below, the way the hearts came
    const m = this.num.length; this.num.forEach((q, i) => drop(q, t, 1.91 + i * 0.11, 0.36, 130, { rot: i % 2 ? -5 : 10 - 20 * (i / Math.max(1, m - 1)), x: 40 - 80 * (i / Math.max(1, m - 1)), y: 340 }));
    const { w, wait } = this, T = this.sheet.table, A: [number, number] = [0, 0], B: [number, number] = [0, 0], P: [number, number] = [0, 0], wob = 8 * (w / 12.4) ** 0.4;
    for (const h of this.hearts) {
      const q = (t - h.at + h.dur) / h.dur; if (q <= 0) { if (h.is) { h.q[0].hide(); h.q[1].hide(); h.is = 0; } continue; }
      // after the landing the wings fold up once and open again; the last wave runs outward from the number
      const land = t > h.at && t < h.at + 0.3 ? Math.sin((Math.PI * (t - h.at)) / 0.3) ** 2 : 0, v = (t - 2.31 - wait - (h.out - 0.9) * 0.12) / 0.25, wave = v > 0 && v < 1 ? Math.sin(Math.PI * v) ** 2 : 0; if (q >= 1 && !land && !wave) { if (h.is !== 1) { h.q[0].set(); h.q[1].set(); h.is = 1; } continue; } h.is = 2;
      const k = Math.max(0, 1 - q); let x = h.x, y = h.y, head = 0, up = 0, air = 0, flap = 0; if (k) { const e = 1 - k ** 1.6; this.fly(h, e, P); this.fly(h, Math.min(1, e + 0.025), A); this.fly(h, Math.max(0, e - 0.017), B); air = smooth(k * 5); head = Math.atan2(A[0] - B[0], B[1] - A[1]) * Math.min(1, k * 3.2) ** 1.5; x = P[0] + Math.cos(h.ph + 5 * t) * wob * air; y = P[1] + Math.sin(h.ph * 2 + 6 * t) * wob * air; flap = 0.72 + 0.62 * Math.sin(6.283 * h.beat * t + h.ph); up = 100 * (air * h.up + 1.1 * k ** 1.5); }
      const big = 550 / (550 - up), c = Math.cos(h.a), s = Math.sin(h.a), c1 = Math.cos(h.a + head), s1 = Math.sin(h.a + head), z = this.hinge;
      for (let j = 0; j < 2; j++) {
        const f = h.wing[1 - j]!, to = f + (flap - f) * air + (land * (1 - air) + wave) * 0.55 * (1.25 - f) - f, cd = Math.cos(to) * big, sd = Math.sin(to) * (j ? -big : big), a = cd * c, b = cd * s, d = -s * big, e = c * big, o = (h.id + j) * 32, m0 = c1 * a - s1 * d, m1 = c1 * b - s1 * e, m2 = -c1 * sd, m4 = s1 * a + c1 * d, m5 = s1 * b + c1 * e, m6 = -s1 * sd, m8 = sd * c, m9 = sd * s;
        T[o] = m0; T[o + 1] = m1; T[o + 2] = m2; T[o + 3] = x - m0 * h.x - m1 * h.y - m2 * z; T[o + 4] = m4; T[o + 5] = m5; T[o + 6] = m6; T[o + 7] = y - m4 * h.x - m5 * h.y - m6 * z; T[o + 8] = m8; T[o + 9] = m9; T[o + 10] = cd; T[o + 11] = z + up - m8 * h.x - m9 * h.y - cd * z; this.sheet.shades(h.id + j, up, w); h.q[j]!.shown = true; h.q[j]!.high = up + 0.62 * w * big;
      }
    }
  }
}
