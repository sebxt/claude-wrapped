import { cl, out, p, smooth } from '../fit';
import { Scene } from './scene';
import { bounds, inside, moved, oval, wave, type Ring, type Shape } from './shape';
import { drop, Sheet, slide, type Piece } from './sheet';
import { block, broken, digits, fit, row, seenAs, type Type } from './type';

const L = 20, R = 382, CX = 201, WHITE = '#FFFFFF', M = 20, W = 402 + 2 * M, H = 812 + 2 * M;
/** a star with four points, 1 from its middle to a point */
const STAR: Shape = [Array.from({ length: 16 }, (_, i) => { const k = i >> 1, r = k % 2 ? 0.36 : 1, a = (k * Math.PI) / 4; return r * (i % 2 ? Math.sin(a) : Math.cos(a)); })];
/** how far a place is from a shape (0 = on it) */
function away(s: Shape, x: number, y: number) {
  let d = 1e9, on = false; for (const r of s) { if (inside(r, x, y)) on = !on; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j]!, ay = r[j + 1]!, dx = r[i]! - ax, dy = r[i + 1]! - ay, t = cl(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)); d = Math.min(d, Math.hypot(ax + t * dx - x, ay + t * dy - y)); } } return on ? 0 : d;
}
interface Moon { x: number; y: number; r: number }
interface Number { /** what stands left of the moon, and right of it */ left: Shape[]; right: Shape[]; moon: Moon | null; /** the digits and the moon; the tail of a comma may hang a little below it */ box: [number, number, number, number] }
/** The number at a size, standing on y = 0. Its last 0 is the moon: a little higher than the digits, and it lies over the edge of the one beside it. */
function number(text: string, size: number): Number {
  const o: Type = { size, track: -0.045, air: size * 0.012 }, at = text.lastIndexOf('0'), all = row(text, o).map(l => l.shape); const digit = (t: string) => /\d/.test(t), hang = (low: number) => Math.max(low, bounds(all.flat())[3] - 13); if (at < 0) { const q = bounds(row(text, o).filter(l => digit(l.sign)).flatMap(l => l.shape)); return { left: all, right: [], moon: null, box: [q[0], q[1], q[2], hang(q[3])] }; }
  const first = row(text.slice(0, at), o), last = row(text.slice(at + 1), o), b = bounds(first.filter(l => digit(l.sign)).flatMap(l => l.shape)), r = (b[3] - b[1]) / 2 + 2.5, y = (b[1] + b[3]) / 2, lap = Math.min(5, r * 0.065), free = (/\s$/.test(text.slice(0, at)) ? 0.16 : 0) * size, more = (/^\s/.test(text.slice(at + 1)) ? 0.16 : 0) * size;
  // room = how much the moon could still come closer before it touches a comma, or lies further over a digit than it should
  const room = (ls: typeof first, x: number, over: number, off = 0) => Math.min(...ls.map(l => away(l.shape, x - off, y) - (digit(l.sign) ? r - over : r + size * 0.035))); let x = bounds(first.flatMap(l => l.shape))[2] + r + 20 + free; for (let k = 0; k < 40; k++) { const d = room(first, x - free, lap); if (d < 0.02) break; x -= d; }
  let to = x + r + 20 + more; if (last.length) for (let k = 0; k < 40; k++) { const d = room(last, x, lap * 0.4, to - more); if (d < 0.02) break; to -= d; }
  const left = first.map(l => l.shape), right = last.map(l => moved(l.shape, to, 0)), a = bounds([...left, ...right].flat()); return { left, right, moon: { x, y, r }, box: [a[0], y - r, Math.max(a[2], x + r), hang(y + r)] };
}
/** An oval in the ball of the moon, its place and its size in parts of the radius */
const dent = (m: Moon, x: number, y: number, w: number, h: number, a = 0): Ring => moved([oval(0, 0, w * m.r, h * m.r, 96)], m.x + x * m.r, m.y + y * m.r, 1, a)[0]!;
/** a round crater on a ball: the nearer to the rim, the narrower it looks */
const crater = (m: Moon, ang: number, d: number, q: number) => { const a = (ang * Math.PI) / 180; return dent(m, d * Math.cos(a), d * Math.sin(a), q * Math.sqrt(1 - d * d), q, ang); };

interface Star { x: number; y: number; r: number }
/** Messages after midnight: exactly as many stars of paper as the number says, and the 0 of the number is the moon. A number without a 0 has the moon over it in the sky, as large as its digits. */
export class Night extends Scene {
  static color = '#1D2F86'; static light = { el: 34, color: '#FFF0D8', sky: '#C9D8FF', strength: 0.55 }; dur = 3.2;
  private lead: Piece[] = []; private tail: Piece[] = []; private left: Piece[] = []; private right: Piece[] = []; private moon: Piece[] = []; private ball!: Moon; private rises = false; private stars: { q: Piece; /** when it jumps up */ at: number; /** how high */ up: number; /** 0 = not there, 1 = at rest, 2 = moves */ is: number }[] = [];
  protected *cut() {
    const b = this.beat, n = b.n ?? 0, s = new Sheet(Night.color, Night.light), say: Omit<Type, 'size'> = { weight: 1, by: 'middle', x: CX }, own = digits(n, this.story.lang), text = /\d/.test(own) ? own : digits(n, `${this.story.lang}-u-nu-latn`);
    // the number: as wide as the page, but no higher than half of it
    let size = 200, num = number(text, size); for (let k = 0; k < 7; k++) { size = Math.min(330, (size * (R - L)) / (num.box[2] - num.box[0])); num = number(text, size); } yield;
    const set = (t: string | undefined, rows: number) => { if (!t?.trim()) return { rows: [] as string[], size: 39.2 }; const whole = seenAs(t), one = fit(whole, R - L, 39.2, say); return one > 33 ? { rows: [whole], size: one } : broken(t, R - L, rows, { ...say, size: 38 }); }, over = set(b.a, 2), under = set(b.c, 3), small = Math.min(over.size, under.size); over.size = under.size = small; yield;
    const tall = num.box[3] - num.box[1], up = over.rows.length ? 30 + small * (0.75 + 1.17 * (over.rows.length - 1)) : 0, down = under.rows.length ? 30 + small * (0.77 + 1.17 * (under.rows.length - 1)) : 0;
    // a moon in the sky: as large as the digits, over the right half of the sentence; the sentence makes room for it
    const r0 = num.moon ? 0 : cl(tall / 2 + 2.5, 58, 78), GAP = 26, mid = num.moon ? 357 : 357 + (2 * r0 + GAP) / 2 - 6 + (up - down) / 2, dy = mid - (num.box[1] + num.box[3]) / 2, dx = (L + R) / 2 - (num.box[0] + num.box[2]) / 2, top = num.box[1] + dy, foot = num.box[3] + dy;
    const ball: Moon = (this.ball = num.moon ? { x: num.moon.x + dx, y: num.moon.y + dy, r: num.moon.r } : { x: 284, y: top - up - GAP - r0, r: r0 }), put = (g: Shape[]) => g.map(q => moved(q, dx, dy)), left = put(num.left), right = put(num.right);
    const lead = over.rows.length ? block(over.rows, { ...say, size: over.size, y: top - 30 - 1.17 * over.size * (over.rows.length - 1) }) : [], tail = under.rows.length ? block(under.rows, { ...say, size: under.size, y: foot + 30 + under.size * 0.767 }) : [];
    this.rises = !num.moon; this.lead = s.letters(lead, { color: WHITE, z: 1.2 }); this.tail = s.letters(tail, { color: WHITE, z: 1.2 }); yield; const white = { color: WHITE, z: 5, warp: 5 }; this.left = left.map((q, i) => s.cut(q, { ...white, seed: i })); this.right = right.map((q, i) => s.cut(q, { ...white, seed: left.length + i })); yield;
    // the moon: a sheet with holes, and a darker one under it. It lies on the digits that it touches.
    const face = [oval(ball.x, ball.y, ball.r, ball.r, 180)], dents = [crater(ball, -40, 0.7, 0.17), crater(ball, 44, 0.76, 0.1), crater(ball, 143, 0.72, 0.2), crater(ball, 180, 0.62, 0.08), ...(num.moon ? [] : [crater(ball, 70, 0.3, 0.13), crater(ball, -115, 0.46, 0.24), crater(ball, -15, 0.2, 0.07)])], hole = num.moon ? [dent(ball, 0, 0, 0.27, 0.66)] : [], floor = num.moon ? [dent(ball, 0, 0, 0.27 + 0.5 / ball.r, 0.66 + 0.5 / ball.r)] : [];
    let low = num.moon ? 9.5 : 5; [...left, ...right].forEach((q, i) => { for (const g of q) for (let k = 0; k < g.length; k += 2) if (Math.hypot(g[k]! - ball.x, g[k + 1]! - ball.y) < ball.r + 3) low = Math.max(low, 5 + (wave(g[k]! * 0.009 + i * 3.1, g[k + 1]! * 0.009, i) + 0.35) * 5 + 1.8); });
    this.moon = [s.cut([oval(ball.x, ball.y, ball.r - 1.5, ball.r - 1.5, 180), ...floor], { color: '#EBD79A', z: low, thick: 1.4 }), s.cut([...face, ...hole, ...dents], { color: '#FCF2BB', z: low + 1.4, thick: 0.8 })].map(q => q.around(ball.x, ball.y)); yield;
    const words = [...lead, ...tail].map(l => l.shape), free = far([...words, ...left, ...right].flat(), ball); yield; const stars = yield* sky(n, free, Math.min(top - up, foot) - 6, foot + down + 4, num.moon ? null : ball), T0 = 1.24; let c = 0;
    let r = 9; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, a0 = top - up - 7, a1 = foot + down + 4, way = 402 + ball.r + 5 - ball.x;
    // what lies where the moon rolls comes up when the moon has passed
    const past = (t: Star) => { const by = t.x - t.r - 9 - ball.x - ball.r; return Math.abs(t.y - ball.y - 12) > ball.r + 24 + t.r || by < -9 - 2 * ball.r ? 0 : T0 + 0.8 * (1 - Math.sqrt(cl((by + 9) / (way + 9)))); };
    for (const t of stars) { this.stars.push({ q: s.cut(moved(STAR, t.x, t.y, t.r, rnd() * 90), { color: '#FFE9A8', z: 0.6, thick: 1.2 }), at: Math.max(past(t), T0 - 0.02 + (480 - t.x) * 0.00213 + 0.0008 * Math.abs(t.y - ball.y)) + rnd() * 0.15, up: t.y > a0 && t.y < a1 ? 0.18 : 1, is: 1 }); if (++c % 60 === 0) yield; }
    this.dur = Math.max(T0 + 1.1, ...this.stars.map(q => q.at + 0.42)) + 0.02; return s;
  }
  protected move(t: number) {
    this.lead.forEach((q, i) => drop(q, t, 0.02 + i * 0.012, 0.28, 100, { rot: i % 2 ? 10 : -10 })); this.tail.forEach((q, i) => drop(q, t, 0.6 + i * 0.012, 0.28, 100, { rot: i % 2 ? 10 : -10 }));
    // the digits, the one beside the moon first; what stands right of it comes from the right
    const m = this.left.length, k = this.right.length; this.left.forEach((q, i) => slide(q, t, 0.3 + (m - 1 - i) * 0.09, 0.5, { x: -320, h: 50, rot: (m - i) % 2 ? 10 : -14 })); this.right.forEach((q, i) => slide(q, t, 0.39 + i * 0.09, 0.5, { x: 320, h: 50, rot: i % 2 ? 14 : -10 }));
    // the moon rolls in on the line on which the digits stand, a little past its place and back; the one in the sky rises to its place
    const { x, r } = this.ball, T0 = 1.24, D = 0.8, q = p(t, T0, D), way = 402 + r + 5 - x, off = q < 1 ? -9 + (way + 9) * (1 - q) ** 2 : -9 * (1 - smooth(p(t, T0 + D, 0.3))), h = k ? 14 * (1 - smooth((q - 0.35) / 0.45)) : 0; for (const o of this.moon) if (t < T0) o.hide(); else o.set({ x: off, y: this.rises ? (off > 0 ? 42 * (off / way) ** 0.8 : off * 0.3) : 0, h, rot: (off / r) * 57.2958 });
    // a wave runs beside it and on to the left edge: every star turns up from its edge, jumps toward us and lies down
    for (const o of this.stars) { if (t < o.at) { if (o.is) { o.q.hide(); o.is = 0; } continue; } const e = p(t, o.at, 0.42); if (e >= 1) { if (o.is !== 1) { o.q.set(); o.is = 1; } continue; } const b = o.up * Math.sin(Math.PI * e ** 0.6), w = 90 * (1 - out(e * 1.9)); o.q.set({ h: 40 * b + 9 * Math.sin((w * Math.PI) / 180), ty: -w, rot: -70 * (1 - out(e)), scl: 1 + b }); o.is = 2; }
  }
}
/** how far every place of the page is from the words and the moon: a grid of one point */
function far(words: Shape, m: Moon): (x: number, y: number) => number {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true })!; g.translate(M, M); g.beginPath(); for (const r of words) { for (let i = 0; i < r.length; i += 2) if (i) g.lineTo(r[i]!, r[i + 1]!); else g.moveTo(r[0]!, r[1]!); g.closePath(); } g.fill('evenodd'); g.beginPath(); g.arc(m.x, m.y, m.r + 2, 0, 7); g.fill();
  const d = g.getImageData(0, 0, W, H).data, f = new Float32Array(W * H).fill(1e9); for (let i = 0; i < f.length; i++) if (d[i * 4 + 3]! > 60) f[i] = 0;
  // two walks over the grid: from the upper left to the lower right and back, always the nearest neighbor and one step more
  const s = Math.SQRT2; for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; f[i] = Math.min(f[i]!, f[i - 1]! + 1, f[i - W]! + 1, f[i - W - 1]! + s, f[i - W + 1]! + s); } for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; f[i] = Math.min(f[i]!, f[i + 1]! + 1, f[i + W]! + 1, f[i + W + 1]! + s, f[i + W - 1]! + s); }
  return (x, y) => f[cl(Math.round(y + M), 0, H - 1) * W + cl(Math.round(x + M), 0, W - 1)]!;
}
/** Exactly n stars. They fill the whole phone, but never lie behind its bars; around the sentence (from a to b) there are few and small ones. Few stars are large, many are small. */
function* sky(n: number, free: (x: number, y: number) => number, a: number, b: number, ball: Moon | null): Generator<void, Star[]> {
  // the room outside of the sentence, compared with the one of the design: where there is less of it, the stars are smaller
  let open = 0; for (let y = 25; y < 735; y += 5) if (y < a || y > b) for (let x = 2.5; x < 402; x += 5) if (free(x, y) > 8) open += 25; const less = n > 300 ? cl(open / 175000, 0.3, 1) ** 0.5 : 1;
  let r = 4; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, of = (q: number[]) => q[Math.floor(rnd() * q.length)]!, k = cl((475 / Math.max(1, n)) ** (n > 475 ? 0.37 : 0.5), 0, 3.4) * less, G = 24, cells = new Map<number, Star[]>(), S: Star[] = [], INN = Math.round(26.2 * (n / 475) ** (n > 475 ? 1.15 : 0.8)), all = [3, 3.4, 4, 4.2, 5.2, 6.8, 7.6], many = cl((n - 520) / 600), last = 811 - 60 * cl((300 - n) / 200) - 66 * cl(many * 6);
  const bar = (x: number, y: number, q: number, x0: number, y0: number, w: number) => Math.hypot(x - cl(x, x0, x0 + w), y - y0) < q, bars = (x: number, y: number, q: number) => bar(x, y, q + 7.5, 14, 13.5, 374) || [[21, 48], [77, 248], [333, 48]].some(([l, w]) => bar(x, y, q + 28, l! + 24, 760, w! - 48)) || bar(x, y, q + 8.5, 134, 798.5, 134);
  const near = (x: number, y: number, q: number) => { let d = 1e9; if (n <= 300) { for (const s of S) d = Math.min(d, Math.hypot(s.x - x, s.y - y) - s.r - q); return d; } const i = Math.floor(x / G), j = Math.floor(y / G), f = Math.ceil((q + 24) / G); for (let v = -f; v <= f; v++) for (let u = -f; u <= f; u++) for (const s of cells.get((j + v) * 99 + i + u) ?? []) d = Math.min(d, Math.hypot(s.x - x, s.y - y) - s.r - q); return d; };
  // the fewer they are, the more places are looked at for each one, and the one with the most room is taken: a few stars must not leave half of the sky empty
  const most = Math.round(cl(240 / n, 1, 14)); let best: Star | null = null, room = 0, found = 0;
  for (let tries = 0, tight = 1, since = 0; S.length < n; tries++, since++) {
    if (since > (n > 1500 ? 700 : 4000)) { tight *= 0.88; since = 0; } if (tries % 2000 === 1999) yield; const inner = S.length < INN && tight > 0.4, y = inner ? a + (b - a) * rnd() : 2 + (last - 2) * rnd(), q = inner ? 1 : Math.min(smooth((y + 18 - 34 * many) / 70), smooth((830 - 66 * many - y) / 100)); if (!inner && y > a && y < b && (!ball || y > ball.y + ball.r)) continue;
    if (!inner && rnd() > q * Math.min(1, 0.25 + Math.min(Math.abs(y - a), Math.abs(y - b)) / 45)) continue; const R0 = (inner ? of([3, 3, 3.4, 4]) : n <= 60 ? all[6 - ((S.length * 3 + (S.length >> 2)) % 7)]! : of(all.slice(0, 3 + Math.round(4 * q)))) * k * (tight < 1 ? tight ** 0.5 : 1), x = R0 + 3 + rnd() * (396 - 2 * R0);
    if (y - R0 < 2 || y + R0 > 809 || free(x, y) < R0 + 1 + 11 * Math.min(1, k) * tight || bars(x, y, R0)) continue; const d = near(x, y, R0); if (d < (inner ? 19 : 2.6 - 1.2 * many + 7 * many * (1 - q)) * k * tight) continue;
    if (!best || d > room) { best = { x, y, r: R0 }; room = d; } if (++found < most) continue; const s = best, c = Math.floor(s.y / G) * 99 + Math.floor(s.x / G); S.push(s); const l = cells.get(c); if (l) l.push(s); else cells.set(c, [s]); since = found = 0; best = null;
  }
  return S;
}
