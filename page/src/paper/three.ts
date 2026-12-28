import { cl, out, p, smooth } from '../fit';
import { about, at, broken, long, lost, said, sentence, setRow, stack, tail, type Said } from './flip';
import { toll } from '../words';
import { Scene } from './scene';
import { gap, moved, rect, wave } from './shape';
import { bump, DAY, drop, mix, Sheet, type Light, type Piece } from './sheet';
import type { Letter, Type } from './type';

const D = Math.PI / 180, INK = '#1D1A17', LEFT = 21, WIDE = 298, THICK = 1.2, EYE = 700, UNDER = 38, HITS = [0.75, 2, 3] as const, OPEN = 2.25;
/** The three sheets: where the left edge lies, how wide, how much askew; how far a corner is rolled up (length, radius, degrees); the air under the words. And what they are made of: the paper, its back and its cut edge, the letters */
const SHEETS = [
  { x: 22, w: 353.3, ang: 1.3, curl: { v: 0, length: 39, r: 10, turn: 166 }, tail: 15, most: 58, fly: 0.24, slap: 0.1, from: [90, 820, 50, 11] },
  { x: 34.4, w: 347.6, ang: -2, curl: null, tail: 19, most: 26, fly: 0.2, slap: 0.06, from: [-80, 600, 50, -15] },
  { x: 18.2, w: 352.4, ang: 1.7, curl: { v: 1, length: 42, r: 11, turn: 164 }, tail: 14, most: 66, fly: 0.2, slap: 0.08, from: [160, 520, 70, 24] },
] as const;
interface Paint { color: string; back: string; rim: string; ink: string }
const RED: Paint = { color: '#EE4526', back: '#FF8A6A', rim: '#FF8F73', ink: '#FFFFFF' }, CREAM: Paint = { color: '#FFFDF3', back: '#EFE4CF', rim: '#FFFFFF', ink: INK }, YELLOW: Paint = { color: '#FFCF46', back: '#FFE8A6', rim: '#FFE9AE', ink: INK }, BLUE: Paint = { color: '#2454D6', back: '#7E9DF0', rim: '#86A4F2', ink: '#FFFFFF' }, SKY: Paint = { color: '#8CC4F5', back: '#D3E8FB', rim: '#CFE6FB', ink: INK };
type Row = { l: Letter[]; size: number; base: number };

/** The rows of the first sheet, each as wide as the sheet lets it be, so that short rows are loud: a loud one, a quiet one, a loud one, and each ends where it may (`toll` in words.ts). */
function poster(s: Said, k: number): { rows: Said['parts'][]; em: number[] } | null {
  const n = s.parts.length; if (k > n) return null; const W = (a: number, b: number) => about(s, s.parts.slice(a, b)), mean = W(0, n) / k, t = toll(s.parts.map(q => q.t), document.documentElement.lang), cost: number[][] = [Array.from({ length: n + 1 }, (_, b) => (b ? 1e9 : 0))], from: number[][] = [[]];
  for (let r = 1; r <= k; r++) { const aim = k === 1 ? mean : mean * (r % 2 ? 0.86 : 1.16), c: number[] = [], f: number[] = []; for (let b = 0; b <= n; b++) { let v = 1e9, best = 0; for (let a = r - 1; a < b; a++) { const q = cost[r - 1]![a]!; if (q >= 1e9) continue; const d = q + Math.log(W(a, b) / aim) ** 2 + 2 * t.row(a, b); if (d < v) { v = d; best = a; } } c.push(v); f.push(best); } cost.push(c); from.push(f); }
  if (cost[k]![n]! >= 1e9) return null; const rows: Said['parts'][] = []; for (let r = k, b = n; r > 0; r--) { const a = from[r]![b]!; rows.unshift(s.parts.slice(a, b)); b = a; } return { rows, em: rows.map(r => about(s, r)) };
}

/** Three notes from a hand that has had enough. The first one is slapped down, the second one lands folded and is flipped open, the third one is slapped on top, hardest of all. Each time the loose corners of the notes before it flutter in the draft. */
export class Three extends Scene {
  static color = '#8CC4F5'; static ink = INK; static paint: [Paint, Paint, Paint] = [RED, CREAM, YELLOW]; static light: Partial<Light> = { ...DAY, az: 130, el: 35, sun: 3.8, sky: '#E2EAFB', strength: 0.72 }; dur = 3.55;
  private lead: Piece[] = []; private notes: Note[] = [];
  protected *cut() {
    const { color, light, ink, paint } = this.constructor as typeof Three, b = this.beat, s = new Sheet(color, light), marks = b.q ? this.story.marks ?? '“”' : '', notes = b.notes!.slice(0, 3), small: Omit<Type, 'size'> = { weight: 1, track: -0.004 }, first = yield* said(b.a!, { weight: 1, track: -0.008 }), flip = first.rtl;
    const texts: Said[] = [], times: Said[] = []; for (const [i, [when, what]] of notes.entries()) { const loud = i === 0 && what === what.toUpperCase() && what !== what.toLowerCase(); times.push(yield* said(when, small)); texts.push(yield* said(what, loud ? { weight: 1, track: 0.045 } : { weight: 0, track: -0.01 }, marks, WIDE / 40)); }
    // the sentence above them, with the first sheet a little lower or higher for one or three rows
    const say = sentence(first, 338, 36), rows = say.rows.length === 1 && first.parts.length > 3 ? broken(first, 2, 9.4) ?? say.rows : say.rows, z = Math.min(say.size, ...rows.map(r => 338 / (long(first, r, 36) / 36))), step = z * 0.945, top = 105 + (rows.length === 1 ? -8 : (rows.length - 2) * step * 0.5) + 26; yield;
    // How many rows, and how large. Every sheet has the time and air around the words; what is left of the page is for the words.
    const TIME = 31.3, CAP = 124, LAST = 670, caps = texts[0]!.type.weight === 1, tz = times.map(q => Math.min(TIME, 268 / about(q, q.parts))), head = times.map((q, i) => 13.6 + Math.max(0.64, q.up) * tz[i]! + Math.max(11, q.down * tz[i]! + 5)), room = LAST - top - head.reduce((a, c) => a + c, 0) - SHEETS.reduce((a, c) => a + c.tail, 0);
    const high0 = (em: number[]) => { const q = texts[0]!; return em.reduce((h, e, i) => { const S = Math.min(CAP, WIDE / e); return h + (caps ? (i ? 4.8 : 0) + 0.665 * S : i ? (q.step - 0.02) * S : q.up * S); }, 0) + (caps ? 0 : 0.12 * (WIDE / em.at(-1)!)); }, /* the fold needs room between the rows of the second one */ wide = (k: number) => Math.max(0, 0.16 - k * 0.03), high = (q: Said, S: number, k: number, more = 0) => (q.up + (k - 1) * (q.step + 0.05 + more) + Math.min(0.1, q.down)) * S;
    // the words of each sheet, seen from its upper left corner; y = where its ink begins
    type Words = { l: Letter[]; end: number; ink: number; folds: number[] }; const words = function* (q: Said, i: number, size: number, rows: Said['parts'][]): Generator<void, Words> {
      const x = q.rtl ? SHEETS[i]!.w - LEFT : LEFT, by = q.rtl ? 'right' : 'left', air = 1.3; let l: Letter[] = [], lines: Row[] = [];
      if (i) { const r = yield* stack(q, rows, size, x, 0, by, air, q.step + (i === 1 ? wide(rows.length) : 0)), base = [...new Set(r.map(v => v.base))].sort((a, c) => a - c); l = r; lines = base.map(y => ({ size, base: y, l: r.filter(v => v.base === y) })); }
      else {
        // each row comes as close to the one before it as its letters let it
        let y = 0; for (const [k, r] of rows.entries()) { let size = Math.min(CAP, WIDE / about(q, r)); for (let n = 0; n < 2; n++) size = Math.min(CAP, (size * WIDE) / long(q, r, size)); let o = setRow(q, r, { size, x, by, air }, k); const up = -Math.min(...o.map(v => v.box[1])), last = lines.at(-1); if (last) { const need = caps ? 4 : Math.max(4.6, last.size * 0.05); y += caps ? 0.6 * size : size * (q.step - 0.12); for (let n = 0; n < 60; n++) { let near = need; for (const u of last.l) { const far = tail(u, last.base, last.size); for (const w of o) if (u.box[2] + 2 > w.box[0] && w.box[2] + 2 > u.box[0] && u.box[3] + need > w.box[1] + y - far) near = Math.min(near, gap(u.shape, moved(w.shape, 0, y - far), need)); } if (near >= need - 0.05) break; y += near < 0 ? 1 : Math.max(0.15, need - near); } } else y = up; o = o.map(v => at(v, 0, y)); lines.push({ l: o, size, base: y }); l.push(...o); yield; }
      }
      const ink = Math.min(...l.filter(v => !caps || i || /\p{L}/u.test(v.sign)).map(v => v.box[1])), end = Math.max(...lines.map(r => Math.max(...r.l.map(v => (v.sign === ',' || v.sign === ';' ? v.box[3] - r.size * 0.1 : v.box[3])))));
      return { l, end: end - ink, ink, folds: lines.slice(1).map((r, k) => (Math.max(...lines[k]!.l.filter(v => v.box[3] < 1e9).map(v => v.box[3])) + Math.min(...r.l.map(v => v.box[1]))) / 2 - ink) };
    };
    let best = { v: -1e9, a: [] as Said['parts'][], b: [] as Said['parts'][], c: [] as Said['parts'][], B: 0, C: 0 }; const [q0, q1, q2] = texts as [Said, Said, Said], fits = (q: Said) => [1, 2, 3, 4, 5].flatMap(k => { const r = broken(q, k); if (!r) return []; const em = r.map(v => about(q, v)), S = Math.min(CAP, WIDE / Math.max(...em)); return [{ r, k, S, odd: em.slice(0, -1).reduce((a, e) => a + Math.max(0, 0.6 - (e * S) / Math.min(WIDE, Math.max(...em) * S)), 0) * 1.5 + 1.6 * lost(q, r) }]; }), F1 = fits(q1), F2 = fits(q2); yield;
    // the first sheet is set and measured before it is chosen
    const posters = new Map<number, { rows: Said['parts'][]; em: number[]; h: number; set: Words | null }>(); for (let k = 1; k <= 7; k++) { const a = poster(q0, k); if (a) posters.set(k, { ...a, h: high0(a.em), set: null }); } yield;
    let one = 0; for (let n = 0; n < 7; n++) { best.v = -1e9; for (const [k, a] of posters) { const h0 = a.h, rest = room - h0, S0 = a.em.map(e => Math.min(CAP, WIDE / e)), loud = S0.reduce((x, v) => x + Math.log(v), 0) / k, least = Math.min(...S0), odd = 1.6 * Math.max(0, Math.log(Math.max(...S0) / least / 1.6)) + (k > 1 ? 0.8 * a.em.filter(e => WIDE / e > CAP).length : 0) + lost(q0, a.rows); if (rest < 40) continue;
      for (const f of F1) for (const g of F2) { let lo = 0, hi = CAP; for (let n = 0; n < 16; n++) { const m = (lo + hi) / 2; if (high(q1, Math.min(m, f.S), f.k, wide(f.k)) + high(q2, Math.min(m, g.S), g.k) > rest) hi = m; else lo = m; } const B = Math.min(lo, f.S), C = Math.min(lo, g.S), used = h0 + high(q1, B, f.k, wide(f.k)) + high(q2, C, g.k), low = Math.min(B, C, least), v = (caps ? 2.4 : 1.6) * loud - odd - 5 * Math.max(0, Math.log(37 / least)) + Math.log(B) + Math.log(C) + 0.6 * Math.log(low) - 5 * (Math.max(0, Math.log(34 / B)) + Math.max(0, Math.log(34 / C))) + 0.35 * Math.log((B / f.S) * (C / g.S)) - 1.2 * ((room - used) / room) ** 2 - f.odd - g.odd; if (v > best.v) { best = { v, a: a.rows, b: f.r, c: g.r, B, C }; one = k; } } if (!n) yield; } yield; const a = posters.get(one); if (!a || a.set) break; a.set = yield* words(q0, 0, 0, a.rows); a.h = a.set.end; yield; }
    // when a sheet cannot be filled from side to side, its rows are filled one after the other, as one writes
    const filled = (q: Said, r: Said['parts'][], S: number) => { const o: Said['parts'][] = [[]]; for (const w of q.parts) { const l = o.at(-1)!; if (l.length && about(q, [...l, w]) * S > WIDE * 1.005) o.push([w]); else l.push(w); } return o.length <= r.length && o.at(-1)!.length > (r.at(-1)!.length > 1 ? 1 : 0) ? o : r; }; best.b = filled(q1, best.b, best.B); best.c = filled(q2, best.c, best.C);
    const first0 = posters.get(one)?.set ?? (yield* words(q0, 0, 0, best.a)), set = function* (B: number, C: number): Generator<void, Words[]> { const b = yield* words(q1, 1, B, best.b); yield; return [first0, b, yield* words(q2, 2, C, best.c)]; }; let made = yield* set(best.B, best.C); yield; for (let n = 0; n < 4; n++) { const over = made.reduce((a, q) => a + q.end, 0) - room; if (over < 6) break; const f = Math.max(0.6, 1 - (over + 1) / Math.max(40, made[1]!.end + made[2]!.end)); best.B *= f; best.C *= f; made = yield* set(best.B, best.C); yield; }
    // room that is left becomes air on the sheets, and the rest goes above and below everything
    const free = Math.max(0, room - made.reduce((a, q) => a + q.end, 0)), more = Math.min(26, free / 3), shift = Math.max(0, free - more * 3) * 0.42; let y = top + shift; const x0 = flip ? 402 - SHEETS[0]!.x - LEFT + 1.5 : SHEETS[0]!.x + LEFT - 1.8;
    const above = yield* stack(first, rows, z, x0, top - 26 - (rows.length - 1) * step + shift, flip ? 'right' : 'left', 0.9, step / z); yield;
    const geo = made.map((q, i) => {
      const c = SHEETS[i]!, pad = head[i]! + more * 0.35, last = q.l.filter(v => v.box[3] - q.ink > q.end - 1.2 * (i === 0 ? 30 : (i === 1 ? best.B : best.C) * 0.6)), right = Math.max(...last.map(v => (flip ? c.w - v.box[0] : v.box[2]))); let tail = c.tail + more * 0.65; if (c.curl?.v === 1) tail = Math.max(tail, ((right - c.w) * 0.7071 + c.curl.length + 3) / 0.7071); const h = pad + q.end + tail, g: Geo = { x: flip ? 402 - c.x - c.w : c.x, y, w: c.w, h: h + (i < 2 ? UNDER : 0), ang: flip ? -c.ang : c.ang, cx: 0, cy: y + h / 2 }; g.cx = g.x + g.w / 2; y += h; return { g, pad, h };
    });
    // every sheet lies on the one before: high where it rests on it, then down to the table
    for (const [i, { g, pad }] of geo.entries()) {
      const c = SHEETS[i]!, q = made[i]!, folds = q.folds.map(f => pad + f), fold = i !== 1 ? 0 : folds.length ? folds.reduce((a, f) => (Math.abs(f - g.h * 0.47) < Math.abs(a - g.h * 0.47) ? f : a)) : pad - 5, reach = Math.min(63, g.h * 0.36), w = (u: number, v: number, k: number, a: number) => a * (wave((u * 2.6 + k * 7.3) * 1.3, (v / g.w) * 3.4, k) + 0.4);
      const rise = [(x: number, v: number) => 2 + w(x / g.w, v, 1, 1) + 4.5 * smooth(((flip ? 1 - x / g.w : x / g.w) - 0.72) / 0.28) * (1 - v / g.h), (x: number, v: number) => { const d = Math.abs(v - fold); return 2.8 + 3.6 * (1 - smooth((v - reach) / 74)) + w(x / g.w, v, 2, 0.4) + 2.1 * Math.exp(-(Math.sqrt(d * d + 0.12) - 0.346) / 4.6) + 3 * Math.exp(-d / 34) * smooth((v < fold ? 1e3 : g.h - UNDER - v + 24) / 40); }, (x: number, v: number) => 3.4 + 4 * (1 - smooth((v - Math.min(57, g.h * 0.4)) / 57)) + w(x / g.w, v, 3, 0.9)][i]!;
      const own = paint[i]!, note = new Note(s, g, { ...c, ...own }, rise, i === 1 ? fold : null, flip); yield; this.notes.push(note); const time = setRow(times[i]!, times[i]!.parts, { size: tz[i]!, x: flip ? g.w - LEFT : LEFT, by: flip ? 'right' : 'left', y: 13.6 + Math.max(0.64, times[i]!.up) * tz[i]! * (times[i]!.up > 0.8 ? 1 : 0.65 / 0.64), air: 0.9 }), ls = [...time, ...q.l.map(l => at(l, 0, pad - q.ink))];
      for (const [k, l] of ls.entries()) { note.put(s, l, own.ink, mix(own.ink, own.color, 0.3), k); if (k % 4 === 3) yield; } yield;
    }
    this.lead = s.letters(above, { color: ink, z: 0.4, thick: 1.1 }); return s;
  }
  protected move(t: number) {
    this.lead.forEach((q, i) => drop(q, t, 0.02 + i * Math.min(0.012, 0.34 / this.lead.length), 0.28, 100, { rot: i % 2 ? 9 : -9 }));
    const draft = (a: number, s: number) => s * bump(t, a, 0.26), over = (q: number, k: number) => { q = cl(q) - 1; return 1 + q * q * ((k + 1) * q + k); }, corner = [over(p(t, HITS[0] + 0.02, 0.34), 1.5) - draft(HITS[1] + 0.01, 0.22) - draft(OPEN, 0.12) - draft(HITS[2] + 0.01, 0.45), 1, over(p(t, HITS[2] + 0.02, 0.36), 1.8)];
    this.notes.forEach((n, i) => {
      const c = SHEETS[i]!, hit = HITS[i]!, start = hit - c.slap - c.fly; if (t < start) { n.hide(); return; } const e = p(t, start, c.fly), q = p(t, hit - c.slap, c.slap) ** 1.4, k = 1 - out(e, 2.4), side = n.flip ? -1 : 1;
      // the loose half of the folded note springs up a little, as folded paper does
      const fold = i === 1 ? (n.shut + (n.shut - 14 - n.shut) * smooth(p(t, hit - c.slap - 0.06, c.slap + 0.02))) * (1 - p(t, OPEN - 0.19, 0.19) ** 1.7) : 0;
      n.at({ corner: t > hit ? corner[i]! : c.curl ? 0 : 1, fold, down: q, most: c.most * D, x: c.from[0] * k * side, y: c.from[1] * k, h: c.from[2] * (1 - smooth(e)), rot: c.from[3] * k * side });
    });
  }
}

/** the second and the third scene of a story: the same notes from other paper */
export class Three2 extends Three { static color = '#F4BE00'; static paint: [Paint, Paint, Paint] = [BLUE, CREAM, RED]; static light: Partial<Light> = { az: 126, el: 34, sun: 4.15, color: '#FFFDF8', sky: '#FFFFFF', strength: 0.64 }; }
export class Three3 extends Three { static color = '#F4502E'; static ink = '#FFFFFF'; static paint: [Paint, Paint, Paint] = [YELLOW, CREAM, SKY]; static light: Partial<Light> = DAY; }

interface Geo { x: number; y: number; w: number; /** with what lies under the next one */ h: number; ang: number; cx: number; cy: number }
interface Pose { /** how far the corner is rolled up */ corner: number; /** degrees the lower part is turned up over the upper one */ fold: number; /** how much of the note, from its upper edge on, touches the table */ down: number; /** how steep the rest of it stands up toward the hand */ most: number; x: number; y: number; h: number; rot: number }
/** A sheet of paper with its words. Its points know their place on the sheet (x, y from its upper left corner, z above the table); from there they are rolled, folded, bent and laid on the page. */
class Note {
  readonly shut: number; /** how high the fold lies */ private crest = 0; private front: Piece; private back: Piece; private ls: { q: Piece; big: boolean }[] = []; private U: number[] = []; private V: number[] = []; private Z: Float64Array; private P: Float64Array; private N: Float64Array; private bc: number[]; private bs = 0; private o = new Float64Array(3); private C = 1; private S = 0; private last = '';
  constructor(s: Sheet, private g: Geo, private c: Paint & Pick<(typeof SHEETS)[number], 'curl'>, private rise: (x: number, y: number) => number, private fold: number | null, readonly flip: boolean) {
    this.C = Math.cos(g.ang * D); this.S = Math.sin(g.ang * D); const u = (v: number[], a: number, b: number, step: number) => { const n = Math.max(1, Math.round((b - a) / step)); for (let i = v.length ? 1 : 0; i <= n; i++) v.push(a + ((b - a) * i) / n); return v; }, E = 66;
    // fine where a corner is rolled up and at the fold, coarse elsewhere
    this.U = c.curl ? (flip ? u(u([], 0, E, 2.2), E, g.w, 11) : u(u([], 0, g.w - E, 11), g.w - E, g.w, 2.2)) : u([], 0, g.w, 11); this.V = c.curl ? (c.curl.v ? u(u([], 0, g.h - E, 9), g.h - E, g.h, 2.2) : u(u([], 0, E, 2.2), E, g.h, 9)) : u([], 0, g.h, 8);
    if (fold !== null) { const d = [0.35, 0.8, 1.4, 2.1, 3, 4.2, 5.6]; this.V = [...this.V.filter(v => Math.abs(v - fold) > 7), fold, ...d.map(k => fold + k), ...d.map(k => fold - k)].filter(v => v >= 0 && v <= g.h).sort((a, b) => a - b); }
    // closed, the loose half may not lie far over what is above the note: a longer one stands up steeper
    const loose = fold === null ? 0 : g.h - fold; this.shut = fold === null || loose < fold + 14 ? 172 : 180 - Math.acos((fold + 12) / loose) / D;
    const J = this.V.length, L = this.U.length; this.crest = fold === null ? 0 : rise(g.w / 2, fold); this.Z = new Float64Array(J * L); this.V.forEach((v, j) => this.U.forEach((x, i) => (this.Z[j * L + i] = rise(x, v)))); this.P = new Float64Array(J * L * 3); this.N = new Float64Array(J * L * 3); this.shape({ corner: 1, fold: 0, down: 1, most: 0, x: 0, y: 0, h: 0, rot: 0 });
    // its front with the four cut edges in one piece; its back in another one, because it has another color: the whole back of the folded note, of the others the corner that comes up
    const { P, N } = this, v: number[] = [], n: number[] = [], rim: number[] = [], t: number[] = [], add = (k: number, side: number) => { for (let d = 0; d < 3; d++) { v.push(P[k * 3 + d]! + (N[k * 3 + d]! * side * THICK) / 2); n.push(N[k * 3 + d]! * side); } }, quad = (a: number, b: number, c2: number, d: number, to: number[]) => to.push(a, b, c2, a, c2, d);
    for (let k = 0; k < J * L; k++) { add(k, 1); rim.push(0); } for (let j = 0; j < J - 1; j++) for (let i = 0; i < L - 1; i++) quad(j * L + i, j * L + i + 1, (j + 1) * L + i + 1, (j + 1) * L + i, t);
    this.edges = [Array.from({ length: L }, (_, i) => i), Array.from({ length: L }, (_, i) => (J - 1) * L + i), Array.from({ length: J }, (_, j) => j * L), Array.from({ length: J }, (_, j) => j * L + L - 1)]; this.inner = [L, -L, 1, -1];
    this.edges.forEach((ids, e) => { const from = v.length / 3; for (const k of ids) for (const side of [1, -1]) { add(k, side); rim.push(1); const m = k + this.inner[e]!; for (let d = 0; d < 3; d++) n[n.length - 3 + d] = P[k * 3 + d]! - P[m * 3 + d]!; const l = Math.hypot(...n.slice(-3)) || 1; for (let d = 1; d <= 3; d++) n[n.length - d]! /= l; } for (let i = 0; i < ids.length - 1; i++) quad(from + i * 2, from + i * 2 + 2, from + i * 2 + 3, from + i * 2 + 1, t); });
    this.front = s.body(v, n, t, { color: c.color, edge: { w: 0, color: c.rim } }, undefined, rim); const bv: number[] = [], bn: number[] = [], bt: number[] = []; this.bc = []; const near = (x: number, y: number) => !c.curl || ((flip ? x < E : x > g.w - E) && (c.curl.v ? y > g.h - E : y < E)), id = new Map<number, number>();
    for (let j = 0; j < J; j++) for (let i = 0; i < L; i++) if (near(this.U[i]!, this.V[j]!)) { const k = j * L + i; id.set(k, this.bc.length); this.bc.push(k); for (let d = 0; d < 3; d++) { bv.push(P[k * 3 + d]! - (N[k * 3 + d]! * THICK) / 2); bn.push(-N[k * 3 + d]!); } }
    for (let j = 0; j < J - 1; j++) for (let i = 0; i < L - 1; i++) { const a = j * L + i, q = [a, a + 1, a + L + 1, a + L].map(k => id.get(k)); if (q.every(k => k !== undefined)) quad(q[0]!, q[1]!, q[2]!, q[3]!, bt); } this.back = s.body(bv, bn, bt, { color: c.back }); this.last = 'rest';
  }
  private edges: number[][] = []; private inner: number[] = [];
  /** a letter that lies on it: l is seen from the upper left corner of the sheet */
  put(s: Sheet, l: Letter, color: string, edge: string, seed: number) {
    const { g, C, S } = this, X = g.x - g.cx, Y = g.y - g.cy, shape = moved(l.shape, g.cx + X * C - Y * S, g.cy + X * S + Y * C, 1, g.ang), big = l.box[3] - l.box[1] > 60, bent = this.fold !== null && l.box[1] < this.fold + 4 && l.box[3] > this.fold - 4;
    this.ls.push({ big, q: s.cut(shape, { color, z: THICK / 2 + 0.08, thick: 0.8, step: bent ? 2.4 : big ? 14 : 24, seed, edge: { w: 0, color: edge }, lift: (x, y) => { const a = x - g.cx, b = y - g.cy; return this.rise(a * C + b * S + g.w / 2, -a * S + b * C - Y); } }) });
  }
  hide() { this.front.hide(); this.back.hide(); this.ls.forEach(l => l.q.hide()); }
  /** where a point of the sheet is now (x, y, z in `o`), and how far the sheet leans there (this.bs, around the line from left to right) */
  private place(x: number, y: number, z: number, w: Pose, f: { fc: number; fs: number; a: number; rc: number; rs: number; r: number; z0: number }) {
    const { g, o } = this; let lean = 0; const rest = z;
    if (w.fold && y > this.fold!) { const k = y - this.fold!, h = z - this.crest; y = this.fold! + k * f.fc - h * f.fs; z = this.crest + k * f.fs + h * f.fc + (11.1 - this.crest) * (1 - f.fc); lean = f.a; }
    if (w.down < 1) { const k = Math.max(0, y - w.down * g.h), th = Math.min(k / 90, w.most), run = k - th * 90, c = Math.cos(th), s = Math.sin(th); y += 90 * s + run * c - z * s - k; z = 90 * (1 - c) + run * s + z * c; lean += th; }
    const X = x + g.x - g.cx, Y = y + g.y - g.cy; let u = X * f.rc - Y * f.rs + g.cx + w.x, v = X * f.rs + Y * f.rc + g.cy + w.y; z += w.h; const up = Math.max(0, z - rest); if (up > 0.01 && (w.down < 1 || w.fold || w.h)) { const k = EYE / Math.max(120, EYE - up); u = 201 + (u - 201) * k; v = 357 + (v - 357) * k; } o[0] = u; o[1] = v; o[2] = z; this.bs = lean;
  }
  private terms(w: Pose) { const r = (this.g.ang + w.rot) * D, a = w.fold * D; return { fc: Math.cos(a), fs: Math.sin(a), a, rc: Math.cos(r), rs: Math.sin(r), r, z0: 0 }; }
  /** the middle layer of the sheet and its direction at every point */
  private shape(w: Pose) {
    const { U, V, Z, P, N, c, g, o } = this, L = U.length, J = V.length, f = this.terms(w), curl = c.curl, m = curl ? Math.max(1e-4, curl.turn * D * w.corner) : 0, dx = this.flip ? -0.70711 : 0.70711, dy = curl?.v ? 0.70711 : -0.70711;
    for (let j = 0; j < J; j++) for (let i = 0; i < L; i++) {
      const k = j * L + i; let x = U[i]!, y = V[j]!, z = Z[k]!; if (curl) { const s = (x - (this.flip ? 0 : g.w)) * dx + (y - curl.v * g.h) * dy + curl.length; if (s > 0) { const q = Math.min(s / curl.r, m), e = Math.max(0, s - curl.r * m), a = curl.r * Math.sin(q) + e * Math.cos(q) - s; x += a * dx; y += a * dy; z += curl.r * (1 - Math.cos(q)) + e * Math.sin(q); } }
      this.place(x, y, z, w, f); P[k * 3] = o[0]!; P[k * 3 + 1] = o[1]!; P[k * 3 + 2] = o[2]!;
    }
    for (let j = 0; j < J; j++) for (let i = 0; i < L; i++) { const k = (j * L + i) * 3, a = (j * L + Math.min(L - 1, i + 1)) * 3, b = (j * L + Math.max(0, i - 1)) * 3, d = (Math.min(J - 1, j + 1) * L + i) * 3, e = (Math.max(0, j - 1) * L + i) * 3, ax = P[a]! - P[b]!, ay = P[a + 1]! - P[b + 1]!, az = P[a + 2]! - P[b + 2]!, bx = P[d]! - P[e]!, by = P[d + 1]! - P[e + 1]!, bz = P[d + 2]! - P[e + 2]!, nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1; N[k] = nx / l; N[k + 1] = ny / l; N[k + 2] = nz / l; }
  }
  at(w: Pose) {
    const still = w.down >= 1 && !w.fold && !w.x && !w.y && !w.rot && w.h <= 0; if (still && Math.abs(w.corner - 1) < 1e-6) { this.front.set(); this.back.set(); this.ls.forEach(l => l.q.set()); this.last = 'rest'; return; }
    this.shape(w); const { P, N, edges, inner, bc } = this, all = this.U.length * this.V.length, list: [number, number, number][] = []; if (!this.map) { edges.forEach((ids, e) => { for (const k of ids) for (const side of [1, -1]) list.push([k, side, inner[e]!]); }); this.map = list; } const map = this.map;
    this.front.set({}, (q, i) => { if (i < all) { const k = i * 3; for (let d = 0; d < 3; d++) { q[d] = P[k + d]! + (N[k + d]! * THICK) / 2; q[d + 3] = N[k + d]!; } } else { const [k, side, m] = map[i - all]!, a = k * 3, b = (k + m) * 3, x = P[a]! - P[b]!, y = P[a + 1]! - P[b + 1]!, z = P[a + 2]! - P[b + 2]!, l = Math.hypot(x, y, z) || 1; for (let d = 0; d < 3; d++) q[d] = P[a + d]! + (N[a + d]! * side * THICK) / 2; q[3] = x / l; q[4] = y / l; q[5] = z / l; } });
    this.back.set({}, (q, i) => { const k = bc[i]! * 3; for (let d = 0; d < 3; d++) { q[d] = P[k + d]! - (N[k + d]! * THICK) / 2; q[d + 3] = -N[k + d]!; } });
    if (still) { this.ls.forEach(l => l.q.set()); return; } const f = this.terms(w), { g, C, S, o } = this;
    for (const { q } of this.ls) q.set({}, c => { const a = c[0]! - g.cx, b = c[1]! - g.cy; this.place(a * C + b * S + g.cx - g.x, -a * S + b * C + g.cy - g.y, c[2]!, w, f); const nu = c[3]! * C + c[4]! * S, nv = -c[3]! * S + c[4]! * C, nz = c[5]!, cl_ = Math.cos(this.bs), sl = Math.sin(this.bs), n1 = nv * cl_ - nz * sl; c[0] = o[0]!; c[1] = o[1]!; c[2] = o[2]!; c[3] = nu * f.rc - n1 * f.rs; c[4] = nu * f.rs + n1 * f.rc; c[5] = nv * sl + nz * cl_; });
  }
  private map: [number, number, number][] | null = null;
}
