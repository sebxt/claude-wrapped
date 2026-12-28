import { cl, out, p, rem } from '../fit';
import type { Line } from './set';

/** How a line comes: up out of its own base line. words: the time of each word. hard: every word stops dead. */
interface Plan { at: number; dur: number; words?: number[]; hard?: boolean; /** what a number shows, and until when it runs */ number?: (t: number) => string; until?: number }
const CLOSE = 0.14, LEAD = 0.07;   // seconds in which the digits of a finished number close up; between two lines of a sentence
const settle = (q: number) => 1 - (1 - cl(q)) ** 3.2;   // quick at first, and the last steps can be counted

/** a number that runs: every sign has its own place, counted from the right, and none of them shakes */
class Count {
  private cells: HTMLElement[]; private shown = ''; private wide: number; private keep: boolean[];
  constructor(host: HTMLElement, private l: Line, private q: Plan, private middle: boolean) {
    this.cells = l.words.map(() => { const e = document.createElement('span'); host.append(e); return e; }); this.wide = Math.max(...l.words.filter(w => /\d/.test(w.h)).map(w => w.w), l.fs * 0.6);
    const before = signs(q.number!(q.until! - 0.02)), n = l.words.length; this.keep = l.words.map((w, j) => before[before.length - n + j] !== w.h);
  }
  draw(t: number) {
    const { l, q, cells } = this, n = cells.length, e = t < q.until! ? 0 : out((t - q.until!) / CLOSE), now = e ? l.words.map(w => w.h) : signs(q.number!(t)), key = now.join('|') + e; if (key === this.shown) return; this.shown = key;
    const first = n - now.length, w = l.words.map((v, j) => (/\d/.test(v.h) && !(j === first && now[0] === '1') ? this.wide : v.w)), sum = w.slice(first).reduce((a, b) => a + b, 0); let x = this.middle ? (l.w - sum) / 2 : 0;
    cells.forEach((c, j) => { const s = c.style, end = l.words[j]!, sign = now[j - first]; if (sign === undefined) { s.display = 'none'; return; } const k = this.keep[j] && e > 0 ? 1 : e; s.display = ''; if (c.textContent !== sign) c.textContent = sign; s.left = rem(x * (1 - k) + end.x * k); s.width = rem(w[j]! * (1 - k) + end.w * k); s.textAlign = 'center'; x += w[j]!; });
  }
}
const signs = (s: string) => s.match(/\d|[^\d\s]/g) ?? [];

class Row {
  readonly el = document.createElement('div'); private parts: HTMLElement[] = []; private count: Count | null = null;
  constructor(private l: Line, private q: Plan, ink: string, middle: boolean) {
    const s = this.el.style, all = document.createElement('div'); this.el.className = 'row'; all.className = 'all'; this.el.append(all);
    s.cssText = `left:${rem(l.x)};top:${rem(l.y)};width:${rem(l.w)};height:${rem(l.lh)};font-size:${rem(l.fs)};line-height:${rem(l.lh)};letter-spacing:${rem(l.ls)};font-weight:${l.fw};color:${ink}`;
    if (q.number) { this.count = new Count(all, l, q, middle); this.parts = [all]; } else for (const w of l.words) { const d = document.createElement('span'); d.dir = 'auto'; d.textContent = w.h; d.style.left = rem(w.x); all.append(d); if (q.words) this.parts.push(d); } if (!this.parts.length) this.parts = [all];
    // cut off at its base line, with room for the letters that hang below it
    const side = rem(-l.fs * (q.number ? 1 : 0.3)); s.clipPath = `inset(${rem(-l.fs * 0.3)} ${side} ${rem(-l.fs * 0.1)} ${side})`;
  }
  get end() { const { q } = this; return Math.max(q.number ? q.until! + CLOSE : 0, (q.words?.at(-1) ?? q.at) + q.dur); }
  draw(t: number) {
    const { q, l } = this; this.parts.forEach((e, j) => { const at = q.words?.[j] ?? q.at, a = p(t, at, q.dur), s = e.style; if (t < at) { s.visibility = 'hidden'; return; } s.visibility = ''; s.transform = a >= 1 ? '' : `translateY(${rem(l.fs * 1.24 * (q.hard ? 1 - a ** 1.4 : 1 - out(a, 3.4)))})`; });
    this.count?.draw(t);
  }
}

/** when each line comes, as in the approved player: the sentence at once, the quote at the pace of speech, the number runs */
function plans(lines: Line[], lang: string): Plan[] {
  const words = lines.filter(l => l.k === 'quote').flatMap(l => l.words.map(w => w.h)), say = words.join(''), hard = say.length > 5 && /\p{Lu}{3}/u.test(say) && say === say.toUpperCase(), pace = (hard ? 0.125 : 0.1) * Math.min(1, 15 / Math.max(1, words.length)); let t = 0.02, q = 0, stop = 0;
  return lines.map((l): Plan => {
    if (l.k === 'quote') { if (!q) q = t + 0.12; const at = l.words.map(w => { const a = q; q += pace + (/[.,!?…:;]$/.test(w.h) ? 0.14 : 0); return a; }); t = q; return { at: at[0]!, words: at, dur: hard ? 0.115 : 0.34, hard }; }
    if (l.k === 'num') { const n = +l.words.map(w => w.h).join('').replace(/\D/g, ''), plain = !l.words.some(w => /\D/.test(w.h)) && n > 1999 && n < 2100, a = t + 0.02; if (plain) { t = a + 0.5; stop = a + 0.42; return { at: a, words: l.words.map((_, i) => a + i * 0.07), dur: 0.5 }; } const dur = Math.min(1.35, 0.45 + Math.log10(n + 1) * 0.3); stop = a + dur; t = stop - 0.1; return { at: a, dur: 0.42, until: stop, number: x => Math.max(1, Math.floor(1 + (n - 1) * settle((x - a) / dur))).toLocaleString(lang) }; }
    if (l.k === 'side') return { at: stop + 0.04, dur: 0.36 };
    const a = t; t += LEAD; return { at: a, dur: 0.36 };
  });
}

/** all the type of one screen */
export class Type {
  readonly el = document.createElement('div'); private rows: Row[];
  constructor(lines: Line[], ink: string, middle: boolean, lang: string) { this.el.className = 'type'; const q = plans(lines, lang); this.rows = lines.map((l, i) => new Row(l, q[i]!, ink, middle)); for (const r of this.rows) this.el.append(r.el); }
  get end() { return Math.max(0, ...this.rows.map(r => r.end)); }
  /** t = seconds since the first line began */
  draw(t: number) { for (const r of this.rows) r.draw(t); }
}
