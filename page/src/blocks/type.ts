import { cl, out, p, rem } from '../fit';
import { put, signs, type Line } from '../lines';

/** How a line of Blocks comes: it falls onto its place and stops dead. at = the time of the whole line, or of each of its words. from = how far it falls */
export interface Fall { at: number | number[]; from: number; /** what the number shows at a time, and until when it runs */ number?: (t: number) => string; until?: number; /** which side of it stays where it is */ keep?: 'left' | 'middle' }

/** The width that every digit gets while a number runs, as a part of the font size: with it the number does not shake although a 1 is narrower than a 4. A 1 at the front keeps its own width. */
const CELL = [0.704, 0.557] as const, FALL = 0.16;
/** seconds in which the digits close up to their own spacing once the number is complete */
const CLOSE = 0.14;

/** A number that runs. Every sign has its own place, counted from the right: 7 -> 4,306 fills up to the left. */
class Count {
  private cells: HTMLElement[]; private run: { w: number; gap: number }[]; private one: number; private last: boolean[]; private shown = '';
  constructor(host: HTMLElement, private l: Line, private q: Fall) {
    const n = l.words.length, wide = CELL[0] * l.fs + l.ls; this.one = CELL[1] * l.fs + l.ls;
    this.cells = l.words.map(() => { const e = document.createElement('span'); host.append(e); return e; });
    this.run = l.words.map((w, j) => { const next = l.words[j + 1]; return { w: /^\d$/.test(w.t) && !(j === 0 && w.t === '1') ? wide : next ? Math.min(w.w, next.x - w.x) : w.w, gap: next ? Math.max(0, next.x - w.x - w.w) : 0 }; });
    // the signs that change last take their final place at once, the others close up
    const before = signs(q.number!((q.until ?? 0) - 0.02)); this.last = l.words.map((w, j) => before[before.length - n + j] !== w.t);
  }
  /** t = the film's clock */
  draw(t: number) {
    const { l, q, cells, run } = this, n = cells.length, until = q.until ?? 0, e = t < until ? 0 : out((t - until) / CLOSE, 3), s = t < until ? signs(q.number!(t)) : l.words.map(w => w.t), first = n - s.length;
    const key = `${s.join('|')}${e}`; if (key === this.shown) return; this.shown = key;
    const w = run.map((r, j) => (j === first && s[0] === '1' ? this.one : r.w)), sum = (a: number) => run.slice(a).reduce((v, r, j) => v + w[a + j]! + r.gap, 0);
    // as long as the number is shorter than its last value, it stands in the middle or at the left of its place
    let x = q.keep === 'middle' ? (l.w - sum(first)) / 2 : 0;
    cells.forEach((c, j) => {
      const y = c.style, end = l.words[j]!, sign = s[j - first]; if (sign === undefined) { y.display = 'none'; return; }
      const k = this.last[j] && t >= until ? 1 : e; y.display = ''; if (c.textContent !== sign) c.textContent = sign; y.left = rem(x * (1 - k) + end.x * k); y.width = rem(w[j]! * (1 - k) + end.w * k); y.textAlign = j === first && q.keep !== 'middle' ? 'left' : 'center'; x += w[j]! + run[j]!.gap;
    });
  }
}

class Row {
  readonly el = document.createElement('div'); private parts: HTMLElement[] = []; private count: Count | null = null;
  constructor(l: Line, private fall: Fall) {
    const e = this.el, all = document.createElement('div'); e.className = 'row'; all.className = 'all'; if (l.rtl) all.dir = 'rtl'; e.append(all);
    e.style.cssText = `left:${rem(l.x)};top:${rem(l.y)};width:${rem(l.w)};height:${rem(l.lh)};font-size:${rem(l.fs)};line-height:${rem(l.lh)};letter-spacing:${rem(l.ls)};word-spacing:${rem(l.ws)};font-weight:${l.fw};color:${l.ink}`;
    if (fall.number) { this.count = new Count(all, l, fall); this.parts = [all]; }
    else if (l.num || typeof fall.at !== 'number') for (const w of l.words) { const d = document.createElement('span'); if (l.rtl) d.dir = 'rtl'; put(d, w.t, l.fw === 900); d.style.left = rem(w.x); all.append(d); this.parts.push(d); }
    else { put(all, l.text, l.fw === 900); this.parts = [all]; }
  }
  private at(j: number) { const a = this.fall.at; return typeof a === 'number' ? a : a[Math.min(j, a.length - 1)]!; }
  /** the moment the last part has landed */
  get end() { return Math.max(this.fall.number ? this.fall.until! + CLOSE : 0, this.at(this.parts.length - 1) + FALL); }
  /** t = the clock on which the line comes, c = the clock of what is counted */
  draw(t: number, c: number) {
    this.parts.forEach((e, j) => {
      const at = this.at(j), a = p(t, at, FALL), s = e.style; if (t < at) { s.visibility = 'hidden'; return; }
      s.visibility = ''; s.opacity = a >= 1 ? '' : String(cl((t - at) / 0.05)); s.transform = a >= 1 ? '' : `translateY(${rem(-this.fall.from * (1 - a * a))})`;
    });
    this.count?.draw(c);
  }
}

/** All the type of one screen. */
export class Type {
  readonly el = document.createElement('div'); private rows: Row[];
  constructor(readonly lines: Line[], falls: Fall[]) { this.el.className = 'type'; this.el.setAttribute('aria-hidden', 'true'); this.rows = lines.map((l, i) => new Row(l, falls[i]!)); for (const r of this.rows) this.el.append(r.el); }
  get end() { return Math.max(0, ...this.rows.map(r => r.end)); }
  /** t: the clock of each line; count: the film's own clock */
  draw(t: (i: number) => number, count: number) { this.rows.forEach((r, i) => r.draw(t(i), count)); }
}
