import { cl, out, p, smooth } from '../fit';
import type { Beat, Story } from '../format';
import type { Shot } from '../screen';
import { Scene } from './scene';
import { cut as triangles, gap, moved, type Ring, type Shape } from './shape';
import { bump, near, Sheet, type Light, type Paper, type Piece, type Way } from './sheet';
import { COUNTED, pieces, SOLID, split, toll } from '../words';
import { row, wide, type Letter, type Type, type Weight } from './type';

/** A part of a text that stays whole in a row: a word, or a sign of a language that has no spaces. */
interface Part { t: string; /** there is a space before it */ gap: boolean; /** how wide its ink is, in sizes */ em: number }
export interface Said { parts: Part[]; /** it is read from right to left */ rtl: boolean; type: Omit<Type, 'size'>; /** the space between two words, in sizes */ space: number; /** how high its ink stands above the line and hangs below it, in sizes */ up: number; down: number; /** the step from row to row, in sizes, at least */ step: number }
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/, OTHER = /[\u0900-\u0dff]/, HAN = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;
/** Reads a text for the scenes that break it into rows themselves. marks = the quotation marks it gets, most = no word is wider than so many sizes: a longer one is cut in two. Yields while the phone draws signs that the typeface does not have. */
export function* said(text: string, type: Omit<Type, 'size'>, marks = '', most = 1e3): Generator<void, Said> {
  const em = (t: string) => wide(t, { ...type, size: 100, air: 0 }) / 100, parts: Part[] = [], rtl = RTL.test(text), [open = '', close = ''] = [...marks];
  for (const w of text.normalize('NFC').replace(/'/g, '’').trim().split(/\s+/)) {
    let gap = parts.length > 0; for (const t of pieces(w)) {
      const e = em(t); if (rtl || SOLID.test(t)) yield; if (e <= 0) continue; const n = Math.ceil(e / most), all = [...t], many = rtl || n < 2 ? [t] : split(all, n);
      const before = parts.at(-1); if (before && /\d$/.test(before.t) && t.length < 3 && COUNTED.test(t)) { before.t += (gap ? ' ' : '') + t; before.em = em(before.t); gap = false; continue; }
      for (const u of many) { parts.push({ t: u, gap, em: many.length > 1 ? em(u) : e }); gap = false; }
    }
  }
  // the marks belong to the first and the last word. From right to left “ and ” keep their form, « and » are turned around, as everywhere in that line
  if (!parts.length) parts.push({ t: '', gap: false, em: 0 }); const a = parts[0]!, z = parts.at(-1)!; if (open) { a.t = open + a.t; z.t += close; a.em = em(a.t); z.em = em(z.t); }
  let up = 0, down = 0; for (const q of parts) for (const l of row(q.t, { ...type, size: 1, air: 0 })) { up = Math.max(up, -l.box[1]); down = Math.max(down, l.box[3]); }
  return { parts, rtl, type, space: (type.weight ? 0.24 : 0.22) + 2 * (type.track ?? -0.012), up, down, step: rtl || SOLID.test(text) || OTHER.test(text) ? Math.max(0.8, (up + down) * (HAN.test(text) ? 1.05 : 0.9)) : 0.79 };
}
const MIRROR: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[', '«': '»', '»': '«', '‹': '›', '›': '‹' };
/** the parts of one row as they stand from right to left: words in the letters of that language, runs of others as they are, and the marks around them */
function turned(r: Part[]): { t: string; gap: boolean }[] {
  const o: { t: string; gap: boolean; plain: boolean }[] = [];
  for (const { t, gap } of r) { const m = /^([\p{P}]*)(.*?)([\p{P}]*)$/su.exec(t)!, plain = !RTL.test(t); if (plain && o.at(-1)?.plain && gap && !m[1]) { o.at(-1)!.t += ' ' + t; continue; } let g = gap; for (const [s, inner] of [[[...m[1]!].map(c => MIRROR[c] ?? c).reverse().join(''), false], [m[2]!, plain], [[...m[3]!].map(c => MIRROR[c] ?? c).reverse().join(''), false]] as const) if (s) { o.push({ t: s, gap: g, plain: inner }); g = false; } }
  return o;
}
const line = (r: Part[]) => r.map((q, i) => (i && q.gap ? ' ' : '') + q.t).join('');
/** a letter at another place */
export const at = (l: Letter, x: number, y: number): Letter => ({ ...l, shape: moved(l.shape, x, y), box: [l.box[0] + x, l.box[1] + y, l.box[2] + x, l.box[3] + y] });
/** one row, set by its ink like `row` of type.ts */
export function setRow(s: Said, r: Part[], o: Omit<Type, 'weight' | 'track'>, n = 0): Letter[] {
  const type = { ...s.type, ...o }; if (!s.rtl) return row(line(r), type, n); const { size, x = 0, by = 'left' } = type, all: Letter[] = []; let right = 0, word = 0;
  for (const q of turned(r)) { const l = row(q.t, { ...type, x: 0, by: 'left' }, n); if (!l.length) continue; if (all.length) right -= size * (q.gap ? s.space : 0.05); if (q.gap) word++; const w = Math.max(...l.map(v => v.box[2])); all.push(...row(q.t, { ...type, x: right - w, by: 'left' }, n).map(v => ({ ...v, word: v.word + word }))); right -= w; }
  const dx = by === 'left' ? x - right : by === 'right' ? x : x - right / 2; return all.map(v => at(v, dx, 0));
}
/** how wide the ink of a row is */
export const long = (s: Said, r: Part[], size: number) => (s.rtl ? setRow(s, r, { size }).reduce((m, l) => Math.max(m, l.box[2]), 0) : wide(line(r), { ...s.type, size }));
/** about how wide a row is, in sizes */
export const about = (s: Said, r: Part[]) => r.reduce((w, q, i) => w + q.em + (i ? (q.gap ? s.space : 0.03) : 0), 0);
/** where a sentence breathes: after a comma, after its time, after its date, or after "12 minutes later" */
const LATER = /^(?:later|después|depois|dopo|später|danach|après|senere|senare)$/iu, MORE = /^(?:más|plus|mais|più|daha)$/iu, TIME = /\d[:.h]\d\d\P{L}*$/u, breath = (s: Said): number => { const t = s.parts.map(q => q.t), half = (i: number) => (/^(\p{Lu}\p{Lu}|[ap]\.?m\.?|Uhr|h|बजे|صباح[اً]*|مساءً?|[صم])$/u.test(t[i + 1] ?? '') ? i + 2 : i + 1), c = t.findLastIndex((v, i) => i < t.length - 1 && /[,，、،]$/.test(v)), a = t.findLastIndex(v => TIME.test(v)), b = t.findLastIndex((v, i) => /\d/.test(v) && (s.parts[i + 1]?.gap === true || (i < t.length - 1 && /\d ?[^\d\s]{1,2}$/.test(v) && HAN.test(v)))); /* "October 21" ends with its number, "21 October" and "21 de octubre" with the word after it */ const day = (i: number) => (!i && LATER.test(t[2] ?? '') ? 3 : !i && MORE.test(t[2] ?? '') ? 4 : i > 1 && /^\p{Lu}\P{N}{2}/u.test(t[i - 1]!) ? i + 1 : /^(de|of|d’)$/i.test(t[i + 1] ?? '') ? i + 3 : /^\p{L}{3}/u.test(t[i + 1] ?? '') ? i + 2 : half(i)), to = c >= 0 ? (/^\d{4}\P{L}*$/u.test(t[c + 1]!) ? c + 2 : c + 1) : a >= 0 ? half(a) : b >= 0 ? day(b) : -1; return to < t.length ? to : -1; };
/** what these rows lose, in parts of the size: by where they end (`toll` in words.ts, the same for Blocks), and by more than one that holds a word alone, but for a text of two words */
export function lost(s: Said, rows: Part[][]): number { const t = toll(s.parts.map(q => q.t), document.documentElement.lang), mean = about(s, s.parts) / rows.length, q: number[] = []; let i = 0, v = 0; for (const r of rows) { q.push(i); v += t.row(i, i + r.length, about(s, r) / mean); i += r.length; } return v + t.all(q) + 0.1 * Math.max(0, rows.filter(r => r.length === 1).length - (s.parts.length > 2 ? 1 : 2)); }
/** The best way to break it into so many rows: the longest one as short as it can be, or a little longer where the rows then end better, and all others as even as they can be. A sentence has `room`: its rows may be so long, and then it is broken where it breathes. */
export function broken(s: Said, rows: number, room = 0): Part[][] | null {
  const n = s.parts.length; if (rows > n) return null; const w = (a: number, b: number) => about(s, s.parts.slice(a, b)), W = Array.from({ length: n + 1 }, (_, a) => Array.from({ length: n + 1 }, (_, b) => (b > a ? w(a, b) : 0)));
  // most[k][b] = the longest of k rows that hold the first b parts, at best
  const most: number[][] = [Array.from({ length: n + 1 }, (_, b) => (b ? 1e9 : 0))]; for (let k = 1; k <= rows; k++) most.push(Array.from({ length: n + 1 }, (_, b) => { let v = 1e9; for (let a = k - 1; a < b; a++) v = Math.min(v, Math.max(most[k - 1]![a]!, W[a]![b]!)); return v; }));
  const least = Math.max(room, most[rows]![n]! * 1.001), stop = room ? breath(s) : -1, t = toll(s.parts.map(q => q.t), document.documentElement.lang), mean = W[0]![n]! / rows; let best: { v: number; o: Part[][] } | null = null;
  for (const M of [least, ...(room ? [] : [...new Set(W.flat())].filter(w => w > least && w < least * 1.4).sort((a, b) => a - b))]) {
    if (best && 1 - least / M >= best.v) break; const cost: number[][] = [Array.from({ length: n + 1 }, (_, b) => (b ? 1e9 : 0))], from: number[][] = [[]];
    for (let k = 1; k <= rows; k++) { cost.push([]); from.push([]); for (let b = 0; b <= n; b++) { let v = 1e9, at = 0; for (let a = k - 1; a < b; a++) if (W[a]![b]! <= M) { const c = cost[k - 1]![a]! + (room ? 1 : 0.3) * (1 - W[a]![b]! / M) ** 2 + (stop > 0 && b === stop ? -0.5 : stop > 0 && b === stop - 1 && /\d/.test(s.parts[b - 1]!.t) ? 0.5 : 0) + t.row(a, b, W[a]![b]! / mean); if (c < v) { v = c; at = a; } } cost[k]![b] = v; from[k]![b] = at; } }
    const o: Part[][] = [], q: number[] = []; for (let k = rows, b = n; k > 0; k--) { const a = from[k]![b]!; o.unshift(s.parts.slice(a, b)); q.unshift(a); b = a; } const v = 1 - least / M + cost[rows]![n]! + t.all(q); if (!best || v < best.v - 1e-9) best = { v, o };
  }
  return best!.o;
}
/** how much farther big type stands under a tail of the row above it: closer, the tail looks like an accent on the letter under it */
export const tail = (l: Letter, base: number, size: number) => (size > 40 && l.box[3] - base > size * 0.1 ? size * 0.06 : 0);
/** Rows under each other, centered or not. y = where the first one stands. They come as close as the letters let them: between two of them there is always a visible gap. */
export function* stack(s: Said, rows: Part[][], size: number, x: number, y: number, by: 'left' | 'middle' | 'right', air: number, lead = s.step): Generator<void, (Letter & { base: number })[]> {
  const set: Letter[][] = [], need = Math.max(size > 40 ? 3.2 : 2.2, size * 0.05); let step = lead * size; for (const [k, r] of rows.entries()) { set.push(setRow(s, r, { size, x, by, y: 0, air }, k)); yield; }
  for (let k = 1; k < rows.length; k++, yield) for (const a of set[k - 1]!) for (const b of set[k]!) if (a.box[2] + need > b.box[0] && b.box[2] + need > a.box[0]) for (let n = 0, far = tail(a, 0, size); n < 12 && a.box[3] + need > b.box[1] + step - far; n++) { const g = gap(a.shape, moved(b.shape, 0, step - far), need); if (g >= need - 0.05) break; step += Math.max(0.3, need - Math.max(0, g)); }
  return set.flatMap((ls, k) => ls.map(l => ({ ...at(l, 0, y + k * step), base: y + k * step })));
}
/** the sentence before the big part: as few rows as let it stay about as large as in the designs */
export function sentence(s: Said, width: number, size: number): { rows: Part[][]; size: number } { for (let k = 1; ; k++) { const rows = broken(s, k, width / size / 0.9), next = k < 4 && k < s.parts.length; if (!rows) return { rows: [s.parts], size: Math.min(size, width / about(s, s.parts)) }; const z = Math.min(size, ...rows.map(r => width / (long(s, r, size) / size))); if (z > size * 0.89 || !next) return { rows, size: z }; } }

const BLUE = '#3656C5', BUTTER = '#F4BE00', INK = '#1D1A17', WHITE = '#FFFFFF', LEAD = 32.3, END = 682;
/** the colors of a pair: the upper paper, its cut edge, the paper under its color, that one's edge, what is written on it, and what is written on the sheet below */
interface Tone { top: string; rim: string; under: string; skin: string; ink: string; said: string }
/** The torn edge as it runs through the page, 0 = the middle of the tear: where the yellow ends, where the paper under the yellow ends, where the white inside ends. The first number is the height at the left, then steps to the right and down, in tenths of a point. */
const CODE = [[112, '4S,X(S,N(Q,T,M0M8N(Q0V<L,QTZ4P8K0Q0U0P0U<UH^0Q0T0P,R,Q,V0T,P0M0U(Q(P,R,T,Y(R8N,Q4S,T<Q0T0Q8U,O0X4T4X(R,O,Q@Z0O<Q0N8S4W0O0Z(S,R0P0V(O,H4E,M(T(R,O,R,Q,O0J@V0O(O,F,P4M(R(P,I0J8C(Q,M(R(P8J0P0T0R0J0Q0I,Q@V,T4R<P8U,U0K0U,N<P0N,M0D(O,S0X0R,V(Q,N,Q,M,I,C<1,D</0H,G(N(Q,R0X,R8H0T4O4K0O0J0Q,O0S8P,T0X(R8I0M0I(P,S,O0S0F0N8I(R4](S8O0Q0U0R,T0Q0S<c,T(Q,M(Q4P8S(R8Z0Q0U,O(Q0U,R0U,Q0V0U8Q0J(Q,W0Q8V0R0M0S,S0O0U0P,N8O(P8A0Q0N,S(Q,N(R,V0N,V(R,Q0U0O,Q(S0Z(R,Q,O0R0S,O,R,M4C(Q4S4N,N0Q0O,J(P,S@R@J0S,T4Q,S8^(O<N0M<M,O,Q0E,L,N0O0K(N8:<+8/0;0E,D(N4M4N,T0K,O4P<E(P,P,R,P0U,P(Q0I,R0O0U,Q8_(R,Q0M0S(O,K,T(P,K(P,S0Z0Q0U0Q,O0W,P0U(P,L(PLT0K,T(Q,L0R0L0R,M0S0K8M0L,K8P8R4T0M4N,U,P(S(Q0O4U0N,S<Q8X0Q0U0R,U<M(O(Q,V(Q,N8A,R0O,Q0M,M0L0O0L,R(O,J(O,R(P,M,J,M4L0N4J(N0D(N8I,J(P4L(Q,W,S(Q0MHF,M0G,S(P8I0O0P,M4O0Q8K,M(P0V,Q(Q0K0N<U8J4Q0L0Q0N<V<S0U<U<[<Q0S0K<M0T<P0O8Q8N'], [121, '(R,O(Q,X(R(R,O,S8H8M(R0Z(R,Q,J0O8Z0X8T,Q,M,O,L(P,Q0U0Q0S0Q0UHe(R,N(P0S0T0N,W(Q0Q4O,T4Y0T,W(Q,J4M,Q0S,U0T,P(R,W(R,M0T8O<[8[(Q,N(P,S0Q0S0P,T0R4O0R0Q<Z,W(S(P8L,S(Q4?0G,N,V4T4N0J@W(P0K,H0O,S,O0K0M4B(P(Q,L(R(P,L,O0K(P0V,R(P,M(P0U(O,J(P,Q4T,O,S4R,N0O(R,T,Q0V0S,W(R,M4M,Q0M0H,I(P,S0V,O(R,U8O,M,J8.4;,H4<,I4C(O,P(R4[(Q8E<R0I,O(Q,T0Q,Q(P,KDV(R,W0Q8K<C(P,R,M,O(O0G8I(Q0R8[0P,Q0O0U0R,S8R(R<c,U(P,M(Q8S,Q0U8_(RHN0R4V,Q(R,W,Q(R4S,P,K(Q,V0Q0T,T<O,S<Q8T(P,M(Q,P,S(P(N4B(P,U0Q,V(Q,L0R0N,U(R,Q0S0P,T(S,Z(T(Q,O0K0R(T(Q,Q(Q(P,L0G(P0V,Q4J,K0Q0O,K(P,S<Q,T,O4J0S,T4Q,R4^(R(O8N0N0S4O0N(R(O,H(N0J(P,S(Q,M(N8886<)0;,G0>(O,R0O,M4P,N@S8C(P0P4T4V(R0H0P,Q8O(S4a(S(P0J4L0I,V(R,L(Q,S0X<T8N0V,Q(R,V(P,I8Q0M0R0K0S,L0V0K(P4Q,U(Q8C(P,O8E8O8R4U0L4O(T(R,O(S(R0O4T0O,S<P8X0Q(S,X,R0U0J0R(O(R,W(Q,N(N,F,J,S0O,Q0M,L0L0P0L,R(O,I(P,R0K,J,M,N,Q(O,O4I8D8K,J8J(Q,Z(S,R0K8M0L8C(P,X(R8E0M,R(O,I@Q,O4N0L0P8K4N,R0P8L4R,M(P,T(P0L(P0R8U0Q0V<U@^4S,P,T(R,N<LLW(P,N4P8N'], [144, '(O0R0Q0N0VD]@V<]TZ4P8K0Q0U0P0U<UH^0Q0T0P,R<P0R8U4S<R@V0U0R0T0R0T0Q0S0N,Q4V0S0W0V0S<Y0O<Q0N4R,S0V0O0Z(S,R0P0V(O,H4E,M<S0J0O0T,R0S0O(O0@(P8T(P,I,L4C0O0I0Q0M4R,S0R0J0Q0I,Q4S,S(Q0B(O,O8U8Q,S0T0Q8S,O8H0OHF<P0K0O(N4?4=D+4B0K,O@O<L0P0O<R0O4Q0NDD0PPF,Q,S0N0P0T0Q<YHU0Q0O<J0W0S0R<]0P0U,R(R8d(S(P,N0N0R0X(Q,N<P0N,Q,T,W0W0S0Z0T0M0I(Q,T0N0S<G@O8M0G(PPM0O0T<N0U0R0X0Q0S0U,S(Q(O4F0M<Y0O0L0N(Q0V0O4S4R(P0J(Q,Q0U0M0P0N0S0J<N0M<M0N0T(Q,N0P0L8@0D(K0:060B0;0@<=0K4M8P0O0R4O,N0O(R@[0T(Q0O0T0O0UHV<L<P@WLW4P0S<Q0P0N0R0Q0O0S0R0KPK<H,O8P8R4T0M<M0W(Q,P0K0N0M0W8U@[0W0J0U8P(R0X(Q,N<><4(P(Q4U(P8I0Q4E0K,P0U(P8G0M,N4D0N0E0H4J4M8R,P0U0M0J0T,P@A0Q0N<V4Q8K,M(P0V,Q(Q0K0N0R<N<P0L0Q0N<V<S0U<U<[<Q0S0K8N(P0T@P8M8K,Q']] as const;
const SIGNS = Array.from({ length: 92 }, (_, i) => i + 35).filter(c => c !== 39 && c !== 92).map(c => String.fromCharCode(c)).join('');
const edge = ([y, code]: readonly [number, string]) => { const o = [-40, y / 10]; for (let i = 0, a = -400, b = y; i < code.length; i += 2) { a += SIGNS.indexOf(code[i]!); b += SIGNS.indexOf(code[i + 1]!) - 45; o.push(a / 10, b / 10); } return o; };
/** its slow course, every 12.8 points from -40 on */
const SLOW = [17, 17.6, 17.7, 18.5, 21, 23.9, 24.8, 23.1, 20.3, 18.3, 17.4, 16.3, 4.4, 2.1, 1, 0.9, 2.7, 4.9, 5.1, 3.1, 1.2, 0.4, -0.9, -5.8, -17.1, -17.8, -17.1, -17, -19.1, -21.3, -20, -19.2, -24.9, -29.2, -31.9, -33.2, -34, -34.5], slow = (x: number) => { const u = cl((x + 40) / 12.8, 0, SLOW.length - 1.001), i = Math.floor(u), a = SLOW[i]!, b = SLOW[i + 1]!; return a + (b - a) * (u - i); };
const across = (e: number[], x: number) => { let a = 0, b = e.length / 2 - 1; while (b - a > 1) { const m = (a + b) >> 1; if (e[m * 2]! <= x) a = m; else b = m; } const x0 = e[a * 2]!, x1 = e[b * 2]!; return e[a * 2 + 1]! + ((e[b * 2 + 1]! - e[a * 2 + 1]!) * cl((x - x0) / (x1 - x0 || 1))); };
const RISE = 3.4, WIDE = 80;

/** One yellow sheet comes down over everything and carries the first sentence, word by word. A beat. Then it is ripped from left to right, the lower part swings down and away, and the blue sheet under it had the other sentence all along. */
export class Flip extends Scene {
  static color = BLUE; static tone: Tone = { top: BUTTER, rim: '#FFE7A6', under: '#FFEFC4', skin: '#FFF4D8', ink: INK, said: WHITE }; static light: Partial<Light> = { az: 126, el: 34, sun: 4.15, color: '#FFFDF8', sky: '#FFFFFF', strength: 0.64 }; dur = 3;
  private mid = 314; private upper: Curl[] = []; private low: Curl[] = []; private lead: Curl[] = []; private words: Curl[][] = []; private blue: Piece[] = []; private rip = 1.75; private starts: number[] = [];
  /** the story bar stands on the upper sheet, which is light in both pairs */ constructor(shot: Shot, beat: Beat, story: Story) { super(shot, beat, story); shot.dark = true; }
  protected *cut() {
    const { color, light, tone } = this.constructor as typeof Flip, b = this.beat, s = new Sheet(color, light), marks = b.q ? this.story.marks ?? '“”' : '', say = { weight: 1 as Weight }, big = { weight: 0 as Weight, track: -0.03 };
    const la = yield* said(b.a!, say), lb = yield* said(b.a2!, say), qa = yield* said(b.b!, big, marks, 366 / 46), qb = yield* said(b.b2!, big, marks, 366 / 46), sa = sentence(la, 362, LEAD); yield; const sb = sentence(lb, 362, LEAD), small = Math.min(sa.size, sb.size), step = small * 1.009; yield;
    // How many rows, and how large: every number of rows for both halves, as large as the width lets them be, and not larger than one common size when they are too high together. The best is where both are largest.
    const GAP = 16, fixed = 69 + 140 + 2 * GAP + (sa.rows.length + sb.rows.length - 2) * step, tall = (q: Said, S: number, k: number) => q.up * S + (k - 1) * (q.step + 0.05) * S, room = END - fixed; let best = { v: -1e9, a: [] as Part[][], b: [] as Part[][], A: 0, B: 0 };
    const fits = function* (q: Said) { const o: { r: Part[][]; k: number; f: number; l: number }[] = []; for (let k = 1; k <= 7; k++, yield) { const r = broken(q, k); if (r) o.push({ r, k, f: Math.min(210, ...r.map(v => 366 / about(q, v))), l: lost(q, r) }); } return o; }, Fa = yield* fits(qa), Fb = yield* fits(qb);
    for (const { r: a, k: i, f: fa, l: u } of Fa) for (const { r: c, k: j, f: fc, l: w } of Fb) {
      let lo = 0, hi = 210; for (let n = 0; n < 18; n++) { const m = (lo + hi) / 2; if (tall(qa, Math.min(m, fa), i) + tall(qb, Math.min(m, fc), j) > room) hi = m; else lo = m; }
      const A = Math.min(lo, fa), B = Math.min(lo, fc), v = Math.log(A) + Math.log(B) + 0.6 * Math.log(Math.min(A, B)) + 0.25 * Math.log((A / fa) * (B / fc)) - 2 * (u + w); if (v > best.v + 1e-6) best = { v, a, b: c, A, B };
    } yield;
    const exact = function* (q: Said, rows: Part[][], z: number) { for (let n = 0; n < 2; n++, yield) z = Math.min(z, ...rows.map(r => (z * 366) / long(q, r, z))); return z; }; let A = yield* exact(qa, best.a, best.A * 1.03), B = yield* exact(qb, best.b, best.B * 1.03);
    // where the rows stand: the tear keeps its distance from the last letters above it and from the first ones below it
    const over = (ls: Letter[], up: number) => ls.reduce((m, l) => { for (let x = l.box[0]; ; x += 6) { const at = Math.min(x, l.box[2]); m = Math.max(m, up > 0 ? l.box[3] - slow(at) : slow(at) - l.box[1]); if (x >= l.box[2]) return m; } }, -1e9);
    /** a half: the sentence stands on 0, and the quote under it */
    const pair = function* (say: Said, rows: Part[][], q: Said, big: Part[][], size: number) { const l = yield* stack(say, rows, small, 201, 0, 'middle', 0.5, step / small), base = (rows.length - 1) * step, y = base + Math.max(GAP, l.reduce((m, v) => Math.max(m, v.box[3]), 0) - base + 6) + q.up * size; return { l, q: yield* stack(q, big, size, 201, y, 'middle', 1.7) }; };
    type Set = (Letter & { base: number })[]; let one!: { l: Set; q: Set }, two!: typeof one, c = 0, d = 0, left = 0; const base = (ls: { base: number }[]) => Math.max(...ls.map(l => l.base));
    for (let n = 0; n < 5; n++) {
      one = yield* pair(la, sa.rows, qa, best.a, A); yield; two = yield* pair(lb, sb.rows, qb, best.b, B); yield; c = Math.max(base(one.q) + 60, over(one.q, 1) + 25); d = Math.max(76, over(two.l, -1) + 36); const end = Math.max(base(two.q), Math.max(...two.q.map(l => l.box[3])) - 20); left = END - 69 - c - d - end; if (left > -3) break;
      const top = Math.max(A, B) * (1 + (left - 0.5) / (tall(qa, A, best.a.length) * (A >= B ? 1 : A / B) + tall(qb, B, best.b.length) * (B >= A ? 1 : B / A))); A = Math.min(A, top); B = Math.min(B, top);
    }
    // room that is left goes above and below both halves
    const g = Math.max(0, left), y = 69 + g * 0.22, y3 = (this.mid = y + c + g * 0.26) + d + g * 0.26, mid = this.mid, put = (ls: Letter[], dy: number) => ls.map(l => at(l, 0, dy)), { l: l1, q: q1 } = one, { l: l2, q: q2 } = two;
    // the sheet that lies there at the end, in three layers: the white inside, the paper under the color, the color
    const [skin, half, tear] = CODE.map(edge) as [number[], number[], number[]], here = (e: number[]) => e.map((v, i) => (i % 2 ? v + mid : v)), back = (e: number[]) => { const o: number[] = []; for (let i = e.length - 2; i >= 0; i -= 2) o.push(e[i]!, e[i + 1]!); return o; }, band = Array.from({ length: 101 }, (_, i) => { const x = -40 + i * 4.82; return [x, across(skin, x) + mid - 2.2]; }).flat(), paper = { step: 7 };
    // in small steps: first its triangles, then its paper
    const laid = function* (shape: Shape, o: Paper, below = false) { triangles(shape); yield; const q = s.cut(shape, o); yield; const c = new Curl(q, mid, below); yield; return c; };
    this.upper.push(yield* laid([[...band, ...back(here(tear))]], { ...paper, color: '#FFFCF3', z: 2.2, thick: 1, grain: 0.35, edge: { w: 0, color: WHITE } }));
    this.upper.push(yield* laid([[...band, ...back(here(half))]], { ...paper, color: tone.under, z: 3, thick: 0.4, edge: { w: 0, color: tone.skin } }));
    this.upper.push(yield* laid([[-40, -120, 442, -120, ...back(here(skin))]], { step: 13, color: tone.top, z: 3.6, thick: 0.5, edge: { w: 0, color: tone.rim } }));
    this.upper.push(new Curl(hairs(s, here(tear)), mid)); yield;
    // the lower part, which is gone at the end: it fits the edge of the yellow paper exactly
    let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, noise = (w: number) => { const v = Array.from({ length: Math.ceil(500 / w) + 2 }, () => rnd() * 2 - 1); return (x: number) => { const u = (x + 41) / w, i = Math.floor(u); return v[i]! + (v[i + 1]! - v[i]!) * (u - i); }; }, [n1, n2, n3] = [noise(30), noise(7), noise(2)], top: number[] = [], under: number[] = [];
    for (let x = -40; x <= 442; x += 1.6) { const e = across(skin, x) + mid; top.push(x, e - Math.max(0.8, 3.2 + 1.4 * n1!(x) + 0.9 * n2!(x) + 0.6 * n3!(x))); under.push(x, e + 1.2); }
    this.low.push(yield* laid([[...here(skin), 442, 890, -40, 890]], { step: 13, color: tone.top, z: 3.8, thick: 0.3, edge: { w: 0, color: tone.rim } }, true));
    this.low.push(yield* laid([[...top, ...back(under)]], { ...paper, color: '#FFFCF3', z: 2.6, thick: 0.5, grain: 0.35, edge: { w: 0, color: WHITE } }, true));
    // the words
    for (const [i, l] of put(l1, y).entries()) { this.lead.push(new Curl(s.cut(l.shape, { color: tone.ink, z: 4.4, thick: 0.9 }), mid)); if (i % 8 === 7) yield; } yield; const words = new Map<string, Curl[]>();
    for (const [i, l] of put(q1, y).entries()) { const reach = l.box[3]! > mid + Math.min(slow(l.box[0]), slow(l.box[2])) - 92, k = `${l.row} ${l.word}`; words.set(k, [...(words.get(k) ?? []), new Curl(s.cut(l.shape, { color: tone.ink, z: 5.2, thick: 1.4, warp: 0.7, seed: i, ...(reach ? { step: 9 } : {}) }), mid)]); if (i % 3 === 2) yield; }
    this.words = [...words.values()]; yield; for (const [i, l] of put([...l2, ...q2], y3).entries()) { this.blue.push(s.cut(l.shape, i < l2.length ? { color: tone.said, z: 0.4, thick: 1 } : { color: tone.said, z: 1.4, thick: 1.4, warp: 2, seed: i })); if (i % (i < l2.length ? 8 : 3) === 2) yield; }
    const n = this.words.length, beat = Math.min(0.13, 0.75 / Math.max(1, n - 2)); this.starts = this.words.map((_, i) => 0.6 + (i ? 0.3 + (i - 1) * beat : 0)); this.rip = Math.max(1.5, this.starts.at(-1)! + 0.59); this.dur = this.rip + 1.25; return s;
  }
  protected move(t: number) {
    const RIP = this.rip, FREE = RIP + 0.5, a = p(t, RIP, 0.16), b = p(t, RIP + 0.16, 0.34), tip = -45 + 175 * out(a, 2.2) + 12 * smooth(b * 2.5) + 303 * b ** 1.9 + 300 * p(t, FREE, 0.1), pull = smooth(p(t, RIP, 0.3)) * (1 - out(p(t, FREE, 0.22), 2)), rec = bump(t, FREE + 0.02, 0.2), k = 1 - out(p(t, 0, 0.48), 3.4);
    // the whole sheet comes down from the top; while it is ripped it gives a little, and jumps back when it is free
    const down = -950 * k + 3.5 * pull - 2 * rec, turn = -5 * k + 0.35 * pull - 0.25 * rec, h = 50 * (1 - smooth(p(t, 0.1, 0.36))) + RISE * (1 - smooth(p(t, FREE + 0.1, 0.3))), C = Math.cos(turn * D), N = Math.sin(turn * D);
    /** seen from the sheet: a piece lies at w around x, y, and the sheet lies where it is now */
    const lay = (q: Curl, w: Way = {}, x = q.piece.cx, y = q.piece.cy) => { const u = x + (w.x ?? 0) - 200, v = y + (w.y ?? 0); q.piece.around(x, y); q.set({ x: 200 + u * C - v * N - x, y: u * N + v * C + down - y, h: h + (w.h ?? 0), rot: turn + (w.rot ?? 0), scl: w.scl }, tip); };
    const all = [...this.upper, ...this.lead, ...this.words.flat()]; if (t <= 0) { all.forEach(q => q.piece.hide()); this.low.forEach(q => q.piece.hide()); this.blue.forEach(q => q.hide()); return; }
    this.upper.forEach(q => lay(q)); const fall = (q: Curl, at: number, dur: number, high: number, rot: number, x?: number, y?: number) => { if (t < at) { q.piece.hide(); return; } const e = 1 - out(p(t, at, dur), 3); lay(q, { h: high * e, rot: rot * e, scl: near(high * e, 400) }, x, y); };
    this.lead.forEach((q, i) => fall(q, 0.2 + i * Math.min(0.008, 0.3 / this.lead.length), 0.28, 100, i % 2 ? 9 : -9));
    this.words.forEach((w, i) => { const x = (Math.min(...w.map(q => q.piece.left)) + Math.max(...w.map(q => q.piece.right))) / 2, y = (Math.min(...w.map(q => q.piece.top)) + Math.max(...w.map(q => q.piece.bottom))) / 2; for (const q of w) fall(q, this.starts[i]!, 0.32, 90, [-4, 3, -5, 3][i % 4]!, x, y); });
    this.blue.forEach(q => (t < RIP - 0.1 ? q.hide() : q.set()));
    // the lower part: behind the tip it turns down around it and comes up toward us, before the tip it still lies
    const away = p(t, FREE, 0.44), x = Math.min(tip, 442), turnBy = (9 * smooth(p(t, RIP, 0.6)) + 17 * away ** 1.5) * D, far = { x, y: this.mid + slow(x), c: Math.cos(turnBy), s: Math.sin(turnBy), away, dy: Math.max(720, 1034 - this.mid) * away ** 1.7, dx: -110 * away ** 1.6 };
    for (const q of this.low) { if (away >= 1) { q.piece.hide(); continue; } if (t < FREE) lay2(q); else q.set({ h: RISE }, tip, far); }
    function lay2(q: Curl) { const u = q.piece.cx - 200, v = q.piece.cy; q.set({ x: 200 + u * C - v * N - q.piece.cx, y: u * N + v * C + down - v, h, rot: turn }, tip, t > RIP ? far : undefined); }
  }
}
/** the second pair of a story */
export class Flip2 extends Flip { static color = '#E03C1E'; static tone: Tone = { top: '#8CC4F5', rim: '#CFE6FB', under: '#E3F0FC', skin: '#F1F8FE', ink: INK, said: WHITE }; }
const D = Math.PI / 180;
interface Far { x: number; y: number; c: number; s: number; away: number; dy: number; dx: number }
/** A piece that curls up toward the tear as soon as the tip of the tear has passed it. At rest in the scene it lies flat; the curl is worked out once for each of its corners. */
class Curl {
  private up: Float32Array | null = null; private flat: boolean;
  constructor(readonly piece: Piece, private mid: number, private both = false) { this.flat = !both && piece.bottom < mid - 130; }
  /** how high the sheet curls at a place, more in some places than in others */
  private high(x: number, y: number) { const e = y - this.mid - (slow(x - 10) + 2 * slow(x) + slow(x + 10)) / 4, a = Math.max(0, 1 - (this.both ? Math.abs(e) : Math.max(0, -e)) / 100) ** 2.3; return a ? a * (11.5 + 7.5 * Math.sin(0.0175 * x + 0.4) + 3.5 * Math.sin(0.041 * x + 2.2)) : 0; }
  set(w: Way, tip: number, far?: Far) {
    if (this.flat || (tip < this.piece.left && !far)) { this.piece.set(w); return; } const up = (this.up ??= new Float32Array(0)), had = up.length > 0, make: number[] = [];
    this.piece.set(w, (c, i) => {
      const x = c[0]!, y = c[1]!; let L: number, X: number, Y: number; if (had) { L = up[i * 3]!; X = up[i * 3 + 1]!; Y = up[i * 3 + 2]!; } else { L = this.high(x, y); X = L ? this.high(x + 1, y) - L : 0; Y = L ? this.high(x, y + 1) - this.high(x, y - 1) : 0; Y /= 2; make.push(L, X, Y); }
      const u = cl((tip - x) / WIDE), o = u * u * (3 - 2 * u); let zx = 0, zy = 0; if (L) { zx = X * o - (L * 6 * u * (1 - u)) / WIDE; zy = Y * o; c[2]! += L * o; }
      if (far) {
        const dx = x - far.x, dy = y - far.y, f = Math.max(0, dy), ahead = tip + 0.35 * f - x, v = cl(ahead / (90 + 0.9 * f)), k = v * v * (3 - 2 * v); c[0]! += k * (dx * far.c + dy * far.s - dx) + far.dx; c[1]! += k * (-dx * far.s + dy * far.c - dy) + far.dy + 1.3 * Math.sqrt(cl(tip - x, 0, 300)) * smooth((tip - x) / 50);
        if (ahead > 0) { const m = 0.09 * (1 - far.away * 0.5); c[2]! += k * ahead * m; const g = (6 * v * (1 - v)) / (90 + 0.9 * f); zx -= m * (k + ahead * g); if (f) zy += m * 0.35 * (k + ahead * g); }
      }
      if (c[5]! > 0.5 && (zx || zy)) { const l = Math.hypot(zx, zy, 1); c[3] = -zx / l; c[4] = -zy / l; c[5] = 1 / l; }
    });
    if (!had) this.up = Float32Array.from(make);
  }
}
/** the loose fibers that stick out of the white edge: ribbons half a pixel wide */
function hairs(s: Sheet, tear: Ring): Piece {
  let r = 4; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, v: number[] = [], n: number[] = [], t: number[] = [], e = Array.from(tear);
  for (let i = 0; i < 375; i++) {
    const more = i >= 300, L = more ? 2 + rnd() * 2.2 : 1 + rnd() * 0.8, spread = more ? 84 : 80, bend = (rnd() * 2 - 1) * (more ? 0.6 : 0.5), m = more ? 4 : 2; let x = -5 + rnd() * 412, y = across(e, x) - 0.8, a = (90 + (rnd() * 2 - 1) * spread) * D; const from = v.length / 3;
    for (let k = 0; k <= m; k++) { const w = 0.2 * (1 - (0.6 * k) / m), dx = Math.cos(a), dy = Math.sin(a); v.push(x - dy * w, y + dx * w, 3.4, x + dy * w, y - dx * w, 3.4); n.push(0, 0, 1, 0, 0, 1); if (k < m) { const q = from + k * 2; t.push(q, q + 1, q + 3, q, q + 3, q + 2); } x += (L / m) * dx; y += (L / m) * dy; a += (bend * (more ? 6 : 3)) / m; }
  }
  return s.body(v, n, t, { color: WHITE, grain: 0, var: 0 });
}
