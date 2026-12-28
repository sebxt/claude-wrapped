import { cl, out, p } from '../fit';
import { Scene } from './scene';
import { area, bounds, gap, grown, moved, oval, type Shape } from './shape';
import { drop, lighter, Sheet, type Paper, type Piece } from './sheet';
import { fit, row, wide, type Letter, type Type } from './type';

/** A part of a text that no row may break: a word, or in a language that writes without spaces what belongs together. gap = a space stands before it */
export interface Bit { t: string; gap: boolean }
const TIGHT = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/, AFTER = /^[\p{Pe}\p{Pf}\p{Po}]+$/u, BEFORE = /^[\p{Ps}\p{Pi}]+$/u, LONG = 20;
export function bits(text: string): Bit[] {
  const o: Bit[] = [];
  for (const w of text.normalize('NFC').trim().split(/\s+/)) {
    const all = [...w], part: string[] = [];
    if (TIGHT.test(w)) { let open = ''; for (const s of 'Segmenter' in Intl ? [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(w)].map(q => q.segment) : all) { if (AFTER.test(s) && part.length && !open) part[part.length - 1] += s; else if (BEFORE.test(s)) open += s; else { part.push(open + s); open = ''; } } if (open) part.push(open); }
    // a word that is longer than any word (an address, a held key) goes on in the next row
    else if (all.length > LONG) for (let i = 0; i < all.length; ) { let e = Math.min(all.length, i + 14); if (e < all.length) for (let k = e; k > i + 5; k--) if (/[^\p{L}\p{N}]/u.test(all[k - 1]!)) { e = k; break; } part.push(all.slice(i, e).join('')); i = e; } else part.push(w);
    part.filter(t => row(t, { size: 10 }).length).forEach((t, i) => o.push({ t, gap: i === 0 }));
  }
  return o;
}
export const text = (b: Bit[], from = 0, to = b.length) => b.slice(from, to).map((q, i) => (q.gap && i ? ' ' : '') + q.t).join('');
const SYLLABLE = /^(?:sch|[cstpw]h|qu|[bcdfgkptv][rl]|[^aeiouyàâäéèêëîïôöùûüаеёиоуыэюя])[aeiouyàâäéèêëîïôöùûüаеёиоуыэюя]/iu;
/** Long words in two parts, for great letters: the second part goes on in the next row and begins with a syllable */
export const torn = (B: Bit[], from: number): Bit[] => B.flatMap(b => { const q = [...b.t], n = q.length; if (n < from || !/^\p{L}+$/u.test(b.t) || leftward(b.t)) return [b]; let at = Math.ceil(n / 2), best = 99; const c = at + 0.2; for (let i = 3; i <= n - 3; i++) { const d = Math.abs(i - c) + (SYLLABLE.test(q.slice(i).join('')) && !/^(?:[cstpgw]h|sc|ck)$/i.test(q[i - 1]! + q[i]!) ? 0 : 4); if (d < best) { best = d; at = i; } } return [{ t: q.slice(0, at).join(''), gap: b.gap }, { t: q.slice(at).join(''), gap: false }]; });
/** One row in the order in which it stands on the page: in a language that is written from right to left the engine lays the parts of a row (words, and between them numbers and names) from left to right, so they are given to it turned around. */
const LEFT = '\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff', FROM_RIGHT = new RegExp(`^[^\\p{L}]*[${LEFT}]`, 'u'), PARTS = new RegExp(`[${LEFT}](?:[${LEFT}\\s]*[${LEFT}])?|\\s+|[^\\s${LEFT}]+(?:\\s+[^\\s${LEFT}]+)*`, 'gu');
export const leftward = (t: string) => FROM_RIGHT.test(t);
const visual = (t: string) => (leftward(t) ? (t.match(PARTS) ?? [t]).map(q => { const [, a = '', m = '', e = ''] = /^(\p{P}*)(.*?)(\p{P}*)$/su.exec(q) ?? []; return m ? [...e].reverse().join('') + m + [...a].reverse().join('') : q; }).reverse().join('') : t);
/** the bits in k rows, as even as they can be; no row ends with a short word that belongs to the next one. lose = what a row from bit i to bit j loses besides */
export function even(b: Bit[], k: number, o: Type, hold = 0.012, lose: (i: number, j: number) => number = () => 0): string[] {
  const n = b.length, w = b.map(q => wide(q.t, o)), space = o.size * 0.24, sum = [0]; b.forEach((q, i) => sum.push(sum[i]! + w[i]! + (q.gap ? space : 0))); const long = (i: number, j: number) => sum[j]! - sum[i]! - (b[i]!.gap ? space : 0), mean = Math.max(sum[n]! / k, ...w), best = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity)), way = best.map(r => r.map(() => 0)); best[0]![0] = 0;
  for (let r = 1; r <= k; r++) for (let j = r; j <= n; j++) for (let i = r - 1; i < j; i++) { const c = best[r - 1]![i]! + ((long(i, j) - mean) / mean) ** 2 + lose(i, j) + (j < n ? (/^\p{Ll}{1,4}$/u.test(b[j - 1]!.t) ? hold : /[\d,，、。:：]$/.test(b[j - 1]!.t) ? -hold * 0.6 : 0) : 0); if (c < best[r]![j]!) { best[r]![j] = c; way[r]![j] = i; } }
  const rows: string[] = []; for (let r = k, j = n; r > 0; r--) { const i = way[r]![j]!; rows.unshift(visual(text(b, i, j))); j = i; } return rows;
}
/** a sentence in as few rows as let it stay as large as o.size, at most so many; then as large as the width lets it be */
export function rows(t: string, width: number, most: number, o: Type): { rows: string[]; size: number } {
  // "9:02 PM" stays together
  const b = bits(t).reduce<Bit[]>((o, q) => { const l = o.at(-1); if (l && q.gap && /\d[.:]\d\d$/.test(l.t) && /^(?:\p{Lu}\p{Lu}|[ap]\.?m\.?|Uhr|h),?$/u.test(q.t)) l.t += ' ' + q.t; else o.push({ ...q }); return o; }, []); let best = { rows: [t], size: 0 }, score = -Infinity; for (let k = 1; k <= Math.min(most, b.length); k++) { const r = even(b, k, o, 0.3), size = Math.min(...r.map(q => fit(q, width, o.size, o))), v = Math.min(1, size / o.size) - k * 0.02 - Math.max(0, k - 2) * 0.12; if (v > score) { score = v; best = { rows: r, size }; } } return best;
}
/** what a person wrote, with the apostrophe of the typeface, and the quotation marks of the story */
export const said = (t: string, marks = '“”'): [string, string, string] => { const [l = '“', r = '”'] = [...marks]; return [l, t.replace(/['‘]/g, '’'), r]; };

/** The outline as scissors cut it: long smooth cuts, a hair beside the line, and a faint corner where the blades opened again. Sharp corners stay where they are. */
export function snip(s: Shape, seed: number, amp: number, lo = 24, hi = 46): Shape {
  let h = seed * 7919 + 13; const rnd = () => (h = (h * 48271) % 2147483647) / 2147483647, uni = (a: number, b: number) => a + (b - a) * rnd(); for (let i = 0; i < 3; i++) rnd();
  return s.map(r => {
    const n = r.length / 2, at = [0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; at.push(at[i]! + Math.hypot(r[j * 2]! - r[i * 2]!, r[j * 2 + 1]! - r[i * 2 + 1]!)); } const L = at[n]!; if (L < lo) return r;
    const place = (u: number): [number, number] => { u = ((u % L) + L) % L; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (at[m]! <= u) a = m; else b = m; } const q = (u - at[a]!) / (at[a + 1]! - at[a]! || 1), j = (a + 1) % n; return [r[a * 2]! + (r[j * 2]! - r[a * 2]!) * q, r[a * 2 + 1]! + (r[j * 2 + 1]! - r[a * 2 + 1]!) * q]; };
    const way = (a: number, b: number) => { const [x, y] = place(a), [u, v] = place(b); return Math.atan2(v - y, u - x); }, turn = (u: number) => Math.abs(((way(u, u + 3) - way(u - 3, u) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * 57.3, T = at.slice(0, n).map(turn), keep: number[] = [];
    for (let i = 0; i < n; i++) { let top = T[i]! > 26; for (let j = 0; top && j < n; j++) { const d = Math.abs(at[j]! - at[i]!); if (Math.min(d, L - d) < 3 && (T[j]! > T[i]! || (T[j] === T[i] && j < i))) top = false; } if (top) keep.push(at[i]!); }
    const stay = keep.length ? keep : [0], first = keep.length ? 0 : uni(-amp, amp), U = at.slice(0, n), o: number[] = [];
    stay.forEach((s0, a) => {
      let s1 = stay[(a + 1) % stay.length]!; if (s1 <= s0) s1 += L; const m = Math.max(1, Math.round((s1 - s0) / uni(lo, hi))), c = Array.from({ length: m + 1 }, (_, j) => s0 + ((s1 - s0) * (j + (j > 0 && j < m ? uni(-0.22, 0.22) : 0))) / m), d = c.map((_, j) => (j === 0 || j === m ? first : uni(-amp, amp)));
      for (let j = 0; j < m; j++) {
        const from = c[j]!, to = c[j + 1]!, belly = uni(0.25, 0.8) * amp * (rnd() < 0.5 ? -1 : 1) * Math.min(1, (to - from) / lo), stops = [from, ...U.flatMap(u => [u, u + L]).filter(u => u > from + 0.05 && u < to - 0.05).sort((x, y) => x - y), to];
        for (let k = 0; k + 1 < stops.length; k++) { const g = stops[k + 1]! - stops[k]!, cuts = Math.ceil(g / 6); for (let v = 0; v < cuts; v++) { const u = stops[k]! + (g * v) / cuts, t = (u - from) / (to - from), off = d[j]! + (d[j + 1]! - d[j]!) * t + belly * 4 * t * (1 - t), w = way(u - 0.4, u + 0.4), [x, y] = place(u); o.push(x - Math.sin(w) * off, y + Math.cos(w) * off); } }
      }
    });
    return o;
  });
}

const INK = '#1D1A17', COLORS = ['#2454D6', '#FFC83D', '#E2613A', '#8CC4F5', '#17784A'];
/** The letters of the great word, one after the other and again from the start: how high each lies (so that one always lies clearly over its neighbor), how far off the line, how much it leans. */
const HIGH = [3.5, 10.5, 16.5, 4.5, 15], DOWN = [5, 10, -10, 7, 1], LEAN = [-4, 5, -5.5, 4.5, -8];
/** the table of the design: the great word from side to side, the rows under it, and the last line of the picture */
const FAT = 0.007, X0 = 22, X1 = 387, FULL = 250, SMALL = 77, /** more between two words than the typeface has, in parts of the size */ WORD = 0.055, TOP = 187, END = 640;
/** every letter bends a little, each in its own way: its ends come off the sheet */
const curl = (i: number, [l, t, r, b]: number[], k: number) => {
  const up = (v: number, s: number) => Math.max(0, v - s) / (1 - s), w = r! - l!, h = b! - t!, X = (x: number) => (x - l!) / w, Y = (y: number) => (b! - y) / h;
  return [(x: number, y: number) => k * (13 * up(Y(y), 0.45) ** 2 + 2 * up(1 - X(x), 0.7)), (x: number, _: number) => k * 6 * up(1 - X(x), 0.5) ** 2, (_: number, y: number) => k * (12 * up(Y(y), 0.5) ** 2 + 3 * up(1 - Y(y), 0.8)), (_: number, y: number) => k * 10 * up(Y(y), 0.6) ** 2, (x: number, _: number) => k * 10 * up(X(x), 0.35) ** 2][i % 5]!;
};
interface Sign { shape: Shape; /** in parts of the size */ w: number; top: number; low: number; /** a comma, a point: it does not lean and lies on nobody */ tiny: boolean; /** a word begins after it */ space: boolean; /** a word whose letters hang together */ whole: boolean; /** it is open to the right */ arms: boolean; /** it reaches out to both sides */ wings: boolean; /** a c before an l: together they would be a d */ bowl: boolean; /** where it is paper, in squares of CELL from the top of the highest letter */ dots: Uint8Array[]; ink: number; /** how much of it lies over (or under) the next one, in parts of the size */ over: number; row: number }
const CELL = 0.02, ROWS = 72, HANG = /\p{L}\p{L}/u, /** letters that are told from others by what they reach out to the right */ ARMS = /^[CEFGKLRZcfkrtzΓΕΖΚΛΣΞεκςГЕЗКСЭЄбгеэкстєзѓќ]/u, /** and to both sides: with one half of its bar hidden a т is a г */ WINGS = /^[TΤТтτ]/u;
/** A word of 12 letters or more is set in two rows, or its letters would not be large: broken near its middle, before a consonant with its vowel. 0 = it stays in one */
function split(t: string): number {
  const c = [...t], n = c.length, V = /[aeiouyàáâãäåèéêëìíîïòóôõöøùúûüýαάεέηήιίοόυύωώаеёиоуыэюяіїє]/i, letter = (i: number) => /\p{L}/u.test(c[i] ?? ''); if (n < 12 || /\s/.test(t) || HANG.test(row(t, { size: 1 })[0]?.sign ?? '')) return 0;
  let at = Math.ceil(n / 2), far = 1e9; for (let i = 4; i < n - 3; i++) { if (!letter(i) || !letter(i - 1) || V.test(c[i]!)) continue; const pair = /^([bcdfgkptv][lr]|[cspt]h|qu)$/i.test(c[i]! + (c[i + 1] ?? '')), starts = pair ? i + 2 : i + 1; if (!V.test(c[starts] ?? '') || (/^[hlr]$/i.test(c[i]!) && /[bcdfgkptsv]/i.test(c[i - 1]!))) continue; const d = Math.abs(i - n / 2); if (d < far) { far = d; at = i; } }
  return c.slice(0, at).join('').length;
}

/** The first words of the year. The word with which the message begins is huge: every letter a color of its own, laid down one after the other from both sides, over each other and leaning. The rest falls under it in black, and last the dots of the i, punched from the colors of the great word. */
export class Hello extends Scene {
  static color = '#FBF5E9'; static light = { el: 35, sun: 3.75, color: '#FFF3E2', sky: '#EAEDF4', strength: 0.7 }; dur = 3;
  private lead: Piece[] = []; private marks: Piece[] = []; private great: Piece[][] = []; private rest: Piece[] = []; private dots: Piece[] = []; private at = { great: 0.17, rest: 1.55, step: 0.016, dots: 2.25, dot: 0.07 };
  protected *cut() {
    const b = this.beat, s = new Sheet(Hello.color, Hello.light, { grain: 0.12, var: 0.03, fiber: 0.14 }), [l, said_, r] = said(b.b!, this.story.marks);
    // the sentence
    const say: Omit<Type, 'size'> = { weight: 1, by: 'middle', x: 201 }, top = rows(b.a!, 359, 3, { ...say, size: 40.4 }), lead = top.rows.length > 1 ? 88 : 106, black: Paper = { color: INK, z: 3, thick: 1.6, warp: 1.2, edge: { w: 0.6, drop: 0.7, color: lighter(INK, 0.1) }, grain: 0.15, var: 0.06, fiber: 0.15 };
    for (const q of top.rows.flatMap((t, i) => row(t, { ...say, size: top.size, y: lead + i * 1.06 * top.size }))) { this.lead.push(s.cut(q.shape, { ...black, z: 1, warp: 0, edge: { w: 0.4, drop: 0.4, color: lighter(INK, 0.1) } })); yield; }
    const line = lead + (top.rows.length - 1) * 1.06 * top.size, all = bits(said_); if (!all.length) return s;
    // the word it begins with; one that is a single letter takes the next one along
    const head = all.length > 1 && [...all[0]!.t].length < 2 && [...all[1]!.t].length < 10 ? 2 : 1, rest = all.slice(head), word = text(all, 0, head), cutAt = split(word), great: Sign[][] = []; for (const t of cutAt ? [word.slice(0, cutAt), word.slice(cutAt)] : [word]) great.push(yield* this.signs(t)); const signs = great.flat(); yield;
    // the closing mark goes with the last black word; an opening mark that stands on the line or in its middle («, „) needs a place beside the great word, the others stand above its first letter; in a language written from right to left it begins on the right
    const mark = (t: string): Letter[] => row(t, { size: 1, weight: 1 }), high = (q: Letter[]) => !q.length || bounds(q.flatMap(e => e.shape))[3] < -0.3, side = leftward(all[0]!.t), open = side && rest.length ? [] : mark(l), shut = !side && rest.length ? [] : mark(r), alone = signs.length === 1 && !rest.length ? 42 : 0, left = X0 + (high(open) ? alone : 46), right = X1 - (high(shut) ? alone : 46);
    // how many black rows, how large they are and how tall the letters above them: together they fill the page as well as they can
    const type: Omit<Type, 'size'> = { weight: 0, track: -0.03, air: 1.3 }, last = rest.length ? [...rest.slice(0, -1), { ...rest.at(-1)!, t: rest.at(-1)!.t + (side ? l : r) }] : [], black1 = SMALL * cl(1.45 - said_.length * 0.017, 1, 1.35);
    const from = TOP + 0.75 * Math.max(0, line - 131); let best: { rows: string[]; small: number; size: number; k: number } | null = null, score = -1; yield;
    for (let n = rest.length ? 1 : 0; n <= Math.min(5, last.length); n++) {
      const R = n ? even(last, n, { ...type, size: SMALL }) : [], room = (small: number) => END - from - (n ? small * (0.963 * (n - 1) + 0.87) + 21 : -10); yield; let small = n ? Math.min(black1, ...R.map(t => { let q = SMALL; for (let k = 0; k < 3; k++) q *= 361 / Math.max(1, wide(t, { ...type, size: q })); q = Math.min(black1, q); return (q * 361) / (Math.min(361, wide(t, { ...type, size: q })) + WORD * q * (t.split(' ').length - 1) || 1); })) : 0; yield; const one = this.size(great, right - left, room(small)); small = Math.min(small, one.size * 0.5);
      const v = (n ? (small / SMALL) ** 0.9 : 1) * Math.min(1.15, (one.size * one.tall) / 208) ** 0.7; if (v > score) { score = v; best = { rows: R, small, size: one.size, k: one.k }; } yield;
    }
    const { rows: R, small, size: full, k } = best!; let size = full, lay = this.lay(great, size, k, left, right, 0), box = bounds(lay.flat().flat());
    // as they lean, the letters need a little more room than they are wide
    const lo = left - 6, hi = right; if (box[2] - box[0] > hi - lo) size *= (hi - lo) / (box[2] - box[0]); lay = this.lay(great, size, k, left, right, 0); box = bounds(lay.flat().flat()); const slip = Math.max(0, lo - box[0]) - Math.max(0, box[2] - hi); lay = this.lay(great, size, k, left, right, slip); box = bounds(lay.flat().flat()); const tall = box[3] - box[1], under = R.length ? small * (0.963 * (R.length - 1) + 0.87) + 21 : 0, spare = Math.max(0, END - (from + tall + under)), y = from - box[1] + spare * (R.length ? 0.4 : 0.42), big = cl(size / FULL, 0.45, 1.1);
    // the great word
    const put: Shape[][] = []; for (const [i, q] of lay.entries()) { yield; put.push(q.map((part, j) => snip(moved(part, 0, y), i * 5 + j + 5, signs[i]!.whole ? 0 : 0.75 * Math.min(1, big * 1.3), 24 * Math.max(0.6, big), 46 * Math.max(0.6, big)))); } yield;
    for (const [i, parts] of put.entries()) {
      const whole = bounds(parts.flat()), tiny = signs[i]!.tiny, k5 = i % 5, bend = curl(k5, whole, big), P: Piece[] = [];
      // where it lies under a neighbor its end stays down
      const by = [i - 1, i + 1].filter(j => put[j] && signs[i]!.row === signs[j]!.row && HIGH[j % 5]! > HIGH[k5]!).map(j => { const e = bounds(put[j]!.flat()); return { x: j < i ? e[2] : e[0], way: j < i ? 1 : -1, room: Math.max(0, (HIGH[j % 5]! - HIGH[k5]!) * big - 3.6) }; }), lift = tiny ? undefined : (x: number, y: number) => by.reduce((h, e) => Math.min(h, e.room + 0.45 * Math.max(0, (x - e.x) * e.way)), bend(x, y));
      for (const [j, part] of parts.entries()) { const color = COLORS[(i + j * 2) % 5]!; P.push(s.cut(part, { color, z: 3.5 + (HIGH[k5]! - 3.5) * big, thick: 1.6, warp: 1.4, step: 7, seed: i + 11, ...(lift && { lift }), edge: { w: 0.8, drop: 0.7, color: lighter(color, 0.3) }, ...(signs[i]!.whole && { edge: undefined }), grain: 0.15, var: 0.06, fiber: 0.15 }).around((whole[0] + whole[2]) / 2, (whole[1] + whole[3]) / 2)); yield; } this.great.push(P);
    }
    // its marks: above the first and the last letter, or beside them
    const all1 = put.flat().flat(), whole = bounds(all1), size1 = Math.max(small, SMALL), stand = (q: Letter[], first: boolean) => {
      if (!q.length) return []; const g = moved(q.flatMap(e => e.shape), 0, 0, size1, first ? -4 : 4), m = bounds(g), w = m[2] - m[0], x = first ? Math.max(21, whole[0] - w - 5) : Math.min(383 - w, whole[2] + 5); if (!high(q)) return moved(g, x - m[0], y);
      let h = 1e9; for (const e of all1) for (let i = 0; i < e.length; i += 2) if (e[i]! > x - 4 && e[i]! < x + w + 4) h = Math.min(h, e[i + 1]!); const end = put[first ? 0 : put.length - 1]!; if (h < 1e8) h = Math.min(h, whole[1] + (whole[3] - whole[1]) * 0.3 + m[3] - m[1]); return moved(g, x - m[0], h > 1e8 ? bounds(end.flat())[1] - m[1] + 4 : h - 7 - m[3]); };
    const quote = (g: Shape) => { const byX = g.map(q => [q]).sort((a, e) => bounds(a)[0] - bounds(e)[0]); return byX.map(q => s.cut(q, { ...black, z: 5, warp: 1 })); };
    this.marks = [...(open.length ? quote(stand(open, true)) : []), ...(shut.length ? quote(stand(shut, false)) : [])]; yield;
    // the rest, under what hangs lowest above it
    if (R.length) {
      const L = R.flatMap((t, i) => row(t, { ...type, size: small, by: 'middle', x: 201, y: i * small * 0.963 }, i).map((q, _, all) => { const d = (q.word - all.at(-1)!.word / 2) * WORD * small, [x0, y0, x1, y1] = q.box; return { ...q, shape: moved(q.shape, d, 0), box: [x0 + d, y0, x1 + d, y1] as Letter['box'] }; })), firsts = L.filter(q => q.row === 0); let y1 = -1e9; for (const q of firsts) { let low = -1e9; for (const g of all1) for (let i = 0; i < g.length; i += 2) if (g[i]! > q.box[0] - 8 && g[i]! < q.box[2] + 8) low = Math.max(low, g[i + 1]!); y1 = Math.max(y1, low + 19 - q.box[1]); }
      for (const [i, q] of L.entries()) {
        let shape = moved(q.shape, 0, y1); if (/^[ij]$/.test(q.sign) && shape.length === 2) { const [dot, stem] = [...shape].sort((a, e) => bounds([a])[1] - bounds([e])[1]) as [number[], number[]], m = bounds([dot]); this.dots.push(s.cut([oval((m[0] + m[2]) / 2, (m[1] + m[3]) / 2, Math.sqrt(Math.abs(area(dot)) / Math.PI) * 1.14)], { color: COLORS[this.dots.length % 5]!, z: 5, thick: 1.6, edge: { w: 0.6, drop: 0.7 }, grain: 0.15, var: 0.06, fiber: 0.12 })); shape = [stem]; }
        this.rest.push(s.cut(HANG.test(q.sign) ? shape : snip(shape, i + 40, 0.28 * Math.min(1, small / 60), 18, 34), { ...black, seed: i, ...(HANG.test(q.sign) && { warp: 0 }) })); yield;
      }
    }
    // one letter after the other: a long word goes faster, and all of it takes hardly longer
    const n = this.great.length, step = Math.min(0.17, 0.85 / Math.max(1, n - 1)), next = 0.55 + (n - 1) * step + 0.32, each = Math.min(0.016, 0.52 / Math.max(1, this.rest.length)), dots = this.rest.length ? Math.max(next + this.rest.length * each + 0.25, next + 0.4) : next, dot = Math.min(0.07, 0.5 / Math.max(1, this.dots.length));
    this.at = { great: step, rest: next, step: each, dots, dot }; this.dur = Math.max(0.55 + (n - 1) * step + 0.52, next + (this.rest.length - 1) * each + 0.28, this.dots.length ? dots + (this.dots.length - 1) * dot + 0.24 : 0) + 0.05; return s;
  }
  /** The signs of the great word, each for itself, and how far each lies over the next one: as the design has it, but never so far that a letter can no longer be read. Of a letter that lies under one neighbor a fifth may be hidden, of one that lies under both a seventh by each; in a long word less. */
  private *signs(t: string): Generator<void, Sign[]> {
    const L = row(t, { size: 1, air: 0 }), o: Sign[] = []; yield; for (const [i, q] of L.entries()) {
      const [a, top, c, low] = q.box, e = L[i + 1], w = c - a + 2 * FAT, dots = Array.from({ length: ROWS }, () => new Uint8Array(Math.ceil(w / CELL) + 1)), shape = moved(grown(q.shape, FAT), FAT - a, 0); let ink = 0;
      dots.forEach((line, y) => { const h = (y + 0.5) * CELL - 1, x: number[] = []; for (const g of shape) for (let k = 0, j = g.length - 2; k < g.length; j = k, k += 2) if (g[k + 1]! > h !== g[j + 1]! > h) x.push(g[k]! + ((g[j]! - g[k]!) * (h - g[k + 1]!)) / (g[j + 1]! - g[k + 1]!)); x.sort((u, v) => u - v); for (let k = 0; k + 1 < x.length; k += 2) for (let n = Math.max(0, Math.round(x[k]! / CELL)); n < x[k + 1]! / CELL && n < line.length; n++) { if (!line[n]) ink++; line[n] = 1; } });
      o.push({ shape, w, top: top - FAT, low: low + FAT, tiny: low - top < 0.4 && c - a < 0.42, space: !!e && e.word !== q.word, whole: HANG.test(q.sign), arms: ARMS.test(q.sign.normalize('NFD')), wings: WINGS.test(q.sign), bowl: q.sign === 'c' && e?.sign === 'l', row: 0, dots, ink, over: 0 }); yield;
    }
    const under = (i: number, j: number) => j >= 0 && j < o.length && !o[i]!.tiny && !o[j]!.tiny && !(j > i ? o[i] : o[j])!.space && HIGH[i % 5]! < HIGH[j % 5]!;
    for (const [i, a] of o.entries()) {
      const b = o[i + 1]; if (!b) break; if (a.space) { a.over = -0.13; continue; } if (a.tiny || b.tiny || a.whole || b.whole || a.bowl) { a.over = -0.03; continue; }
      const low = under(i, i + 1) ? i : i + 1, both = under(low, low - 1) && under(low, low + 1), most = (both ? 0.135 : 0.2) * cl(8 / o.length, 0.5, 1) * o[low]!.ink, want = 0.25 * cl((a.w + b.w - 0.66) / 0.35, 0.42, 1.2);
      // what tells an E from an F, an L from an I, stands on one side of it: in no part of its height may that side be hidden
      const q = o[low]!, right = low === i, from = q.dots.findIndex(line => line.includes(1)), part = Math.max(1, (q.dots.findLastIndex(line => line.includes(1)) + 1 - from) / 5), side = new Array<number>(5).fill(0), at = (y: number) => Math.min(4, Math.floor((y - from) / part)); q.dots.forEach((line, y) => line.forEach((v, x) => { if (v && x > line.length / 2 === right) side[at(y)]!++; }));
      for (let v = 0; v <= want; v += CELL) { const shift = Math.round((a.w - v) / CELL), gone = new Array<number>(5).fill(0); let hidden = 0; a.dots.forEach((line, y) => { const other = b.dots[y]!; for (let x = Math.max(0, shift); x < line.length; x++) if (line[x] && other[x - shift]) { hidden++; gone[at(y)]!++; } }); if (hidden > most || gone.some((g, j) => g > side[j]! * (q.wings || (right && q.arms) ? 0.36 : 0.72))) break; a.over = v; }
      yield;
    }
    // two letters that lie around a narrow one never reach each other
    o.forEach((a, i) => { const b = o[i - 1]; if (b && a.over > 0 && b.over > 0) a.over = Math.max(0, Math.min(a.over, a.w - b.over - 0.05)); }); return o;
  }
  /** the letters are as large as the width and the room below let them be. k = how much narrower they are cut than the typeface draws them */
  private size(great: Sign[][], width: number, room: number) {
    const [top, low] = this.ends(great[0]!), tall = low - top + 0.02 + (great.length - 1) * this.next(great), long = (k: number) => Math.max(...great.map(q => q.reduce((s, e) => s + (e.w - e.over) * k, 0)));
    for (let k = great[0]!.some(e => e.whole) ? 0.9 : 0.55; k < 1.001; k += 0.01) { const size = width / long(k); if (size * tall <= room) return { size, k, tall }; } return { size: room / tall, k: 1, tall };
  }
  private ends(q: Sign[]): [number, number] { return [Math.min(...q.map((e, i) => e.top + (e.tiny ? 0 : DOWN[i % 5]! / FULL))), Math.max(...q.map((e, i) => e.low + (e.tiny ? 0 : DOWN[i % 5]! / FULL)))]; }
  /** from the first row of the great word to its second one */
  private next(great: Sign[][]) { return great.length > 1 ? this.ends(great[0]!)[1] - this.ends(great[1]!)[0] + 0.03 : 0; }
  /** where every letter lies; an i is two pieces: its dot has a color of its own */
  private lay(great: Sign[][], size: number, k: number, left: number, right: number, slip: number): Shape[][] {
    const n = great.flat().length, calm = n > 8 ? 0.75 : 1; let i = 0;
    return great.flatMap((q, r) => {
      let x = (left + right - q.reduce((s, e) => s + (e.w - e.over) * k * size, 0)) / 2 + slip; const y = r * this.next(great) * size;
      return q.map(e => {
        e.row = r; const shape: Shape = e.shape.map(g => Array.from(g, (v, j) => (j % 2 ? v * size : v * size * k))), b = bounds(shape), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, o = moved(moved(shape, -cx, -cy), x + cx, y + cy + (e.tiny ? 0 : (DOWN[i % 5]! * size) / FULL), 1, e.tiny || e.whole ? 0 : LEAN[i % 5]! * calm); x += (e.w - e.over) * k * size; i++;
        const big = o.map(g => Math.abs(area(g))), two = o.length === 2 && Math.min(...big) > 0.12 * Math.max(...big) && gap([o[0]!], [o[1]!], 1) > 0 && bounds([o[0]!])[3] < bounds([o[1]!])[1] + 8; return two ? [[o[1]!], [o[0]!]] : [o];
      });
    });
  }
  protected move(t: number) {
    const { great, rest, step, dots, dot } = this.at; this.lead.forEach((q, i) => drop(q, t, 0.02 + i * 0.012 * Math.min(1, 30 / this.lead.length), 0.3, 100, { rot: i % 2 ? 10 : -10 })); this.marks.forEach((q, i) => drop(q, t, 0.52 + i * 0.03, 0.26, 100));
    // a letter is pushed in over the table and rolls out as it stops; from the left only the first one and those that lie high, because it comes over all that lies there
    this.great.forEach((P, i) => { const a = 0.55 + i * great, e = p(t, a, 0.52), side = !i || i % 5 === 2 ? -1 : 1, s = 1 - out(p(t, a, 0.4), 4); for (const q of P) { if (t < a) q.hide(); else if (e >= 1) q.set(); else q.roll(out(e, 2.2), { ang: side < 0 ? 0 : 180, r: 42, x: side * 460 * s, h: s > 0 ? 2 + 35 * s : 0 }); } });
    this.rest.forEach((q, i) => drop(q, t, rest + i * step, 0.28, 100, { rot: i % 2 ? 9 : -9 })); this.dots.forEach((q, i) => drop(q, t, dots + i * dot, 0.24, 160));
  }
}
