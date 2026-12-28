import { at, bytes } from '../files';
import { fromRight, parts, toll } from '../words';
import { bounds, gap, moved, type Shape } from './shape';

export { fromRight, parts, SIGNS } from '../words';

/** Letters cut from paper. serif.bin holds the outlines of Source Serif 4 in two cuts (made by make/serif.py); a sign that it does not have is taken from a typeface of the phone. */
interface Sign { wide: number; shape: Shape; box: [number, number, number, number] }
interface Face { signs: Map<number, Sign>; left: Map<number, number>; right: Map<number, number>; pairs: Map<number, number> }
/** 0 = big words and numbers, 1 = the sentences around them */
export type Weight = 0 | 1;
const faces: Face[] = []; let coming: Promise<void> | null = null;
/** the letters are here */
export const letters = () => coming ??= bytes(at('paper/serif.bin')).then(async b => {
  const d = new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); let i = 0;
  const u = () => { let v = 0, s = 0, c = 0; do { c = d[i++]!; v |= (c & 127) << s; s += 7; } while (c > 127); return v; }, z = () => { const v = u(); return v & 1 ? -(v + 1) / 2 : v / 2; };
  for (let cuts = u(); cuts > 0; cuts--) {
    const em = u(), f: Face = { signs: new Map(), left: new Map(), right: new Map(), pairs: new Map() }, n = u(), codes: number[] = []; let code = 0;
    for (let k = 0; k < n; k++) { code += u(); codes.push(code); const wide = u() / 1000, shape: Shape = []; for (let r = u(); r > 0; r--) { const m = u(), q = new Array<number>(m * 2); let x = 0, y = 0; for (let j = 0; j < m; j++) { q[j * 2] = (x += z()) / em; q[j * 2 + 1] = (y += z()) / em; } shape.push(q); } f.signs.set(code, { wide, shape, box: bounds(shape) }); }
    u(); u(); for (const c of codes) f.left.set(c, u()); for (const c of codes) f.right.set(c, u()); for (let k = u(); k > 0; k--) { const a = u(), b = u(); f.pairs.set(a * 4096 + b, z() / 1000); } faces.push(f);
  }
});

/** signs that the typeface does not have, as one outline drawn by the phone: a Chinese sign, an Arabic or Hindi word (its letters hang together) */
const traced = new Map<string, Sign>();
function trace(t: string): Sign {
  let s = traced.get(t); if (s) return s; const S = 128, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, font = `900 ${S}px ${/^ja/i.test(document.documentElement.lang) ? '"Hiragino Mincho ProN", "Noto Serif CJK JP"' : '"Songti SC", "Noto Serif CJK SC"'}, "Noto Serif", Georgia, serif`; const way = () => { g.font = font; g.direction = fromRight(t) ? 'rtl' : 'ltr'; g.textAlign = 'left'; }; way(); const m = g.measureText(t), L = Math.ceil(m.actualBoundingBoxLeft) + 3, A = Math.ceil(m.actualBoundingBoxAscent) + 3; c.width = L + Math.ceil(m.actualBoundingBoxRight) + 3; c.height = A + Math.ceil(m.actualBoundingBoxDescent) + 3; way(); g.fillText(t, L, A);
  const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data, v = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * W + x) * 4 + 3]! / 255) - 0.5, next = new Map<number, [number, number, number]>();
  // the line where the ink is half as strong: from side to side through every square of four pixels. An edge is named by its pixel and its direction.
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const a = v(x, y), b = v(x + 1, y), e = v(x + 1, y + 1), f = v(x, y + 1), k = +(a > 0) + 2 * +(b > 0) + 4 * +(e > 0) + 8 * +(f > 0); if (!k || k === 15) continue; const id = (i: number, j: number, h: number) => ((j + 1) * (W + 2) + i + 1) * 2 + h, T: [number, number, number] = [id(x, y, 0), x + a / (a - b), y], R: [number, number, number] = [id(x + 1, y, 1), x + 1, y + b / (b - e)], B: [number, number, number] = [id(x, y + 1, 0), x + f / (f - e), y + 1], Q: [number, number, number] = [id(x, y, 1), x, y + a / (a - f)];
    const go = (p: typeof T, q: typeof T) => next.set(p[0], [q[0], p[1], p[2]]), way: Record<number, () => void> = { 1: () => go(T, Q), 2: () => go(R, T), 3: () => go(R, Q), 4: () => go(B, R), 5: () => { go(T, Q); go(B, R); }, 6: () => go(B, T), 7: () => go(B, Q), 8: () => go(Q, B), 9: () => go(T, B), 10: () => { go(R, T); go(Q, B); }, 11: () => go(R, B), 12: () => go(Q, R), 13: () => go(T, R), 14: () => go(Q, T) }; way[k]!();
  }
  const shape: Shape = []; while (next.size) { const r: number[] = []; let k: number | undefined = next.keys().next().value; while (k !== undefined && next.has(k)) { const [n, x, y]: [number, number, number] = next.get(k)!; next.delete(k); r.push(x, y); k = n; } const q = fewer(r, 0.35); if (q.length >= 6) shape.push(q.map((n, i) => (n + 0.5 - (i % 2 ? A : L)) / S)); }
  traced.set(t, s = { wide: m.width / S, shape, box: shape.length ? bounds(shape) : [0, 0, 0, 0] }); return s;
}
/** a ring with only the points it needs: no point that is left out lies further than e from it */
function fewer(r: number[], e: number): number[] {
  const n = r.length / 2, keep = new Uint8Array(n), run = (a: number, b: number) => { let m = 0, at = -1; const x = r[a * 2]!, y = r[a * 2 + 1]!, dx = r[(b % n) * 2]! - x, dy = r[(b % n) * 2 + 1]! - y, l = Math.hypot(dx, dy); for (let i = a + 1; i < b; i++) { const px = r[i * 2]! - x, py = r[i * 2 + 1]! - y, q = l < 1e-6 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / l; if (q > m) { m = q; at = i; } } if (m > e) { keep[at] = 1; run(a, at); run(at, b); } };
  keep[0] = keep[n >> 1] = 1; run(0, n >> 1); run(n >> 1, n); return r.filter((_, i) => keep[i >> 1]);
}

/** A row from right to left as it is seen, from left to right: in this order `row` sets its letters. */
const TURN: Record<string, string> = { '«': '»', '»': '«', '‹': '›', '›': '‹', '(': ')', ')': '(', '[': ']', ']': '[' };
export const seenAs = (t: string) => (fromRight(t) ? (t.match(/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]+(?:\s+[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]+)*|[\p{L}\p{N}]+(?:[\p{L}\p{N}\s.,’'&/-]*[\p{L}\p{N}])?|\s+|./gsu) ?? []).reverse().map(r => TURN[r] ?? r).join('') : t);

export interface Type {
  /** how large, in points (height of the em) */ size: number;
  /** the place: x of the left edge, the middle or the right edge of the ink, y of the line on which the letters stand */ x?: number; y?: number; by?: 'left' | 'middle' | 'right';
  weight?: Weight; /** more (or less) between the letters, in parts of the size (-0.012) */ track?: number;
  /** no two letters are closer than so many points: they are pieces of paper (0.95) */ air?: number;
  /** every i keeps its dot, beside an f too: each letter has its own color or place (always so when air is 0) */ dots?: boolean;
}
export interface Letter { sign: string; /** which sign of the text it is */ i: number; /** which word */ word: number; /** which row */ row: number; shape: Shape; /** left, top, right, bottom */ box: [number, number, number, number] }
interface Unit { t: string; i: number; word: number; s: Sign | null; code: number; /** cut to stand beside its neighbor */ cast?: string }
const JOINED = /[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\ufb1d-\ufdff\ufe70-\ufeff]/, DROP = /(\s*)([\p{Extended_Pictographic}\u200d\ufe0f\u{1f3fb}-\u{1f3ff}\u{1f1e6}-\u{1f1ff}]+)(?=(\s|\p{P}|$)?)/gu;
/** without the little pictures of the phone's keyboard, and without the space that would be left where one stood */
const clean = (t: string, f: Face) => t.normalize('NFC').replace(DROP, (all, space: string, q: string, next?: string) => (f.signs.has(q.codePointAt(0)!) ? all : next === undefined ? space : ''));
/** An f and the letter after it, cut for each other as printers cast them on one piece. Before an i its arm reaches further and is the dot of the i; before a tall stem it is shorter, and the stem loses the flag at its top. Else the f pushes the letter away and there is a hole in the word: f ix, f low. */
const casts = new Map<string, Sign>();
function cast(w: Weight, t: string, to: string, s: Sign): Sign {
  const key = `${w}${t}${to}`, old = casts.get(key); if (old) return old; const done = (shape: Shape) => { const o = { wide: s.wide, shape, box: bounds(shape) }; casts.set(key, o); return o; }, R = s.shape.map(r => Array.from(r));
  if (t !== 'f') { if (to === 'dot') return done(R.filter(r => r.some((v, i) => i % 2 && v > -0.4))); let stem = 1; R[0]!.forEach((v, i, r) => { if (i % 2 && v < -0.1 && v > -0.6) stem = Math.min(stem, r[i - 1]!); }); return done(R.map(r => r.map((v, i) => (i % 2 === 0 && r[i + 1]! < s.box[1] + 0.12 ? Math.max(v, stem) : v)))); }
  // the outline goes up the stem, over the arm (its highest point is a), around the ball at its end, into the notch (b) and down the stem (from c on)
  const r = R[0]!, n = r.length / 2, X = (k: number) => r[k * 2]!, Y = (k: number) => r[k * 2 + 1]!, by = to === 'dot' ? 0.1 : -0.022; let a = 0; for (let k = 1; k < n; k++) if (Y(k) < Y(a) || (Y(k) === Y(a) && X(k) > X(a))) a = k;
  let b = a; while (b < n - 1 && X(b) < s.box[2] - 1e-6) b++; while (b < n - 1 && Y(b + 1) >= Y(b)) b++; while (b < n - 1 && Y(b + 1) <= Y(b)) b++; let c = b; while (c < n - 1 && X(c + 1) <= X(c) && Y(c + 1) >= Y(c)) c++; if (a < 2 || c > n - 3 || X(b) - X(c) < 0.01) return done(s.shape);
  const x0 = X(c), from = x0 - 0.06; return done([r.map((v, i) => { const k = i >> 1; if (i % 2) return v; if (k >= a && k <= b) return v + by; if (k < a) { const q = Math.min(1, (v - from) / (X(a) - from)); return q > 0 && Y(k) < Y(b) ? v + by * q * q * (3 - 2 * q) : v; } return k <= c ? x0 + ((v - x0) * (X(b) + by - x0)) / (X(b) - x0) : v; })]);
}
/** a text as the pieces that are cut one by one */
function units(text: string, { weight: w = 0, air = 0.95, dots }: Omit<Type, 'size'>): Unit[] {
  const f = faces[w]!, o: Unit[] = []; let word = 0, i = 0; const all = [...clean(text, f)];
  while (i < all.length) {
    const t = all[i]!, code = t.codePointAt(0)!;
    if (/\s/.test(t)) { o.push({ t: ' ', i, word: word++, s: null, code: 32 }); i++; continue; }
    const s = f.signs.get(code); if (s) { o.push({ t, i, word, s, code }); i++; continue; }
    let e = i + 1; if (JOINED.test(t)) while (e < all.length && (JOINED.test(all[e]!) || (/\s/.test(all[e]!) && e + 1 < all.length && JOINED.test(all[e + 1]!)))) e++; else while (e < all.length && /\p{M}/u.test(all[e]!)) e++;
    const q = all.slice(i, e).join(''); o.push({ t: q, i, word, s: trace(q), code: 0 }); i = e;
  }
  // in Turkish and its sisters an i without its dot is another letter
  if (air > 0) o.forEach((q, k) => { const n = o[k + 1]; if (q.t !== 'f' || !n?.s) return; const to = /^[ij]$/.test(n.t) ? (dots || /^(tr|az|crh|tt|kk)/i.test(document.documentElement.lang) ? '' : 'dot') : /^[lbhk]$/.test(n.t) ? 'stem' : ''; if (!to) return; q.s = cast(w, 'f', to, q.s!); n.s = cast(w, n.t, to, n.s); q.cast = n.cast = to; if (to === 'dot') n.code = 0x131; });
  return o;
}
/** between two words, in parts of the size, on top of the space of the typeface */
const WORD = 0; const near = new Map<string, number>();
/** Where the signs stand, in parts of the size, and how wide the ink is */
function places(u: Unit[], { size, weight = 0, track = -0.012, air = 0.95 }: Type) {
  // in French a mark « stands apart from the words
  const f = faces[weight]!, need = air / size, xs: number[] = [], apart = /^fr/i.test(document.documentElement.lang) ? 0.11 : 0; let x = 0, more = 0, last = -1, a = Infinity, b = -Infinity;
  u.forEach((q, k) => {
    if (q.s) {
      if (last >= 0 && air > 0) {
        const o = u[last]!, dx = x + more - xs[last]!, key = `${weight}${o.t}${o.cast ?? ''}\n${q.t}${q.cast ?? ''}\n${dx.toFixed(4)}\n${need.toFixed(4)}`; let push = near.get(key);
        if (push === undefined) { push = 0; if (dx + q.s.box[0] - o.s!.box[2] < need) for (let n = 0; n < 30; n++) { const d = gap(o.s!.shape, moved(q.s.shape, dx + push, 0), need); if (d >= need - 1e-4) break; push += Math.max(0.0006, (need - Math.max(d, 0)) * 0.6); } near.set(key, push); }
        more += push;
      }
      xs[k] = x + more; if (q.s.shape.length) { a = Math.min(a, xs[k]! + q.s.box[0]); b = Math.max(b, xs[k]! + q.s.box[2]); } last = k;
    } else xs[k] = x + more;
    const n = u[k + 1]; x += (q.s ? q.s.wide : (f.signs.get(32)?.wide ?? 0.25) + WORD) + track + (apart && q.s && n?.s && (q.t === '«' || n.t === '»') ? apart : 0) + (n && q.code && n.code ? f.pairs.get((f.left.get(q.code) ?? 0) * 4096 + (f.right.get(n.code) ?? 0)) ?? 0 : 0);
  });
  return { xs, a: a > b ? 0 : a, b: a > b ? 0 : b };
}
/** how wide the ink of a text is, in points */
export function wide(text: string, o: Type) { const q = places(units(text, o), o); return (q.b - q.a) * o.size; }
/** One row of letters, set by its ink. Every letter is a shape of its own, ready for `sheet.cut`. */
export function row(text: string, o: Type, n = 0): Letter[] {
  const { size, x = 0, y = 0, by = 'left', weight = 0 } = o, u = units(text, o), { xs, a, b } = places(u, o), left = x - (by === 'middle' ? (b - a) / 2 : by === 'right' ? b - a : 0) * size - a * size, r: Letter[] = [];
  u.forEach((q, k) => { if (q.s?.shape.length) { const shape = moved(q.s.shape, left + xs[k]! * size, y, size); r.push({ sign: q.t, i: q.i, word: q.word, row: n, shape, box: bounds(shape) }); } }); return r;
}
/** the size at which the ink of a text is so wide, but never larger than most */
export function fit(text: string, width: number, most = 1e3, o: Omit<Type, 'size'> = {}) { let s = Math.min(most, 100); for (let k = 0; k < 6; k++) s *= width / Math.max(1, wide(text, { ...o, size: s })); return Math.min(most, s); }
/** A text in as many rows as are given at most: broken where it can stay as large as `size`, or as large as possible when no break lets it (never wider than `width`); then the rows are as even as possible, and none ends with a short word that belongs to the next one (`toll` in words.ts, the same for Blocks). The rows come as they are seen: `row` can set them. */
export function broken(text: string, width: number, rows: number, o: Type): { rows: string[]; size: number } {
  const w = parts(clean(text, faces[o.weight ?? 0]!)), lost = toll(w.map(t => t.trim()), document.documentElement.lang), some = (a: number, b?: number) => seenAs(w.slice(a, b).join('').trim()), W = new Map<string, number>(), long = (s: string) => { let v = W.get(s); if (v === undefined) W.set(s, v = wide(s, o)); return v; }; let best: string[] = [some(0)], score = Infinity;
  const go = (from: number, r: string[], q: number[]) => {
    if (from === w.length) { const l = r.map(long), size = Math.min(1, width / Math.max(...l)), mean = l.reduce((a, b) => a + b, 0) / l.length, s = (1 - size + lost.all(q) + l.reduce((c, v, k) => c + lost.row(q[k]!, q[k + 1] ?? w.length, v / mean), 0)) * 60 + r.length * 0.3 + l.reduce((q, v) => q + ((v - mean) / width) ** 2, 0) + r.slice(0, -1).filter(t => /(^|\s)\p{Ll}{1,4}$/u.test(t)).length * 0.5; if (s < score) { score = s; best = r; } return; }
    if (r.length === rows) return; for (let e = w.length; e > from; e--) { const t = some(from, e); if (r.length + 1 === rows && e < w.length) break; if (long(t) > width * 2.4 && e > from + 1) continue; go(e, [...r, t], [...q, from]); }
  };
  go(0, [], []); const size = Math.min(...best.map(t => fit(t, width, o.size, o))); return { rows: best, size };
}
/** several rows under each other; y is where the first one stands, lead the step from row to row in parts of the size (1.17) */
export const block = (rows: string[], o: Type, lead = 1.17): Letter[] => rows.flatMap((t, k) => row(t, { ...o, y: (o.y ?? 0) + k * lead * o.size }, k));
/** 4812 -> "4,812", as the language of the story writes it */
export const digits = (n: number, lang = 'en') => { try { return n.toLocaleString(lang); } catch { return n.toLocaleString('en'); } };
