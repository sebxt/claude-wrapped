import { cl, out, p } from '../fit';
import { Scene } from './scene';
import { rect, type Ring } from './shape';
import { drop, fall, near, Sheet, type Piece } from './sheet';
import { block, broken, digits, fit, fromRight, row, seenAs, wide, type Letter, type Type } from './type';

/** the lines of the page are P apart, the first one lies under the first row of the sentence; the last one that is written on is line 15 */
const P = 41.7, TOP = 70.5, END = 15, base = (k: number) => TOP + k * P, X0 = 44, X1 = 386, WIDE = X1 - X0, INK = '#1D1A17', RED = '#E8391B', BLUE = '#5DA9F0';
/** a strip from one place to another, w wide */
const strip = (x0: number, y0: number, x1: number, y1: number, w: number): Ring => { const l = Math.hypot(x1 - x0, y1 - y0), a = ((y0 - y1) / l) * (w / 2), b = ((x1 - x0) / l) * (w / 2); return [x0 + a, y0 + b, x1 + a, y1 + b, x1 - a, y1 - b, x0 - a, y0 - b]; };

/** How the groups of five stand: every row on a line, as large as the free lines let them be. rise = lines for one row, or the part of a line when several rows share it (1/2, 1/3); cols = groups in a row, step from one to the next, tall = the length of a stroke */
export function rows(groups: number, free: number): { rise: number; cols: number; step: number; tall: number } {
  for (const rise of [6, 5, 4, 3, 2, 1, ...Array.from({ length: 40 }, (_, i) => 1 / (i + 2))]) {
    const tall = P * (rise > 1 ? rise - 0.2 * rise ** 0.6 : rise * 0.8), most = Math.floor(free / rise + 1e-6), need = Math.ceil(groups / Math.max(1, most)); if (!most || WIDE / need < tall * (rise > 1 ? 0.56 : 0.54)) continue;
    // of all numbers of columns the one that fills the free lines best, with no holes between the groups
    let cols = need, best = 1e9; for (let c = need; c <= Math.min(groups, need * 3); c++) { const k = Math.ceil(groups / c), bad = (0.35 * (k * c - groups)) / c + 2.2 * Math.max(0, WIDE / c / tall - (rise === 1 || rise === 2 ? 1.25 : 1.4)) + (most - k) / most + (WIDE / c / tall < 0.8 ? 1.5 * (0.8 - WIDE / c / tall) : 0); if (bad < best - 1e-9) { best = bad; cols = c; } }
    return { rise, cols, tall, step: cols > 1 ? Math.min(tall * 1.45, (WIDE - 0.945 * Math.min(tall, WIDE / cols)) / (cols - 1)) : WIDE };
  }
  return { rise: 1 / 42, cols: 200, step: WIDE / 200, tall: P / 52 };
}
interface Stroke { q: Piece; /** when it is on the paper */ at: number; red: boolean; /** 0 = not there, 1 = at rest, 2 = moves */ is: number }

/** How often Claude said it: a yellow writing pad, on every line a row. What Claude said is slammed onto the sheet in red; then it is counted in strokes, one two three four and one across, faster and faster; the number is the sum. */
export class Right extends Scene {
  static color = '#FFE766'; static light = { az: 130, el: 35, sun: 4.25, color: '#FFF6EA', sky: '#F2F2F4', strength: 0.72 }; dur = 3.2;
  private lead: Piece[] = []; private said: Piece[] = []; private mid: [number, number] = [0, 0]; private strokes: Stroke[] = []; private sum: Piece[] = []; private tail: { q: Piece; at: number }[] = []; private done = 0;
  protected *cut() {
    const b = this.beat, n = Math.max(1, b.n ?? 1), s = new Sheet(Right.color, Right.light, { var: 0.03 }), flat = { z: 0.05, thick: 0, var: 0.03 }; for (let k = 0; k < 22; k++) s.cut([rect(-200, base(k) + 0.25, 800, 1.3)], { ...flat, color: BLUE }); for (const x of [27.6, 31.4]) s.cut([rect(x - 0.6, -300, 1.2, 1500)], { ...flat, color: RED, z: 0.07 });
    // the sentence: what is quoted is red; when it is long it has rows of its own
    const say: Omit<Type, 'size'> = { weight: 1, x: X0, track: -0.01 }, [l, r] = [...(this.story.marks ?? '“”')] as [string, string], a = (b.a ?? '').trim(), side: Omit<Type, 'size'> = fromRight(a) ? { x: X0 + WIDE, by: 'right' } : {}, i0 = a.indexOf(l), i1 = a.lastIndexOf(r), cited = i0 >= 0 && i1 > i0, quote = cited ? a.slice(i0, i1 + r.length).replace(/'/g, '’') : '', before = cited ? a.slice(0, i0).trim() : a, after = cited ? a.slice(i1 + r.length).trim() : '', MOST = 36.4;
    let lines: string[] = [], red: boolean[][] = [], size = MOST; const set = (t: string, most: number, on: boolean) => { if (!t) return; const q = broken(t, WIDE, most, { ...say, size: MOST }); const whole = seenAs(t), one = fit(whole, WIDE, MOST, say); if (q.rows.length > 1 && one > 30) { q.rows = [whole]; q.size = one; } for (const w of q.rows) { lines.push(w); red.push([...w].map(() => on)); } size = Math.min(size, q.size); };
    if (cited && (fromRight(a) || wide(quote, { ...say, size: MOST }) > WIDE * 0.5)) { set(before, 2, false); set(quote, 2, true); set(after, 2, false); }
    else { const q = broken(cited ? `${a.slice(0, i0)}${quote}${a.slice(i1 + r.length)}` : a, WIDE, 3, { ...say, size: MOST }); let on = false; lines = q.rows; size = q.size; red = lines.map(t => [...t].map(c => { if (!on && c === l && cited) return (on = true); if (on && c === r) { on = false; return true; } return on; })); }
    lines.forEach((t, k) => { const o = lines[k + 1]; if (o !== undefined && t.endsWith(` ${l}`)) { lines[k] = t.slice(0, -2).trim(); lines[k + 1] = `${l} ${o}`; red[k + 1] = [...lines[k + 1]!].map(() => true); } }); size = Math.min(size, ...lines.map(t => fit(t, WIDE, MOST, say))); yield;
    const rest = b.c ? broken(b.c, WIDE, 2, { ...say, size }) : { rows: [], size }, text = lines.flatMap((t, k) => row(t, { ...say, ...side, size, y: base(k) }, k)), isRed = (q: Letter) => !!red[q.row]?.[q.i], thin = { z: 0.4, thick: 1.1 }; this.lead = s.letters(text.filter(q => !isRed(q)), { color: INK, ...thin }); this.said = s.letters(text.filter(isRed), { color: RED, ...thin }); yield;
    const box = text.filter(isRed).map(q => q.box); if (box.length) this.mid = [(Math.min(...box.map(q => q[0])) + Math.max(...box.map(q => q[2]))) / 2, (Math.min(...box.map(q => q[1])) + Math.max(...box.map(q => q[3]))) / 2];
    // the number stands on a line, too: as wide as the page, and four or five lines high
    const big = digits(n, this.story.lang), num: Omit<Type, 'size'> = { track: -0.02, air: 5.5, x: X0 }, one = row(big, { ...num, size: 100 }), up = Math.max(...one.map(q => -q.box[1])), low = Math.max(...one.map(q => q.box[3])), wish = Math.min(fit(big, WIDE, 1e3, num), ((4.55 * P) / up) * 100), tall = (wish * up) / 100, high = Math.max(2, Math.min(5, Math.ceil((tall * 0.92 + 17) / P))), number = Math.min(wish, ((high * P - 17) / up) * 100), foot = lines.length - 1 + high, tail = (low * number) / 100 > 9 ? 2 : 1, next = rest.rows.length ? foot + tail + rest.rows.length - 1 : foot;
    if (number < wish && big.length > 2) num.track = num.track! + (wide(big, { ...num, size: wish }) - wide(big, { ...num, size: number })) / number / (big.length - 1);
    this.sum = s.letters(row(big, { ...num, ...side, size: number, y: base(foot) - 0.6 }), { color: INK, z: 0.4, warp: 3, thick: 5.8 }); yield; const under = block(rest.rows, { ...say, ...side, size: rest.size, y: base(foot + tail) }, P / rest.size), stop = rest.rows.join(' ').indexOf('. ');
    // the strokes
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, bell = (d: number) => d * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()), groups = Math.ceil(n / 5), full = Math.floor(n / 5), { rise, cols, step, tall: H } = rows(groups, END - next - 1), g = H / 33.36, cell = Math.min(step, H * 1.03), loose = g ** 0.65, gap = Math.min(0.197 * cell, 0.205 * H), w = Math.min(0.0989 * H, 0.54 * gap), over = Math.min(0.125 * cell, 0.12 * H), bent = n <= 800, thick = cl(0.9 * g ** 0.6, 0.45, 2.2), paper = { z: 0.4, thick, seed: 0 }, A = 0.84, SPAN = Math.min(1.5, 0.72 + 0.26 * Math.log2(groups)), at = (k: number) => A + 0.45 * (1 - 0.6 ** k) + (SPAN - 0.45) * (k / Math.max(1, full)) ** (1 / 1.7);
    const lay = (q: Ring, color: string, z: number, when: number, lift?: (x: number, y: number) => number) => { this.strokes.push({ q: s.cut([q], { color, ...paper, z, ...(lift ? { lift, step: 4.5 * Math.max(1, g) } : {}) }), at: when, red: color === RED, is: 1 }); };
    for (let i = 0; i < groups; i++) {
      const x = X0 + over + w / 2 + (i % cols) * step + bell(0.35 * loose), y = base(next + 1 + rise * (Math.floor(i / cols) + 1)) - H + 0.3 * g + bell(0.3 * loose), lean = bell(0.022), five = i < full, m = five ? 4 : n - 5 * full, from = at(i), long = at(i + 1) - from, ends: ((y: number) => number)[] = [], xs: number[] = [];
      for (let j = 0; j < m; j++) {
        // the very last one leans, as if the hand were tired
        const last = !five && j === m - 1 && m > 1, a = last ? 0.17 : lean + bell(0.03), cx = x + j * gap + bell(0.28 * loose) + (last ? 3.2 * g : 0), cy = y + H / 2 + bell(0.6 * loose), L = H * (1 + bell(0.022 * (loose / g))) * 0.5, dx = Math.sin(a) * L, dy = Math.cos(a) * L, top = rnd() < 0.5, amp = Math.min(2, Math.abs(bell(1.1)) + 0.2) * g ** 0.7, y0 = cy - dy, y1 = cy + dy, h = (v: number) => amp * cl(top ? (y1 - v) / (y1 - y0) : (v - y0) / (y1 - y0)) ** 4;
        ends.push(h); xs.push(cx); lay(strip(cx - dx, cy - dy, cx + dx, cy + dy, w), INK, 0.4, five ? from + long * 0.19 * j : A + (full ? SPAN - 0.45 * 0.6 ** full : 0) + 0.08 + 0.12 * j, bent ? (_, v) => h(v) : undefined);
      }
      if (five) {
        const u = x - w / 2 - over + bell(0.5 * loose), v = y + H * 0.78 + bell(loose), u1 = x + 3 * gap + w / 2 + over + bell(0.5 * loose), v1 = y + H * 0.22 + bell(loose), amp = (Math.abs(bell(1)) + 0.2) * g ** 0.7, left = rnd() < 0.5, z = Math.max(...ends.map((h, j) => Math.max(...[-3, 0, 3].map(d => h(v + ((v1 - v) * (xs[j]! - u)) / (u1 - u) + d * g))))); lay(strip(u, v, u1, v1, w * 1.1), RED, 0.4 + thick + (bent ? z : 0) + 0.1, from + long * 0.8, bent ? X => amp * cl(left ? (u1 - X) / (u1 - u) : (X - u) / (u1 - u)) ** 5 : undefined);
      }
      if (i % 6 === 5) yield;
    }
    this.done = Math.max(A + SPAN, ...this.strokes.map(q => q.at)) + (n % 5 ? -0.08 : 0.12); const words = s.letters(under, { color: INK, ...thin }); let k = 0, chars = 0; words.forEach((q, i) => { const e = under[i]!; if (i && under[i - 1]!.row !== e.row) chars += [...rest.rows[e.row - 1]!].length + 1; const second = stop >= 0 && chars + e.i > stop; this.tail.push({ q, at: this.done + 0.34 + (second ? 0.31 : 0) + k++ * (second ? 0.01 : 0.013) }); });
    this.dur = Math.max(this.done + 0.1 * (this.sum.length - 1) + 0.48, ...this.tail.map(q => q.at + 0.26)) + 0.02; return s;
  }
  protected move(t: number) {
    this.lead.forEach((q, i) => drop(q, t, 0.02 + i * 0.0095, 0.28, 100, { rot: i % 2 ? 10 : -10 }));
    // what Claude said falls as one piece and at full speed
    const k = 1 - fall(p(t, 0.5, 0.17), 1.6), u = near(130 * k, 400); this.said.forEach(q => (t < 0.5 ? q.hide() : q.set({ x: (q.cx - this.mid[0]) * (u - 1), y: (q.cy - this.mid[1]) * (u - 1), h: 130 * k, scl: u })));
    // a black stroke is put down like a pen does it, first the upper end; the red one is pulled across from the lower left
    for (const o of this.strokes) { const f = o.red ? 0.2 : 0.15, k = 1 - p(t, o.at - f, f); if (k >= 1) { if (o.is) { o.q.hide(); o.is = 0; } } else if (k <= 0) { if (o.is !== 1) { o.q.set(); o.is = 1; } } else { o.is = 2; if (o.red) { const e = k ** 1.5; o.q.set({ x: -125 * e, y: 76 * e, h: 55 * e, scl: near(55 * e, 400), ty: -14 * e }); } else { const e = k ** 1.4; o.q.set({ y: 10 * e, h: 75 * e, tx: -62 * e, scl: near(75 * e, 400), rot: -12 * e }); } } }
    this.sum.forEach((q, i) => { const a = this.done + i * 0.1, e = p(t, a, 0.48), far = 1 - out(p(t, a, 0.36), 4); if (t < a) q.hide(); else if (e >= 1) q.set(); else q.roll(out(e, 2.2), { ang: 180, r: 50, x: 460 * far, h: far > 0 ? 2 + 35 * far : 0 }); });
    this.tail.forEach(({ q, at }, i) => drop(q, t, at, 0.26, 90, { rot: i % 2 ? 9 : -9 }));
  }
}
