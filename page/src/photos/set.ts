import { layer } from '../screen';

/** What a screen says: the sentence before, then the quote or the number, what stands beside the number, and the sentence after it. */
export interface Said { lead?: string; quote?: string; num?: string; side?: string; tail?: string; /** the first and the last screen: everything in the middle */ middle?: boolean; /** size of the sentences, 26 when nothing is said */ size?: number }
export interface Word { h: string; x: number; w: number }
/** One line of type: its place on the phone (points), its font, and the place of every word in it. */
export interface Line { k: 'lead' | 'quote' | 'num' | 'side' | 'tail'; words: Word[]; x: number; y: number; w: number; fs: number; lh: number; ls: number; fw: number }
export interface Block { lines: Line[]; /** from the top of its first line to the foot of its last */ h: number; /** size of the large type */ fs: number }

const WIDE = 402, LEFT = 22, FULL = 358;   // the type stands 22 points from both sides
interface Font { fw: number; ls: number; /** height of a capital or a digit, foot of the letters below the base line, and the box of the line, all as parts of the size */ cap: number; up: number; down: number }

/** the widths of the typeface, measured once for each word, as parts of the size */
class Ruler {
  private box = layer('photo'); private span = document.createElement('span'); private g = document.createElement('canvas').getContext('2d')!; private kept = new Map<string, number>(); private family: string; readonly bold: Font; readonly heavy: Font; /** how far a comma hangs below the base line */ readonly hang: number;
  constructor() {
    const t = document.createElement('div'); t.className = 'type'; t.append(this.span); this.box.append(t); this.box.style.visibility = 'hidden'; this.span.style.cssText = 'position:absolute;white-space:pre;font-size:200px;line-height:1'; document.body.append(this.box); this.family = getComputedStyle(this.span).fontFamily; this.bold = this.font(700, -0.018); this.heavy = this.font(800, -0.01); this.g.font = `800 200px ${this.family}`; this.hang = this.g.measureText(',').actualBoundingBoxDescent / 200;
  }
  private font(fw: number, ls: number): Font { this.g.font = `${fw} 200px ${this.family}`; const m = this.g.measureText('08'), b = this.g.measureText('g'); return { fw, ls, cap: m.actualBoundingBoxAscent / 200, up: (m.fontBoundingBoxAscent ?? 190) / 200, down: (b.fontBoundingBoxDescent ?? 50) / 200 }; }
  width(s: string, f: Font) { const key = `${f.fw} ${f.ls} ${s}`; let w = this.kept.get(key); if (w === undefined) { this.span.style.fontWeight = String(f.fw); this.span.style.letterSpacing = `${f.ls}em`; this.span.textContent = s; w = this.span.getBoundingClientRect().width / 200; this.kept.set(key, w); } return w; }
  /** how far the ink of a sign begins right of its place */
  edge(s: string, f: Font) { const key = `${f.fw} | ${s[0]}`; let w = this.kept.get(key); if (w === undefined) { this.g.font = `${f.fw} 200px ${this.family}`; w = -this.g.measureText(s[0] ?? '').actualBoundingBoxLeft / 200; this.kept.set(key, w); } return w; }
  free() { this.box.remove(); }
}
let ruler: Ruler | null = null;
/** the block as large as it fits into this height */
export function fill(s: Said, room: number): Block { let tall = room, b = compose(s, tall, 88); for (let i = 0; i < 4 && b.h > room; i++) b = compose(s, (tall -= b.h - room + 1), 88); return b; }
export async function rule(): Promise<Ruler> {
  const probe = layer('photo'), t = document.createElement('div'); t.className = 'type'; probe.append(t); probe.style.visibility = 'hidden'; document.body.append(probe); const family = getComputedStyle(t).fontFamily; probe.remove();
  await Promise.race([Promise.all([700, 800].map(w => document.fonts.load(`${w} 20px ${family}`))), new Promise(r => setTimeout(r, 4000))]); ruler?.free(); return (ruler = new Ruler());
}

/** Breaks words into n lines so that the longest line is as short as it can be, and the others are as even as they can be. */
function breaks(w: number[], gap: number, n: number): { cut: number[]; max: number } | null {
  const N = w.length; if (n > N) return null; const sum = [0]; for (const v of w) sum.push(sum.at(-1)! + v); const len = (i: number, j: number) => sum[j]! - sum[i]! + gap * (j - i - 1);
  const pass = (cost: (l: number) => number, add: (a: number, b: number) => number) => { let best = Array.from({ length: N + 1 }, (_, j) => (j ? Infinity : 0)); const from: number[][] = []; for (let k = 0; k < n; k++) { const next = Array<number>(N + 1).fill(Infinity), f = Array<number>(N + 1).fill(0); for (let j = k + 1; j <= N; j++) for (let i = k; i < j; i++) { const c = add(best[i]!, cost(len(i, j))); if (c < next[j]!) { next[j] = c; f[j] = i; } } best = next; from.push(f); } const cut = [N]; for (let k = n - 1; k >= 0; k--) cut.unshift(from[k]![cut[0]!]!); return { cut, value: best[N]! }; };
  const max = pass(l => l, Math.max).value; return { cut: pass(l => (l > max + 1e-9 ? Infinity : (max - l) ** 2), (a, b) => a + b).cut, max };
}

/** languages that put no spaces between words */
const dense = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}]/u, rtl = /[\p{Script=Hebrew}\p{Script=Arabic}]/u;
function split(s: string): string[] {
  if (!dense.test(s) || !('Segmenter' in Intl)) return s.trim().split(/[ \n\t]+/).filter(Boolean); const all: string[] = [];
  // a sign that is no word stays with its neighbor: an opening mark with the next word, everything else with the last one
  let open = ''; for (const { segment: t, isWordLike } of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(s.trim())) { if (/^[“„«「『（(]$/.test(t)) { open += t; continue; } if (!isWordLike && all.length && !open) all[all.length - 1] += t; else { all.push(open + t); open = ''; } } if (open && all.length) all[all.length - 1] += open; return all;
}
export const digits = (s: string) => s.match(/\d|[^\d\s]/g) ?? [];

/** the room between two words, as a part of the size */
const between = (r: Ruler, s: string, f: Font) => (dense.test(s) ? 0 : r.width('n n', f) - 2 * r.width('n', f));
/** lines of one size that stand where they are told */
function row(r: Ruler, words: string[], f: Font, fs: number, k: Line['k'], y: number, lh: number, middle: boolean): Line {
  const gap = between(r, words.join(''), f) * fs, ws: Word[] = []; let x = 0; for (const h of words) { const w = r.width(h, f) * fs; ws.push({ h, x, w }); x += w + gap; } const w = x - gap; if (rtl.test(words.join(''))) for (const v of ws) v.x = w - v.x - v.w;
  return { k, words: ws, x: middle ? (WIDE - w - f.ls * fs) / 2 : LEFT - r.edge(words[0]!, f) * fs, y, w, fs, lh, ls: f.ls * fs, fw: f.fw };
}
/** stands in a sentence where it takes a breath */
export const BREATH = '\u2028';
/** a sentence; a new line in it stays one */
function para(r: Ruler, text: string, f: Font, fs: number, lh: number, k: Line['k'], y: number, middle: boolean): Line[] {
  const gap = between(r, text, f), all: Line[] = [];
  // a sentence is best broken where it takes a breath, when both parts fit
  const halves = (t: string) => { const two = t.split(BREATH), fit = two.every(h => { const w = split(h).map(v => r.width(v, f)); return (w.reduce((a, b) => a + b, 0) + gap * (w.length - 1)) * fs <= (middle ? 340 : 352); }); return fit ? two : [two.join(' ')]; };
  for (const whole of text.split('\n')) for (const part of halves(whole)) { const words = split(part), w = words.map(h => r.width(h, f)); if (!words.length) continue; let n = 1, b = breaks(w, gap, 1)!; while (b.max * fs > (middle ? 340 : 352) && n < words.length) b = breaks(w, gap, ++n)!; b.cut.slice(1).forEach((j, i) => all.push(row(r, words.slice(b.cut[i]!, j), f, fs, k, y + all.length * lh, lh, middle))); }
  return all;
}

/** does a letter that hangs down stand right above one that reaches up? */
function meet(r: Ruler, upper: string[], lower: string[], f: Font, gap: number): boolean {
  const spots = (words: string[], which: RegExp) => { const all: [number, number][] = []; let x = -r.edge(words[0]!, f); for (const w of words) { [...w].forEach((c, i, a) => { if (which.test(c)) all.push([x + r.width(a.slice(0, i).join(''), f), x + r.width(a.slice(0, i + 1).join(''), f)]); }); x += r.width(w, f) + gap; } return all; };
  const down = spots(upper, /[gjpqyçQ,;()[\]]/), up = spots(lower, /[bdfhijklt\p{Lu}\d?!“”"'’‘()]|[^\u0000-\u007f]/u); return down.some(([a, b]) => up.some(([c, d]) => a < d - 0.06 && c < b - 0.06));
}

/** The whole block. tall = how high the large type may be, most = its largest size. The gaps are those of the approved screens. */
export function compose(s: Said, tall: number, most = 60): Block {
  const r = ruler!, { bold, heavy } = r, middle = !!s.middle, lines: Line[] = []; let y = 0, fs = 0;
  const size = s.size ?? 26, tight = Math.round(size * 1.155); if (s.lead) { lines.push(...para(r, s.lead, bold, size, tight, 'lead', 0, middle)); y = lines.length * tight; }
  // the box of a line: its base line lies at `base` below its top
  const base = (f: Font, size: number, lh: number) => (lh - (f.up + f.down) * size) / 2 + f.up * size, under = (f: Font, size: number, lh: number, gap: number) => y + gap + f.cap * size - base(f, size, lh);
  if (s.quote) {
    const words = split(s.quote), w = words.map(h => r.width(h, heavy)), gap = between(r, s.quote, heavy); let best: { cut: number[]; fs: number; score: number } | null = null;
    // fewer lines when more of them bring little, and no last line with one short word
    for (let n = 1; n <= Math.min(6, words.length); n++) { const b = breaks(w, gap, n)!, size = Math.min(most, FULL / b.max, tall / n), from = b.cut.at(-2)!, last = w.slice(from).reduce((a, v) => a + v, 0) + gap * (w.length - from - 1), score = size * (n > 1 && last < b.max * 0.45 ? 0.84 : 1); if (!best || score > best.score * 1.08) best = { cut: b.cut, fs: size, score }; }
    fs = best!.fs; const { cut } = best!, rows = cut.slice(1).map((j, i) => words.slice(cut[i]!, j)), lh = fs * (rows.some((v, i) => i > 0 && meet(r, rows[i - 1]!, v, heavy, gap)) ? 1.09 : 0.995), top = under(heavy, fs, lh, lines.length ? 13.5 : 0); cut.slice(1).forEach((j, i) => lines.push(row(r, words.slice(cut[i]!, j), heavy, fs, 'quote', top + i * lh, lh, middle))); y = top + (cut.length - 1) * lh;
  }
  if (s.num) {
    const f: Font = { ...heavy, ls: -0.018 }, signs = digits(s.num), w = signs.reduce((v, h) => v + r.width(h, f), 0), side = s.side ? r.width(s.side, bold) * 26 + 12 : 0; fs = Math.min((FULL - side) / w, tall / f.cap); const lh = fs, top = under(f, fs, lh, lines.length ? 15 : 0), l: Line = { k: 'num', words: [], x: 0, y: top, w: w * fs, fs, lh, ls: f.ls * fs, fw: 800 };
    let x = 0; for (const h of signs) { const v = r.width(h, f) * fs; l.words.push({ h, x, w: v }); x += v; } l.x = middle ? (WIDE - l.w - l.ls) / 2 : LEFT - r.edge(signs[0]!, f) * fs; lines.push(l); const foot = top + base(f, fs, lh); y = foot + 4;
    if (s.side) lines.push({ ...row(r, [s.side], bold, 26, 'side', foot - base(bold, 26, 33), 33, false), x: l.x + l.w + 12 });
    if (s.tail) { const low = signs.some(h => !/\d/.test(h)) ? r.hang * fs + 1 : 0, gap = Math.max(13, low), t = para(r, s.tail, bold, size, tight, 'tail', foot + gap, middle); lines.push(...t); y = foot + gap + t.length * tight; }
  }
  return { lines, h: y, fs };
}
