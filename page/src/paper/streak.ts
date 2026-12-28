import { cl, io, out, p, smooth } from '../fit';
import { Scene } from './scene';
import { bump, DAY, drop, near, Sheet, type Piece } from './sheet';
import { block, broken, digits, fit, row, seenAs, type Type } from './type';

const D = Math.PI / 180, COLORS = ['#FFC93C', '#FFFFFF', '#2C5BE0', '#8CCBFF', '#1F8A5B'], WHITE = '#FFFFFF';
/** the way of a chain in the open part of the page: long rows, and a turn at the end of each. A ring of the size k = 1 is 21 points around its middle, 28.7 from the next, and the rows are 59 apart. */
function way(n: number) {
  const NEXT = 28.7, ROW = 59, TALL = 272, MID = 528; let best = { k: 0, rows: 1 };
  for (let r = 1; r < 30; r++) { const k = Math.min(1.75, (365 * r) / (NEXT * (n - 1) + 95 * r - ROW * 1.571 * (r - 1)), TALL / ((r - 1) * ROW + 36)); if (k > best.k + 1e-6) best = { k, rows: r }; }
  const { k, rows } = best, turn = (ROW * k) / 2, all = NEXT * k * (n - 1), w = (all - (rows - 1) * Math.PI * turn) / rows, L = 201 - w / 2, top = MID - ((rows - 1) * ROW * k) / 2;
  const at = (s: number): [number, number] => { let i = 0; const one = w + Math.PI * turn; i = Math.min(rows - 1, Math.max(0, Math.floor(s / one))); s -= i * one; const dir = i % 2 ? -1 : 1, x0 = dir > 0 ? L : L + w, y = top + i * ROW * k; if (s <= w || i === rows - 1) return [x0 + dir * s, y]; const a = (s - w) / turn; return [x0 + dir * (w + turn * Math.sin(a)), y + turn * (1 - Math.cos(a))]; };
  return { k, spots: Array.from({ length: n }, (_, i) => { const s = NEXT * k * i, [x, y] = at(s), [ax, ay] = at(Math.max(0, s - 3)), [bx, by] = at(Math.min(all, s + 3)); return { x, y, a: Math.atan2(by - ay, bx - ax) }; }) };
}
/** One ring of a paper chain, as the strip it was: its columns run from the seam (inside the ring before) along the table, up over the front and back to the seam. */
class Ring {
  readonly piece: Piece; private mid: number[][] = []; private off: number[][] = []; private f: number[] = []; private l: number[] = []; private low = 2; private c: [number, number, number]; private eu: number[]; private ev: number[]; private eq: number[]; private lay: number;
  /** corners x, y, z and directions */ private v: Float64Array; private n: Float64Array;
  constructor(sheet: Sheet, { x, y, a }: { x: number; y: number; a: number }, i: number, k: number, private cols: number, rnd: () => number) {
    const flat = i % 2 === 0, R = 21 * k * (1 + (rnd() - 0.5) * 0.1), thick = Math.max(0.8, 1.4 * k), tilt = ((flat ? 14 : 78) + (rnd() - 0.5) * 10) * D, C = Math.cos(tilt), S = Math.sin(tilt), side = [Math.sin(a), -Math.cos(a), 0];
    this.wide = 17 * k; this.eu = [Math.cos(a), Math.sin(a), 0]; this.ev = [side[0]! * C, side[1]! * C, S]; this.eq = [-side[0]! * S, -side[1]! * S, C]; this.lay = (flat ? 68 : 8) * D;
    for (let j = 0; j <= cols; j++) { const t = Math.PI * (1 + (2 * j) / cols), at = (r: number) => [r * 1.28 * Math.cos(t), r * 0.86 * Math.sin(t)], o = at(R), q = at(R - thick); this.mid.push([(o[0]! + q[0]!) / 2, (o[1]! + q[1]!) / 2]); this.off.push([(o[0]! - q[0]!) / 2, (o[1]! - q[1]!) / 2]); }
    let last = 0; for (let j = 0; j < cols; j++) { const dx = this.mid[j + 1]![0]! - this.mid[j]![0]!, dy = this.mid[j + 1]![1]! - this.mid[j]![1]!; let g = Math.atan2(dy, dx); while (j && g - last > Math.PI) g -= 2 * Math.PI; while (j && last - g > Math.PI) g += 2 * Math.PI; this.f.push(last = g); this.l.push(Math.hypot(dx, dy)); }
    const m = 8 * (cols + 1); this.v = new Float64Array(m * 3); this.n = new Float64Array(m * 3); this.c = [x, y, 0]; this.low = -1e9; this.shape(1, 0, 0); let lo = 1e9; for (let q = 2; q < m * 3; q += 3) lo = Math.min(lo, this.v[q]!); this.c[2] = 2 - lo; this.low = 2; this.shape(1, 0, 0);
    // corners: outside and inside of the strip, then its two cut edges; everywhere the lower and the upper one of each column
    const t: number[] = [], at = (part: number, j: number, h: number) => part * 2 * (cols + 1) + j * 2 + h; for (let j = 0; j < cols; j++) for (let part = 0; part < 4; part++) t.push(at(part, j, 0), at(part, j + 1, 0), at(part, j + 1, 1), at(part, j, 0), at(part, j + 1, 1), at(part, j, 1));
    this.piece = sheet.body(Array.from(this.v), Array.from(this.n), t, { color: COLORS[i % COLORS.length]!, dark: 0.65 });
  }
  private wide: number;
  /** bent = how far it is closed (0 a straight strip that stands in the ring before, 1 a ring), stand = how far it is turned up from where it lies, h = height */
  private shape(bent: number, stand: number, h: number) {
    const { cols, mid, off, f, l, v, n, eu, c } = this, end = f[cols - 1]!, turn = f.map(a => end - (end - a) * bent), C = Math.cos(stand), S = Math.sin(stand), ev = this.ev.map((a, i) => a * C + this.eq[i]! * S), eq = this.eq.map((a, i) => a * C - this.ev[i]! * S), w = this.wide / 2; let x = mid[cols]![0]!, y = mid[cols]![1]!, lo = 1e9;
    for (let j = cols; j >= 0; j--) {
      if (j < cols) { x -= Math.cos(turn[j]!) * l[j]!; y -= Math.sin(turn[j]!) * l[j]!; } const g = ((j < cols ? turn[j]! - f[j]! : turn[j - 1]! - f[j - 1]!) + (j ? turn[j - 1]! - f[j - 1]! : turn[0]! - f[0]!)) / 2, cg = Math.cos(g), sg = Math.sin(g), ox = off[j]![0]! * cg - off[j]![1]! * sg, oy = off[j]![0]! * sg + off[j]![1]! * cg, L = Math.hypot(ox, oy) || 1;
      for (let part = 0; part < 4; part++) for (let e = 0; e < 2; e++) {
        const i = (part * 2 * (cols + 1) + j * 2 + e) * 3, out = part < 2 ? (part ? -1 : 1) : e ? -1 : 1, up = part < 2 ? (e ? 1 : -1) : part === 3 ? 1 : -1, a = x + ox * out, b = y + oy * out;
        for (let d = 0; d < 3; d++) { v[i + d] = c[d]! + a * eu[d]! + b * ev[d]! + up * w * eq[d]!; n[i + d] = part < 2 ? (out * (ox * eu[d]! + oy * ev[d]!)) / L : up * eq[d]!; } if (v[i + 2]! < lo) lo = v[i + 2]!;
      }
    }
    // what stands up toward our eyes looks larger
    const up = Math.max(0, this.low - lo) + h; for (let i = 0; i < v.length; i += 3) { const z = (v[i + 2]! += up), k = 650 / (650 - cl(z - 45, 0, 300)); v[i] = c[0] + (v[i]! - c[0]) * k; v[i + 1] = c[1] + (v[i + 1]! - c[1]) * k; }
  }
  private put(bent: number, stand: number, h: number) { this.shape(bent, stand, h); const { v, n } = this; this.piece.set({}, (q, i) => { i *= 3; q[0] = v[i]!; q[1] = v[i + 1]!; q[2] = v[i + 2]!; q[3] = n[i]!; q[4] = n[i + 1]!; q[5] = n[i + 2]!; }); }
  /** q: 0 = not here yet, 1 = closed. jump = the table shakes: degrees, and a height */
  at(q: number, jump = 0, high = 0) { if (q <= 0) this.piece.hide(); else if (q < 1) this.put(io(q, 1.7), this.lay * (1 - smooth((q - 0.45) / 0.55)), 160 * (1 - out(q / 0.35, 2))); else if (jump || high) this.put(1, jump * D, high); else this.piece.set(); }
  get y() { return this.c[1]; }
}

/** Days in a row: the sentence lies there with a hole in it. Strip after strip comes down into the last ring, curls over and closes: a chain that runs faster and faster along its way. When the last ring is closed, the number shoots in through the hole and hits the table. */
export class Streak extends Scene {
  static color = '#F4502E'; static light = DAY; dur = 3.8;
  private words: Piece[] = []; private number: Piece[] = []; private rings: Ring[] = []; private shut: number[] = []; private long: number[] = []; private hits: number[] = [];
  protected *cut() {
    const s = new Sheet(Streak.color), b = this.beat, n = Math.max(2, Math.min(366, b.n ?? 2)), say: Omit<Type, 'size'> = { weight: 1, by: 'middle', x: 201, air: 0.8 }, big = digits(b.n ?? n, this.story.lang), rowsOf = (t: string) => { const one = seenAs(t), size = fit(one, 366, 39.6, say); return size < 28 ? broken(t, 366, 2, { ...say, size: 34 }) : { rows: [one], size }; }, over = rowsOf(b.a!), under = rowsOf(b.c!), size = Math.min(over.size, under.size), num: Type = { size: fit(big, 366, 256, { track: -0.03, air: 3 }), track: -0.03, air: 3, x: 201, y: 292, by: 'middle' };
    num.y = 292 - (256 - num.size) * 0.3;
    this.number = s.letters(row(big, num), { color: WHITE, z: 5, warp: 5 }); this.words = s.letters([...block(over.rows, { ...say, size, y: 112 - (over.rows.length - 1) * size * 1.08 }, 1.08), ...block(under.rows, { ...say, size, y: 338 }, 1.08)], { color: WHITE, z: 1.2 }); yield;
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, { k, spots } = way(n), cols = k > 0.8 ? 44 : k > 0.55 ? 32 : 24; for (let i = 0; i < n; i++) { this.rings.push(new Ring(s, spots[i]!, i, k, cols, rnd)); if (i % 8 === 7) yield; }
    // when each ring is closed: the first ones on the beat, one can follow the hands; then faster and faster
    let at = 0.85; const gaps = Array.from({ length: n - 1 }, (_, i) => Math.min(0.06, 1.35 / (n - 1)) + 0.24 * Math.exp(-i / 2.8)); this.shut = [at, ...gaps.map(g => (at += g))]; this.long = [0.24, ...gaps].map(g => cl(1.9 * g, 0.15, 0.42));
    this.hits = this.number.map((_, i) => at + 0.26 + i * 0.11); this.dur = this.hits.at(-1)! + 0.44; return s;
  }
  protected move(t: number) {
    this.words.forEach((q, i) => drop(q, t, 0.02 + i * 0.011, 0.28, 100, { rot: i % 2 ? 10 : -10 }));
    this.rings.forEach((r, i) => { let jump = 0, high = 0; this.hits.forEach((x, j) => { const b = bump(t, x + 0.012 + 0.0002 * (r.y - 410), 0.15), e = j % 2 ? -0.8 : 1; if (b > 0) { jump = (7 + ((i * 37) % 6)) * b * (i % 2 ? e : Math.abs(e)); high = 7 * b * Math.abs(e); } }); r.at(p(t, this.shut[i]! - this.long[i]!, this.long[i]!), jump, high); });
    // from beside the page, low over the table; at the end they come down as fast as a thing that is slammed on it
    const m = this.number.length, FLY = 0.25; this.number.forEach((q, i) => { const f = p(t, this.hits[i]! - FLY, FLY); if (f <= 0) { q.hide(); return; } const side = m === 1 ? -1 : i < (m - 1) / 2 ? -1 : i > (m - 1) / 2 ? 1 : 0, h = (side ? 50 : 260) * (1 - f ** (side ? 7.5 : 1.6)); q.set({ x: (side < 0 ? -240 : 205) * Math.abs(side) * (1 - f ** 1.15), h, rot: (side < 0 ? -8 : 6) * Math.abs(side) * (1 - f), scl: near(h) }); });
  }
}
