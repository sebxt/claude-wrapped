import { COUNTED, fromRight, pieces, split, toll } from './words';

/** One line of type: its place on the phone (points; y = the top of its box), its font, and the place of every word (or of every sign of a number) in it. */
export interface Line { text: string; words: { t: string; x: number; w: number }[]; x: number; y: number; w: number; fs: number; lh: number; ls: number; ws: number; fw: number; ink: string; num?: boolean; big?: boolean; /** it runs from right to left */ rtl?: boolean }
export interface Face { family: string; fw: number; /** space between letters and between words, in parts of the size */ ls: number; ws: number; /** ascent and descent of the typeface */ up: number; down: number }
export const RUBIK = { family: 'Rubik', up: 0.935, down: 0.25 } as const, SANS = { family: 'Sans', up: 0.962, down: 0.238 } as const;
/** the height of its capitals, as a part of the size */
const CAP = 0.7, EM = 100;
/** how far a letter hangs below its line, as a part of the size */
const DOWN = 0.2;
/** the empty space that always stays between the letters of a line and those of the next one: in parts of the size, and at least so many points. The closest two lines of the approved pictures have 0.075. */
const AIR = 0.07, LEAST = 3.2;

/** Puts words on the page as text, never as HTML. In heavy type "yt" and "ft" touch each other; there the first letter has a little more air after it. */
export function put(e: HTMLElement, text: string, heavy: boolean) {
  e.replaceChildren(); if (!heavy) { e.textContent = text; return; }
  for (const [i, s] of text.split(/(?<=[yf])(?=t)/).entries()) { if (i) { const last = e.lastChild as Text, a = document.createElement('i'); a.textContent = last.data.slice(-1); last.data = last.data.slice(0, -1); e.append(a); } e.append(s); }
}
/** the signs of a number, each for itself, and the word beside it: 48,212 or 6 hours */
export const signs = (s: string) => s.match(/\d|[.,:'’\u00A0\u202F]|[^\d\s.,:'’\u00A0\u202F]\S*/g) ?? [];

// ---------- measuring: by the page itself, so that it holds for every typeface and every letter
let host: HTMLElement | null = null, canvas: CanvasRenderingContext2D | null = null; const known = new Map<string, number>(), sides = new Map<string, [number, number]>(), edges = new Map<string, Edge & { w: number }>();
function sheet(f: Face) {
  if (!host) { host = document.createElement('div'); host.className = 'ruler'; host.setAttribute('aria-hidden', 'true'); document.body.append(host); }
  host.style.cssText = `font:${f.fw} ${EM}px ${f.family},system-ui,sans-serif;letter-spacing:${f.ls}em;word-spacing:${f.ws}em`; return host;
}
/** how wide each text is, in parts of the font size */
function widths(list: string[], f: Face): number[] {
  const key = (t: string) => `${f.family}${f.fw}${f.ls}|${t}`, miss = [...new Set(list)].filter(t => !known.has(key(t)));
  if (miss.length) { const h = sheet(f); h.replaceChildren(...miss.map(t => { const s = document.createElement('span'); put(s, t, f.fw === 900); return s; })); [...h.children].forEach((s, i) => known.set(key(miss[i]!), s.getBoundingClientRect().width / EM)); h.replaceChildren(); }
  return list.map(t => known.get(key(t))!);
}
/** draws a text on an empty canvas, to look at it. The canvas is in the page, unseen: only there it has the signs of the page's language (： stands in the middle of its box in Japanese, at the left in Chinese). */
function draw(t: string, f: Face, em: number, x: number, y: number) {
  if (!canvas) { const c = document.createElement('canvas'); c.className = 'ruler'; c.width = 1600; c.height = 160; document.body.append(c); canvas = c.getContext('2d', { willReadFrequently: true })!; canvas.textAlign = 'left'; }
  canvas.font = `${f.fw} ${em}px ${f.family},system-ui,sans-serif`; canvas.direction = fromRight(t) ? 'rtl' : 'ltr'; canvas.clearRect(0, 0, 1600, 160); canvas.fillText(t, x, y); return canvas;
}
/** The empty part at the left of a letter and at its right, in parts of the size. The letter is drawn and looked at: not every browser tells where its black begins. */
function side(ch: string, f: Face): [number, number] {
  const k = `${f.family}${f.fw}${ch}`; let s = sides.get(k); if (s) return s; const w = 240, h = 150, x = 50;
  const pen = draw(ch, f, EM, x, 105), d = pen.getImageData(0, 0, w, h).data, wide = pen.measureText(ch).width; let l = w, r = -1;
  for (let i = 3; i < d.length; i += 4) if (d[i]! > 110) { const q = ((i - 3) / 4) % w; if (q < l) l = q; if (q > r) r = q; }
  sides.set(k, s = r < 0 ? [0, 0] : [(l - x) / EM, (x + wide - r - 1) / EM]); return s;
}
const letters = (t: string) => [...t];
/** from the first to the last black point of a line whose words are all `w` wide together */
const ink = (first: string, last: string, w: number, f: Face) => w - side(letters(first)[0]!, f)[0] - side(letters(last).at(-1)!, f)[1] - f.ls;

/** A line as the ones above and below it see it: for each 1/50 of the size, from its first black point to its last, how far the black reaches up and down from the line on which the letters stand. */
interface Edge { up: (number | undefined)[]; down: (number | undefined)[]; /** the highest and the lowest black of all */ high: number; low: number }
const FINE = 50, most = (a: (number | undefined)[]) => a.reduce<number>((m, v) => (v !== undefined && v > m ? v : m), -9);
/** the edges of one word, with half a size of room at its left, and how wide the canvas makes it */
function edge(t: string, f: Face): Edge & { w: number } {
  const k = `${f.family}${f.fw}|${t}`, had = edges.get(k); if (had) return had; const x = FINE / 2, y = 95, h = 160, pen = draw(t, f, FINE, x, y), wide = pen.measureText(t).width, w = Math.min(1600, Math.ceil(wide) + 2 * x), d = pen.getImageData(0, 0, w, h).data, up: (number | undefined)[] = [], down: (number | undefined)[] = [], at = (i: number, j: number) => d[(j * w + i) * 4 + 3]! / 255;
  for (let i = 0; i < w; i++) { let a = 0, b = h - 1; while (a < h && at(i, a) < 0.5) a++; if (a === h) continue; while (at(i, b) < 0.5) b--; up[i] = (y - a + (a ? at(i, a - 1) : 0)) / FINE; down[i] = (b + 1 - y + (b < h - 1 ? at(i, b + 1) : 0)) / FINE; }
  const e = { up, down, high: most(up), low: most(down), w: wide / FINE }; edges.set(k, e); return e;
}
/** How far a line stands under the one above it: `step`, or further where a tail would touch a letter below it. In every direction there is `air` between black and black. */
function apart(a: Edge, fa: number, b: Edge, fb: number, step: number, air: number, left: boolean): number {
  if (a.low * fa + b.high * fb + air <= step) return step; const ka = fa / FINE, kb = fb / FINE, from = left ? 0 : (a.up.length * ka - b.up.length * kb) / 2;
  b.up.forEach((u, j) => { if (u === undefined) return; const x = from + j * kb; for (let i = Math.max(0, Math.ceil((x - air) / ka) - 1); i < a.down.length && (i - 1) * ka <= x + air; i++) { const d = a.down[i]; if (d !== undefined) step = Math.max(step, d * fa + u * fb + Math.sqrt(Math.max(0, air ** 2 - Math.max(0, Math.abs(i * ka - x) - ka) ** 2))); } });
  return step;
}
/** the space between two lines of these sizes, in points */
const air = (a: number, b = a) => Math.max(AIR * Math.max(a, b), LEAST);

/** after this word a sentence is over, or the words of a person begin */
const STOP = /[.?!:…]["”»“]?$/;
/** breaks: the first word of every line, what the line ends lose (`toll` in words.ts), and how uneven the lines are */
interface Break { q: number[]; toll: number; odd: number }
/** A text that is to be broken into lines. */
export class Words {
  readonly words: string[]; private w: number[]; private gap: number; private dash: number; /** no blank before this word */ private stuck: boolean[]; /** it is the rest of a word that was too long; the first part ends with a hyphen when a line ends there */ private torn: ('-' | '' | null)[]; private spans: number[][]; /** the widths of all lines that it can have */ private all: number[]; private toll: ReturnType<typeof toll>; /** what each line loses, and what else speaks against it or for it */ private cost: [number, number][][] = [];
  private least: number[] = []; private breaks = new Map<string, Break | null>(); private edges = new Map<string, Edge>(); private far = new Map<string, number>(); private wide: number[][] = []; /** after this word a break is right: the end of the date, or the colon before a quote */ after = -1;
  constructor(text: string, readonly f: Face, /** how wide the column is at the approved size, in parts of the size */ readonly full: number, /** words longer than this are cut */ cut = 0, lang = 'en', /** what a line loses in which a sentence ends */ turn?: number) {
    this.words = []; this.stuck = []; this.torn = [];
    for (const t of text.split(' ')) for (const [k, q] of pieces(t).entries()) {
      const N = this.words.length, last = this.words[N - 1] ?? ''; if (N && ((/\d$/.test(last) && q.length < 3 && COUNTED.test(q)) || /^[»›%:;!?]+$/.test(q) || /^[«‹]$/.test(last))) { this.words[N - 1] += (k ? '' : ' ') + q; continue; }
      const l = letters(q), all = cut && l.length > cut ? split(l, Math.ceil(l.length / cut)) : [q]; all.forEach((s, i) => { const dash = i < all.length - 1 && all.join('').length > q.length; this.words.push(dash ? s.slice(0, -1) : s); this.stuck.push(k + i > 0); this.torn.push(i ? (all.join('').length > q.length ? '-' : '') : null); });
    }
    const both = widths([...this.words, '-', 'n n', 'n'], f), dash = this.dash = both.at(-3)!; this.w = both.slice(0, -3); this.gap = both.at(-2)! - 2 * both.at(-1)!;
    this.spans = this.words.map((_, i) => { let s = 0; return this.words.map((t, j) => { if (j < i) return 0; s += this.w[j]! + (j > i && !this.stuck[j] ? this.gap : 0); return ink(this.words[i]!, t, s, f) + (this.torn[j + 1] ? dash : 0); }); });
    this.all = this.spans.flatMap((q, i) => q.slice(i)).sort((a, b) => a - b); this.toll = toll(this.words, lang, turn);
  }
  get long() { return Math.max(...this.words.map(t => letters(t).length)); }
  line(i: number, j: number) { return this.words.slice(i, j).map((t, k) => (k && !this.stuck[i + k] ? ' ' : '') + t).join('') + (this.torn[j] ?? ''); }
  /** a real word was cut, not a scream */
  get hurt() { return this.torn.includes('-'); }
  /** the width of the words i to j - 1 on one line */
  span(i: number, j: number) { return this.spans[i]![j - 1]!; }
  /** the edges of the line that they make */
  edge(i: number, j: number): Edge {
    const key = `${i},${j}`, had = this.edges.get(key); if (had) return had; const up: (number | undefined)[] = [], down: (number | undefined)[] = [], q = this.words.slice(i, j).map((t, k) => { const cut = k === j - i - 1 && this.torn[j] === '-'; return { e: edge(cut ? t + '-' : t, this.f), w: this.w[i + k]! + (cut ? this.dash : 0), gap: k && !this.stuck[i + k] ? this.gap : 0 }; }); let x = 0;
    if (fromRight(this.words.join(' '))) { q.reverse(); q.forEach((r, k) => (r.gap = k ? this.gap : 0)); }
    for (const { e, w, gap } of q) { x += gap; e.up.forEach((u, c) => { const at = Math.round(x * FINE + FINE / 2 + (c - FINE / 2) * (w / e.w)); up[at] = Math.max(up[at] ?? -9, u!); down[at] = Math.max(down[at] ?? -9, e.down[c]!); }); x += w; }
    const a = Math.max(0, up.findIndex(u => u !== undefined)), r = { up: up.slice(a), down: down.slice(a), high: most(up), low: most(down) }; this.edges.set(key, r); return r;
  }
  /** how high the letters of a line reach, without its quotation marks */
  high(i: number, j: number) { return Math.max(...this.words.slice(i, j).map(t => edge(t.replace(/[“”„«»‹›「」『』"]/g, ''), this.f).high)); }
  /** How far its lines stand from each other, in parts of the size */
  steps(q: number[], fs: number, lh: number, left: boolean): number[] {
    const a = Math.ceil((air(fs) / fs) * 200) / 200; return q.slice(1).map((i, l) => { const from = q[l]!, to = q[l + 2] ?? this.words.length, key = `${from},${i},${to},${a}`; let d = this.far.get(key); if (d === undefined) this.far.set(key, d = apart(this.edge(from, i), 1, this.edge(i, to), 1, lh, a, left)); return d; });
  }
  /** the narrowest width in which it stands on n lines */
  narrow(n: number): number {
    const N = this.words.length; if (n > N) return Infinity; if (this.least[n] !== undefined) return this.least[n]; let best = Array.from({ length: N + 1 }, (_, j) => (j ? this.span(0, j) : 0));
    for (let l = 1; l < n; l++) best = best.map((_, j) => { let b = Infinity; for (let i = l; i < j; i++) b = Math.min(b, Math.max(best[i]!, this.span(i, j))); return b; });
    return this.least[n] = best[N]!;
  }
  /** How wide the widest of n lines may be: the column at the approved size, or what the narrowest break needs; then every greater width with which the line ends lose less. */
  widths(n: number): number[] {
    if (n > this.words.length) return []; if (this.wide[n]) return this.wide[n]; const from = Math.max(this.full, this.narrow(n)), out = [from], least = this.break(n, () => Infinity)!.toll; let last = this.break(n, () => from)!.toll;
    for (const w of this.all) if (w > from && w < from * 1.6 && last > least + 1e-9) { const b = this.break(n, () => w)!.toll; if (b < last - 1e-9) { out.push(w); last = b; } }
    return this.wide[n] = out;
  }
  /** The best breaks into n lines, none wider than `max` (of line l). */
  break(n: number, max: (l: number) => number): Break | null {
    const N = this.words.length, { words, after, torn } = this; if (n > N) return null; let had = -1, at = -1; const lim = Array.from({ length: n }, (_, l) => { const m = max(l); if (m !== had) { had = m; at = this.all.findLastIndex(w => w <= m * 1.0005); } return at; }), key = lim.join(), known = this.breaks.get(key); if (known !== undefined) return known;
    if (!this.cost.length) this.cost = words.map((_, i) => words.map((t, k) => { if (k < i) return [0, 0]; const j = k + 1; let c = 0; if (j < N) { if (k === after) c -= 0.3; else if (/:["”»“]?$/.test(t)) c -= 0.2; else if (/[,;]$/.test(t)) c -= 0.03; else if (/^[\d.,:]+$/.test(t)) c += 0.1; if (torn[j] != null) c += 0.4; } return [this.toll.row(i, j) + (/* the time and its PM stay together */ k === after - 1 && !/[\d:：]$/.test(words[after]!) ? 0.15 : 0), c]; }));
    const mean = (this.w.reduce((a, b) => a + b, 0) + (N - n) * this.gap) / n, M = Math.max(this.full, this.narrow(n)), loss = (i: number, j: number) => (j === N && j - i === 1 ? this.toll.row(i, j, this.span(i, j) / mean) : this.cost[i]![j - 1]![0]);
    const cost = (l: number, i: number, j: number) => { const w = this.span(i, j); return w > this.all[lim[l]!]! || lim[l]! < 0 ? Infinity : (this.f.fw === 900 ? 0.4 : n > 2 && j === N && w > mean && !STOP.test(words[i - 1]!) ? 2.5 : 1) * ((w - mean) / M) ** 2 + loss(i, j) + this.cost[i]![j - 1]![1] + (j === N && w > mean * 1.06 ? 0.006 : 0); };   // the last line of a sentence does not stick out
    let row: { c: number; b: number[] }[] = Array.from({ length: N + 1 }, (_, j) => (j ? { c: cost(0, 0, j), b: [0] } : { c: Infinity, b: [] }));
    for (let l = 1; l < n; l++) row = row.map((_, j) => { let m = { c: Infinity, b: [] as number[] }; for (let i = l; i < j; i++) { const q = row[i]!, c = q.c + cost(l, i, j); if (c < m.c) m = { c, b: [...q.b, i] }; } return m; });
    const { c, b: q } = row[N]!, r = c === Infinity ? null : { q, odd: q.reduce((v, i, l) => v + ((this.span(i, q[l + 1] ?? N) - mean) / M) ** 2, 0), toll: q.reduce((v, i, l) => v + loss(i, q[l + 1] ?? N), this.toll.all(q)) - (after >= 0 && q.includes(after + 1) && (n === 2 || words[after]!.endsWith(':')) ? 0.1 : 0) }; this.breaks.set(key, r); return r;
  }
}

/** Lines that stand, in their final place. at = the middle of the column, or its left edge */
export function set(rows: string[], f: Face, fs: number, base: (l: number) => number, at: { mid: number } | { left: number }, color: string, more: { big?: boolean; num?: boolean } = {}): Line[] {
  const h = sheet(f), rtl = fromRight(rows.join(' ')), spans = rows.map(t => { const s = document.createElement('span'); s.dir = rtl ? 'rtl' : 'ltr'; put(s, t, f.fw === 900); return s; }); h.replaceChildren(...spans);
  const out = rows.map((text, l): Line => {
    const s = spans[l]!, r = s.getBoundingClientRect(), part = more.num ? signs(text) : text.split(' ').flatMap(pieces), nodes: [Text, number][] = [], walk = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let at0 = 0;
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) { nodes.push([n, at0]); at0 += n.data.length; }
    const spot = (i: number): [Text, number] => { const q = [...nodes].reverse().find(([, a]) => i >= a)!; return [q[0], i - q[1]]; }; let from = 0;
    const words = part.map(t => { const i = text.indexOf(t, from), g = document.createRange(), a = spot(i), b = spot(i + t.length - 1); from = i + t.length; g.setStart(...a); g.setEnd(b[0], b[1] + 1); const q = g.getBoundingClientRect(); return { t, x: ((q.left - r.left) / EM) * fs, w: (q.width / EM) * fs }; });
    const w = (r.width / EM) * fs, ends = [letters(text)[0]!, letters(text).at(-1)!], a = side(ends[+rtl]!, f)[0] * fs, b = w - (side(ends[+!rtl]!, f)[1] + f.ls) * fs, lh = (f.up + f.down) * fs;
    return { text, words, x: 'mid' in at ? at.mid - (a + b) / 2 : at.left - a, y: base(l) - f.up * fs, w, fs, lh, ls: f.ls * fs, ws: f.ws * fs, fw: f.fw, ink: color, rtl, ...more };
  });
  h.replaceChildren(); return out;
}

// ---------- a screen of three parts: the sentence before, the big part, the sentence after
export interface Lead { fs: number; /** from line to line, in parts of the size */ lh: number }
export interface Zone {
  /** the top of the first capital, and the lowest place where a letter may hang down to */ top: number; bottom: number; /** the column: its middle or its left edge, and its width */ mid?: number; left?: number; width: number;
  /** below this height there is less room, because something stands at the sides */ edge?: { y: number; width: number };
}
export interface Plan3 { zone: Zone; a?: Lead; b: { fs: number; lh: number; ls?: number; /** from the last line above to the top of its capitals */ gap: number; /** with tall letters it stands in the middle between the two sentences */ even?: true }; c?: Lead & { gap: number; /** the sentences may become a little smaller, so that the big part stays by far the largest */ less?: true }; ink: string }
export interface Parts { a?: string; b: string; c?: string; /** the big part stays on one line, if it is not much too long for it */ num?: boolean; /** it is a number that can count: every sign for itself */ count?: boolean; lang?: string }
export interface Laid { a: Line[]; b: Line[]; c: Line[] }

const months = new Map<string, Set<string>>();
/** the last word of the date with which a sentence begins, in any language: "On March 3 at 9:02 PM", "El 3 de marzo", "Am 3. März" */
function date(t: Words, lang = 'en'): number {
  let m = months.get(lang); if (!m) { m = new Set(); for (const style of [{ month: 'long' }, { month: 'long', day: 'numeric' }] as const) try { const f = new Intl.DateTimeFormat(lang, { ...style, timeZone: 'UTC' }); for (let i = 0; i < 12; i++) for (const p of f.formatToParts(Date.UTC(2026, i, 3))) if (p.type === 'month') m.add(p.value.toLowerCase()); } catch { /* the digits are enough */ } months.set(lang, m); }
  let last = -1; t.words.forEach((w, i) => { const b = w.toLowerCase().replace(/[,;:]+$/, ''); if (/\d/.test(b) || m.has(b) || (last === i - 1 && last >= 0 && /^(am|pm|[ap]\.?m\.?|[ap]\.|m\.|uhr|h|hrs?|klo|को|पर|बजे|günü|صباح[اً]*|مساءً?|[صم]|[πμ]\.?μ\.?)$/.test(b))) last = i; }); return last < t.words.length - 1 ? last : -1;
}
/** Finds the sizes and the breaks: the approved sizes for a text of the approved length; for a longer one the largest that fit the zone. */
export function lay(p: Parts, s: Plan3): Laid {
  const { zone: z } = s, left = z.left !== undefined, less = !!s.c?.less, lead: Face = { ...RUBIK, fw: 700, ls: -0.018, ws: 0.07 }, big: Face = { ...RUBIK, fw: 900, ls: s.b.ls ?? -0.008, ws: 0.07 }, total = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const A = p.a && s.a ? new Words(p.a, lead, z.width / s.a.fs, 26, p.lang) : null, C = p.c && s.c ? new Words(p.c, lead, z.width / s.c.fs, 26, p.lang, less ? 0.1 : undefined) : null, quote = (cut = 0) => new Words(p.b, big, z.width / s.b.fs, cut, p.lang), whole = quote(), one = !!p.num && (!!p.count || whole.narrow(1) < whole.full * 1.5), Bs = one ? [] : [whole, ...[11, 15, 20].filter(n => whole.long > n).map(quote)], N = whole.words.length;
  // where a sentence is best broken: after its date, or before the words that Claude is quoted with
  const needs = (t: Words) => t.narrow(1) > t.full; if (A && needs(A)) A.after = date(A, p.lang); if (C) { const colon = C.words.findIndex((w, i) => w.endsWith(':') && i < C.words.length - 1); C.after = colon >= 0 ? colon : A || !needs(C) ? -1 : date(C, p.lang); }
  type Way = { n: number; fs: number; b: Break; v: number }; const NONE: Way = { n: 0, fs: 0, b: { q: [], toll: 0, odd: 0 }, v: 0 };
  /** What the size and the breaks of a sentence are worth. A second line under a quote is the joke, so it is not small, and it is not broken inside a phrase, least of all between a number and its word: “took 2 / hours.” */
  const worth = (t: Words, l: Lead, fs: number, { q, toll }: Break) => (C && less ? 0.4 : 0.9) * (fs / l.fs) - 0.015 * q.length - 0.03 * Math.max(0, (C && less ? 23 : 20) - fs) - (t === C && less ? total(q.slice(1).map(i => (STOP.test(t.words[i - 1]!) ? 0 : /\d$/.test(t.words[i - 1]!) ? 0.14 : 0.03))) : 0) - toll;
  /** a sentence on 1, 2, 3 .. lines, at most k of its approved size, each in the best way */
  const ways = (t: Words | null, l: Lead | undefined, k: number): Way[] => (!t || !l ? [NONE] : [1, 2, 3, 4, 5].flatMap(n => { let m: Way | null = null; for (const w of t.widths(n)) { const fs = Math.min(l.fs * k, z.width / w); if (fs < Math.min(l.fs * k, 17)) break; const b = t.break(n, () => z.width / fs)!, v = worth(t, l, fs, b); if (!m || v > m.v) m = { n, fs, b, v }; } return m ? [m] : []; }));
  let best: { v: number; a: Way; b: Way & { t: Words }; c: Way } | null = null;
  for (const k of [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7]) { if (less && k < 0.8) continue; const cs = ways(C, s.c, k);
    for (const a of ways(A, s.a, k)) for (const c of cs) {
      const y = A ? z.top + (CAP + total(A.steps(a.b.q, a.fs, s.a!.lh, left))) * a.fs + s.b.gap : z.top, room = z.bottom - y - (C ? s.c!.gap + (CAP + total(C.steps(c.b.q, c.fs, s.c!.lh, left)) + DOWN) * c.fs : 0);
      // the big part: as large as its place allows. A break is worth its size, less what its line ends lose, and a little less for uneven lines, for more of them, for small type and for a word that is cut
      let b: (Way & { t: Words }) | null = null;
      if (one) { const fs = Math.min(s.b.fs, z.width / whole.span(0, N), room / CAP); b = { ...NONE, n: 1, fs, t: whole, v: fs, b: { q: [0], toll: 0, odd: 0 } }; }
      else for (const [i, t] of Bs.entries()) for (let n = 1; n <= Math.min(8, t.words.length); n++) for (const w of t.widths(n)) {
        const f = i ? (t.hurt ? 0.625 : 0.833) : 1, foot = C ? 0 : DOWN; let fs = Math.min(s.b.fs, z.width / w, room / (CAP + (n - 1) * s.b.lh + foot)); if (fs * f <= (b?.v ?? 0)) break; const q = t.break(n, () => z.width / fs)!, up = s.b.gap + CAP * fs, down = (s.c?.gap ?? 0) + CAP * c.fs;
        const more = (A ? apart(A.edge(a.b.q.at(-1)!, A.words.length), a.fs, t.edge(0, q.q[1] ?? t.words.length), fs, up, air(a.fs, fs), left) - up : 0) + (C ? apart(t.edge(q.q.at(-1)!, t.words.length), fs, C.edge(0, c.b.q[1] ?? C.words.length), c.fs, down, air(fs, c.fs), left) - down : 0);
        fs = Math.min(fs, (room - more) / (CAP + total(t.steps(q.q, fs, s.b.lh, left)) + foot)); const v = fs * f * Math.exp(-q.toll - 0.1 * q.odd - 0.02 * (n - 2) - 0.03 * Math.max(0, 30 - fs)); if (v > (b?.v ?? 0) + 1e-6) b = { n, fs, b: q, v, t };
      }
      if (!b || b.fs < 8) continue; let last = c;
      if (C && z.edge) { const e = z.edge, y0 = y + (CAP + total(b.t.steps(b.b.q, b.fs, s.b.lh, left))) * b.fs + s.c!.gap + CAP * c.fs, q = C.break(c.n, l => (y0 + l * s.c!.lh * c.fs > e.y ? e.width : z.width) / c.fs); if (!q) continue; last = { ...c, b: q, v: worth(C, s.c!, c.fs, q) }; }
      const v = b.v / s.b.fs + a.v + last.v; if (!best || v > best.v + 1e-9) best = { v, a, b, c: last };
    }
  }
  const out: Laid = { a: [], b: [], c: [] }; if (!best) return out;
  const { a, b, c } = best, at = z.left !== undefined ? { left: z.left } : { mid: z.mid ?? 201 }; let y = z.top, above: { e: Edge; fs: number } | null = null;
  const stand = (t: Words, f: Face, { b: { q }, fs }: Way, lh: number, gap: number, more = {}) => {
    const n = t.words.length, base = q.map((i, l) => { const e = t.edge(i, q[l + 1] ?? n), step = l ? lh * fs : gap + CAP * fs; y += above ? apart(above.e, above.fs, e, fs, step, air(above.fs, fs), left) : CAP * fs; above = { e, fs }; return y; });
    return set(t === whole && one ? [p.b] : q.map((i, l) => t.line(i, q[l + 1] ?? n)), f, fs, l => base[l]!, at, s.ink, more);
  };
  if (A) out.a = stand(A, lead, a, s.a!.lh, 0); let sink = 0;
  if (s.b.even && A && C) { const { t, fs, b: { q } } = b, n = t.words.length, high = t.high(0, q[1] ?? n), step = apart(A.edge(a.b.q.at(-1)!, A.words.length), a.fs, t.edge(0, q[1] ?? n), fs, s.b.gap + CAP * fs, air(a.fs, fs), left); if (high > 0.6) sink = Math.max(0, (s.c!.gap - t.edge(q.at(-1)!, n).low * fs - (step - high * fs)) / 2); }
  out.b = stand(b.t, big, b, s.b.lh, s.b.gap + sink, { big: true, num: p.count }); if (C) out.c = stand(C, lead, c, s.c!.lh, s.c!.gap - sink); return out;
}
