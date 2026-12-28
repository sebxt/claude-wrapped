/** Outlines and how they become triangles. A ring is x0, y0, x1, y1, ... in points (y down); a shape is any number of rings: what lies inside an odd number of them is paper. */
export type Ring = ArrayLike<number>;
export type Shape = Ring[];
export interface Flat { /** corners x, y */ p: number[]; /** triangles */ t: number[] }

export const area = (r: Ring) => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!; return s / 2; };
export const inside = (r: Ring, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > y !== r[j + 1]! > y && x < ((r[j]! - r[i]!) * (y - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
/** left, top, right, bottom */
export function bounds(s: Shape): [number, number, number, number] { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const r of s) for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return [a, b, c, d]; }
/** moved, and before that turned around 0, 0 (degrees, clockwise) and made k times as large */
export function moved(s: Shape, x: number, y: number, k = 1, turn = 0): Shape { const a = (turn * Math.PI) / 180, m: Move = { from: s, x, y, c: Math.cos(a) * k, n: Math.sin(a) * k }, o = s.map(r => shift(r, m)); origin.set(o, m); return o; }
interface Move { from: Shape; x: number; y: number; c: number; n: number }
const origin = new WeakMap<Shape, Move>(), shift = (r: Ring, { x, y, c, n }: Move) => { const o = new Array<number>(r.length); for (let i = 0; i < r.length; i += 2) { o[i] = x + r[i]! * c - r[i + 1]! * n; o[i + 1] = y + r[i]! * n + r[i + 1]! * c; } return o; };
const flats = new WeakMap<Shape, Cut>();
export interface Cut { /** each outline with its holes */ parts: number[][][]; flat: Flat }
/** the parts and the triangles of a shape. They are found once, however often the shape is moved and cut. */
export function cut(s: Shape): Cut { let f = flats.get(s); if (!f) { const m = origin.get(s); if (m) { const { parts: g, flat } = cut(m.from); f = { parts: g.map(q => q.map(r => shift(r, m))), flat: { p: shift(flat.p, m), t: flat.t } }; } else { const g = parts(s); f = { parts: g, flat: fill(g) }; } flats.set(s, f); } return f; }
export const rect = (x: number, y: number, w: number, h: number): Ring => [x, y, x + w, y, x + w, y + h, x, y + h];
export const oval = (x: number, y: number, rx: number, ry = rx, n = 72): Ring => Array.from({ length: n * 2 }, (_, i) => (i % 2 ? y + ry * Math.sin(((i >> 1) / n) * 2 * Math.PI) : x + rx * Math.cos(((i >> 1) / n) * 2 * Math.PI)));
/** "M0 0L10 0Q.. C.. Z": the outline of a drawn path, with its curves cut into straight pieces no further than `fine` from them */
export function path(d: string, fine = 0.04): Shape {
  const out: number[][] = []; let r: number[] = [], x = 0, y = 0, X = 0, Y = 0;
  for (const m of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/gi)) {
    const abs = m[1] === m[1]!.toUpperCase(), c = m[1]!.toUpperCase(), v = (m[2]!.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number), size = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, Z: 0 }[c]!;
    if (c === 'Z') { x = X; y = Y; continue; }
    for (let i = 0; i < v.length; i += size) {
      const q = v.slice(i, i + size).map((n, j) => (abs ? n : n + (c === 'V' ? y : c === 'H' ? x : j % 2 ? y : x)));
      if (c === 'M' && i === 0) { if (r.length > 4) out.push(r); r = [q[0]!, q[1]!]; X = q[0]!; Y = q[1]!; } else if (c === 'H') r.push(q[0]!, y); else if (c === 'V') r.push(x, q[0]!); else if (size === 2) r.push(q[0]!, q[1]!);
      else {
        const p = c === 'Q' ? [x + (2 / 3) * (q[0]! - x), y + (2 / 3) * (q[1]! - y), q[2]! + (2 / 3) * (q[0]! - q[2]!), q[3]! + (2 / 3) * (q[1]! - q[3]!), q[2]!, q[3]!] : q, bend = Math.hypot(Math.abs(x - 2 * p[0]! + p[2]!) + Math.abs(p[0]! - 2 * p[2]! + p[4]!), Math.abs(y - 2 * p[1]! + p[3]!) + Math.abs(p[1]! - 2 * p[3]! + p[5]!)), n = Math.max(1, Math.ceil(Math.sqrt((bend * 0.75) / fine)));
        for (let k = 1; k <= n; k++) { const t = k / n, s = 1 - t; r.push(s * s * s * x + 3 * s * s * t * p[0]! + 3 * s * t * t * p[2]! + t * t * t * p[4]!, s * s * s * y + 3 * s * s * t * p[1]! + 3 * s * t * t * p[3]! + t * t * t * p[5]!); }
      }
      x = c === 'V' ? x : r[r.length - 2]!; y = c === 'H' ? y : r[r.length - 1]!; if (c === 'H') r[r.length - 1] = y;
    }
  }
  if (r.length > 4) out.push(r); return out;
}
/** without points that lie on each other */
const tidy = (r: Ring) => { const o: number[] = []; for (let i = 0; i < r.length; i += 2) { const n = o.length; if (!n || Math.hypot(r[i]! - o[n - 2]!, r[i + 1]! - o[n - 1]!) > 1e-6) o.push(r[i]!, r[i + 1]!); } while (o.length > 4 && Math.hypot(o[0]! - o[o.length - 2]!, o[1]! - o[o.length - 1]!) <= 1e-6) o.length -= 2; return o; };
const turned = (r: number[]) => { const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };
/** Each outline with its holes. Outlines run with a positive area, holes with a negative one. */
export function parts(s: Shape): number[][][] {
  const R = s.map(tidy).filter(r => r.length >= 6 && Math.abs(area(r)) > 1e-4), A = R.map(area), deep = R.map((r, i) => R.reduce((n, q, j) => n + (i !== j && Math.abs(A[j]!) > Math.abs(A[i]!) && inside(q, r[0]!, r[1]!) ? 1 : 0), 0)), out: number[][][] = [], owner = new Map<number, number[][]>();
  R.forEach((r, i) => { if (deep[i]! % 2 === 0) { const g = [A[i]! > 0 ? r : turned(r)]; owner.set(i, g); out.push(g); } });
  R.forEach((r, i) => { if (deep[i]! % 2) { let best = -1; owner.forEach((_, j) => { if (deep[j] === deep[i]! - 1 && inside(R[j]!, r[0]!, r[1]!)) best = j; }); if (best >= 0) owner.get(best)!.push(A[i]! > 0 ? turned(r) : r); } });
  return out;
}
/** triangles of one outline with its holes: the holes are joined to it, then one ear after the other is cut off; short = no cut longer than this while there is a shorter one */
function ears(P: number[], start: number, rings: number[][], out: number[], short = Infinity) {
  const x: number[] = [], y: number[] = [], id: number[] = [], next: number[] = [], prev: number[] = []; let at = start;
  const node = (i: number) => { x.push(P[i * 2]!); y.push(P[i * 2 + 1]!); id.push(i); return x.length - 1; }, tie = (a: number, b: number) => { next[a] = b; prev[b] = a; };
  const loops = rings.map(r => { const a = x.length, n = r.length / 2; for (let i = 0; i < n; i++) node(at + i); at += n; for (let i = 0; i < n; i++) tie(a + i, a + ((i + 1) % n)); return a; });
  const cross = (a: number, b: number, c: number) => (x[b]! - x[a]!) * (y[c]! - y[b]!) - (y[b]! - y[a]!) * (x[c]! - x[b]!), first = loops[0]!;
  const left = loops.slice(1).map(a => { let m = a; for (let q = next[a]!; q !== a; q = next[q]!) if (x[q]! < x[m]! || (x[q] === x[m] && y[q]! < y[m]!)) m = q; return m; }).sort((a, b) => x[a]! - x[b]!);
  for (const h of left) {
    // from the leftmost point of the hole to the left: the edge that is hit, then the point of the outline that is seen from there
    let best = -1, bx = -1e18, q = first; do { const n = next[q]!; if (y[h]! >= Math.min(y[q]!, y[n]!) && y[h]! <= Math.max(y[q]!, y[n]!) && y[q] !== y[n]) { const cx = x[q]! + ((y[h]! - y[q]!) / (y[n]! - y[q]!)) * (x[n]! - x[q]!); if (cx <= x[h]! + 1e-9 && cx > bx) { bx = cx; best = x[q]! < x[n]! ? q : n; } } q = n; } while (q !== first);
    if (best < 0) continue; const m = best; let tan = 1e18; q = first;
    do { if (x[q]! <= x[h]! && x[q]! >= x[m]! && x[q] !== x[h] && within(y[h]! < y[m]! ? x[h]! : bx, y[h]!, x[m]!, y[m]!, y[h]! < y[m]! ? bx : x[h]!, y[h]!, x[q]!, y[q]!)) { const t = Math.abs(y[h]! - y[q]!) / (x[h]! - x[q]!); if ((t < tan || (t === tan && x[q]! > x[best]!)) && sees(q, h)) { best = q; tan = t; } } q = next[q]!; } while (q !== first);
    const a = best, a2 = node(id[a]!), h2 = node(id[h]!), an = next[a]!, hp = prev[h]!; tie(a, h); tie(a2, an); tie(h2, a2); tie(hp, h2);
  }
  function sees(a: number, b: number) { return cross(prev[a]!, a, next[a]!) > 0 ? cross(a, b, next[a]!) <= 0 && cross(a, prev[a]!, b) <= 0 || (cross(prev[a]!, a, b) >= 0 && cross(b, a, next[a]!) >= 0) : cross(prev[a]!, a, b) >= 0 || cross(b, a, next[a]!) >= 0; }
  let n = 0, e = first; do { n++; e = next[e]!; } while (e !== first); let miss = 0, slack = 0, most = short;
  while (n > 3) {
    const a = prev[e]!, c = next[e]!, k = cross(a, e, c); let ear = (k > 1e-9 || (slack > 0 && k >= -1e-9) || slack > 1) && !(Math.hypot(x[a]! - x[c]!, y[a]! - y[c]!) > most);
    if (ear && slack < 2) for (let q = next[c]!; q !== a; q = next[q]!) if (cross(prev[q]!, q, next[q]!) <= 0 && !((x[q] === x[a] && y[q] === y[a]) || (x[q] === x[e] && y[q] === y[e]) || (x[q] === x[c] && y[q] === y[c])) && within(x[a]!, y[a]!, x[e]!, y[e]!, x[c]!, y[c]!, x[q]!, y[q]!)) { ear = false; break; }
    if (ear) { if (k > 1e-9) out.push(id[a]!, id[e]!, id[c]!); tie(a, c); n--; e = next[c]!; miss = 0; slack = 0; most = short; } else { e = c; if (++miss > n) { miss = 0; if (most < 1e5) most *= 2; else if (++slack > 3) return; } }
  }
  out.push(id[prev[e]!]!, id[e]!, id[next[e]!]!);
}
const within = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, x: number, y: number) => (cx - x) * (ay - y) - (ax - x) * (cy - y) >= 0 && (ax - x) * (by - y) - (bx - x) * (ay - y) >= 0 && (bx - x) * (cy - y) - (cx - x) * (by - y) >= 0;
export function fill(g: number[][][], short?: number): Flat { const f: Flat = { p: [], t: [] }; for (const rings of g) { const start = f.p.length / 2; for (const r of rings) for (const v of r) f.p.push(v); ears(f.p, start, rings, f.t, short); } return f; }
/** every edge longer than step is cut in half, until none is left: only so can a piece bend */
export function finer(f: Flat, step: number): Flat {
  const p = f.p.slice(); let t = f.t;
  for (let turn = 0; turn < 9; turn++) {
    const mids = new Map<number, number>(), o: number[] = [], mid = (a: number, b: number) => { if (Math.hypot(p[a * 2]! - p[b * 2]!, p[a * 2 + 1]! - p[b * 2 + 1]!) <= step) return -1; const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = mids.get(k); if (m === undefined) { m = p.length / 2; p.push((p[a * 2]! + p[b * 2]!) / 2, (p[a * 2 + 1]! + p[b * 2 + 1]!) / 2); mids.set(k, m); } return m; };
    for (let i = 0; i < t.length; i += 3) {
      let a = t[i]!, b = t[i + 1]!, c = t[i + 2]!, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); const n = +(ab >= 0) + +(bc >= 0) + +(ca >= 0);
      if (n === 3) o.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else if (n === 0) o.push(a, b, c);
      else { while (n === 1 ? ab < 0 : ca >= 0) [a, b, c, ab, bc, ca] = [b, c, a, bc, ca, ab]; if (n === 1) o.push(a, ab, c, ab, b, c); else o.push(ab, b, bc, a, ab, bc, a, bc, c); }
    }
    t = o; if (!mids.size) break;
  }
  return { p, t };
}
/** The triangles of a large sheet that is not flat: squares wherever a whole square fits, and ears only in the strip between them and the outline. Without it the long thin ears of a large outline become a hundred thousand triangles. */
export function woven(g: number[][][], step: number): Flat {
  const rings = g.flat().map(r => { const o: number[] = []; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, dx = r[j]! - r[i]!, dy = r[j + 1]! - r[i + 1]!, l = Math.hypot(dx, dy), n = l > step ? 2 ** Math.ceil(Math.log2(l / step)) : 1; for (let k = 0; k < n; k++) o.push(r[i]! + (dx * k) / n, r[i + 1]! + (dy * k) / n); } return o; });
  const [l, t, r, b] = bounds(rings), X = l - 0.63 * step, Y = t - 0.59 * step, W = Math.ceil((r - X) / step) + 1, H = Math.ceil((b - Y) / step) + 1, full = new Uint8Array(W * H), cuts: number[][] = Array.from({ length: H }, () => []);
  // 2 = an edge runs through this square, 1 = it lies inside
  for (const q of rings) for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
    const ax = (q[j]! - X) / step, ay = (q[j + 1]! - Y) / step, bx = (q[i]! - X) / step, by = (q[i + 1]! - Y) / step, lo = Math.min(ay, by), hi = Math.max(ay, by), at = (y: number) => (ay === by ? ax : ax + ((bx - ax) * (Math.max(lo, Math.min(hi, y)) - ay)) / (by - ay));
    for (let y = Math.floor(lo - 1e-6); y <= Math.floor(hi + 1e-6); y++) { const u = ay === by ? ax : at(y), v = ay === by ? bx : at(y + 1); for (let x = Math.floor(Math.min(u, v) - 1e-6); x <= Math.floor(Math.max(u, v) + 1e-6); x++) full[y * W + x] = 2; const m = y + 0.5; if (ay > m !== by > m) cuts[y]!.push(at(m)); }
  }
  for (let y = 0; y < H; y++) { const c = cuts[y]!.sort((a, b) => a - b); let k = 0; for (let x = 0; x < W; x++) { while (k < c.length && c[k]! < x + 0.5) k++; if (!full[y * W + x] && k % 2) full[y * W + x] = 1; } }
  // two squares that touch only at a corner: one of them goes to the strip
  for (let again = true; again; ) { again = false; for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x, a = full[i] === 1, c = full[i + 1] === 1, d = full[i + W] === 1, e = full[i + W + 1] === 1; if (a === e && c === d && a !== c) { full[a ? i : i + 1] = 2; again = true; } } }
  const p: number[] = [], o: number[] = [], id = new Map<number, number>(), corner = (x: number, y: number) => { const k = y * (W + 1) + x; let i = id.get(k); if (i === undefined) { i = p.length / 2; p.push(X + x * step, Y + y * step); id.set(k, i); } return i; }, next = new Map<number, number>(), on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && full[y * W + x] === 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { const a = corner(x, y), c = corner(x + 1, y), e = corner(x + 1, y + 1), d = corner(x, y + 1); o.push(a, c, e, a, e, d); if (!on(x, y - 1)) next.set(a, c); if (!on(x + 1, y)) next.set(c, e); if (!on(x, y + 1)) next.set(e, d); if (!on(x - 1, y)) next.set(d, a); }
  while (next.size) { const q: number[] = []; let k: number = next.keys().next().value!; while (next.has(k)) { const n = next.get(k)!; next.delete(k); q.push(p[k * 2]!, p[k * 2 + 1]!); k = n; } rings.push(q); }
  const strip = finer(fill(parts(rings), step * 1.5), step * 1.01), from = p.length / 2; for (const v of strip.p) p.push(v); for (const i of strip.t) o.push(i + from); return { p, t: o };
}
/** the triangles cover these outlines, and nothing else */
const covers = ({ p, t }: Flat, g: number[][][]) => { let want = 0, is = 0; for (const rs of g) for (const r of rs) want += area(r); for (let i = 0; i < t.length; i += 3) { const a = t[i]! * 2, b = t[i + 1]! * 2, c = t[i + 2]! * 2; is += Math.abs((p[b]! - p[a]!) * (p[c + 1]! - p[a + 1]!) - (p[b + 1]! - p[a + 1]!) * (p[c]! - p[a]!)) / 2; } return Math.abs(is - want) < 0.004 * want + 0.02; };
/** The triangles of a piece that is not flat, none of them longer than step: woven when it is large. An outline with parts so narrow that they cannot be woven keeps the triangles of the whole piece (whole), only finer. */
export function fine(g: number[][][], whole: Flat, step: number): Flat { const [l, t, r, d] = bounds(g.flat()); if ((r - l) * (d - t) > 200 * step * step) { const f = woven(g, step); if (covers(f, g)) return f; } return finer({ p: g.flat(2), t: whole.t }, step); }
/** a ring moved inward by b (for an outline and for a hole alike, as `parts` turns them); sharp corners are not driven further than 2.5 b */
export function inset(r: number[], b: number): number[] {
  const n = r.length / 2, o = new Array<number>(r.length);
  for (let i = 0; i < n; i++) {
    const j = ((i + n - 1) % n) * 2, k = ((i + 1) % n) * 2, x = r[i * 2]!, y = r[i * 2 + 1]!; let ax = x - r[j]!, ay = y - r[j + 1]!, bx = r[k]! - x, by = r[k + 1]! - y; const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb;
    let nx = -ay - by, ny = ax + bx; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const c = Math.max(0.4, nx * -ay + ny * ax); o[i * 2] = x + (nx * b) / c; o[i * 2 + 1] = y + (ny * b) / c;
  }
  return o;
}
/** a shape made larger all around by b */
export const grown = (s: Shape, b: number): Shape => cut(s).parts.flat().map(r => inset(r, -b));
/** how far two shapes are from each other (they do not lie on each other) */
export function gap(a: Shape, b: Shape, enough: number): number {
  let best = enough; const run = (s: Shape, q: Shape) => { const B = bounds(q); for (const r of s) for (let i = 0; i < r.length; i += 2) { const x = r[i]!, y = r[i + 1]!; if (x < B[0] - best || x > B[2] + best || y < B[1] - best || y > B[3] + best) continue;
    for (const w of q) for (let k = 0, j = w.length - 2; k < w.length; j = k, k += 2) { const ax = w[j]!, ay = w[j + 1]!, dx = w[k]! - ax, dy = w[k + 1]! - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + t * dx - x, ay + t * dy - y); if (d < best) best = d; }
    if (inside1(q, x, y)) best = -1; } }; run(a, b); if (best > -1) run(b, a); return best;
}
const inside1 = (s: Shape, x: number, y: number) => { let c = false; for (const r of s) if (inside(r, x, y)) c = !c; return c; };
/** a soft, never repeating wave between about -0.5 and 0.5: how a sheet of paper is never quite flat */
export function wave(x: number, y: number, seed = 0): number {
  const h = (i: number, j: number) => { let v = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed + 1, 1442695041); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296 * 6.2832; };
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), g = (a: number, b: number) => { const w = h(i + a, j + b); return Math.cos(w) * (u - a) + Math.sin(w) * (v - b); }, p = f(u), q = f(v);
  return ((g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q) * 1.2;
}
