import { cl, out, p } from '../fit';
import { Scene } from './scene';
import { Sheet, type Paper, type Piece } from './sheet';
import { moved, rect } from './shape';
import { STAR } from './star';
import { block, broken, fit, row, seenAs, type Letter, type Type } from './type';

/** the middle of the star: everything turns around it */
const X = 201, Y = 547;
/** the six sheets, from the highest to the lowest */
const SHEETS: [string, number][] = [['#E2613A', 36.5], ['#1D2F86', 28.5], ['#2454D6', 20.5], ['#5E97EE', 12.5], ['#8CC4F5', 6], ['#FFBE30', 0]];
const swing = (q: Piece, t: number, at: number, dur: number, h: number, low = 0) => { if (t < at) { q.hide(); return; } const k = 1 - out(p(t, at, dur), 3); q.set({ y: low * k, h: h * k, rot: 62 * k }); };

const BIG: Omit<Type, 'size'> = { track: -0.03, air: 1.25, by: 'middle', x: X };
/** the name in one row, as wide as the page lets it be; a long one of several words in two, or its letters would be as small as those of the sentence */
export const named = (t: string) => { const own = seenAs(t), whole = fit(own, 365, 104, BIG); return whole < 46 ? broken(t, 365, 2, { ...BIG, size: 46 }) : { rows: [own], size: whole }; };
/** The name over its sentence: as large as its room lets it be. No letter, no dot and no accent comes nearer to the bar of the pages than `top`, 40 points on the cover and 35 on the last page; the lowest row stands on `line`, or higher where its letters hang down to the sentence. room = what is left above it */
export function* over(text: Letter[], { rows, size }: { rows: string[]; size: number }, line: number, top: number): Generator<void, { name: Letter[]; size: number; room: number }> {
  for (let k = 0; ; k++) {
    let name: Letter[] = [], under = text, y = line, up = 0;
    for (const t of [...rows].reverse()) { const set = () => row(t, { ...BIG, size, y }); let r = set(); const more = Math.max(0, ...r.flatMap(l => under.filter(m => m.box[0] < l.box[2] + 2 && m.box[2] > l.box[0] - 2).map(m => l.box[3] + 6 - m.box[1]))); if (more) { y -= more; up += more; r = set(); } name = [...r, ...name]; under = r; y -= size * 0.9; }
    const high = Math.min(...name.map(l => l.box[1])); if (high > top - 0.2 || k > 15) return { name, size, room: Math.max(0, high - top) }; size *= Math.min(0.97, (line - top) / (line - high - up)); yield;
  }
}

/** The cover: six sheets fall onto the table right past our eyes, a tick apart and all in one turn, so that the star closes like a shutter; the same turn carries the name in from the right, letter after letter, then the line under it. */
export class Open extends Scene {
  static color = '#FDFBEE'; static light = { el: 35, color: '#FFF0D8', strength: 0.6 }; dur = 2.6;
  private sheets: Piece[] = []; private name: Piece[] = []; private words: Piece[] = [];
  protected *cut() {
    const s = new Sheet(Open.color, Open.light, { fiber: 0.24, grain: 0.14, var: 0.04 });
    for (const [i, [color, z]] of SHEETS.entries()) { this.sheets.unshift(s.cut([rect(-150, -260, 702, 1400), moved([STAR[i]!], X, Y)[0]!], { color, z: z + 7.5, step: 16, warp: 2.2, thick: 1.6, edge: { w: 0.8, drop: 0.7 }, grain: 0.12, fiber: i ? 0.17 : 0.1, seed: 8 }).around(X, Y)); yield; }
    const b = this.beat, say: Omit<Type, 'size'> = { weight: 1, track: -0.012, air: 0.95, by: 'middle', x: X }, q = named(b.b!), two = q.rows.length > 1, words = broken(b.c!, 350, 2, { ...say, size: two ? 34 : 41 }), text = block(words.rows, { ...say, size: words.size, y: two ? 171 : 163.2 }, 1.06); yield;
    // a name that leaves room above it and its sentence stand a little higher
    const { name, size, room } = yield* over(text, q, two ? 129 : 114.2, 54.7), lift = two ? 0 : Math.min(room, 114.2 - cl(62 + size * 0.68, 98, 110));
    const paper: Paper = { color: '#FFFFFF', z: 50.2, thick: 1.6, warp: 3, edge: { w: cl(size / 110, 0.4, 0.7), drop: 0.7 }, grain: 0.12, var: 0.04, fiber: 0.2 };
    for (const [i, l] of name.entries()) { this.name.push(s.cut(moved(l.shape, 0, -lift), { ...paper, seed: i }).around(X, Y)); yield; }
    for (const l of text) { this.words.push(s.cut(moved(l.shape, 0, -lift), { color: '#FFFFFF', z: 46.6, thick: 1.6, edge: { w: 0.4, drop: 0.4 } }).around(X, Y)); yield; }
    return s;
  }
  protected move(t: number) {
    // the lowest sheet, with the smallest hole, first. So close to our eyes a sheet is so large that we look through its hole.
    this.sheets.forEach((q, i) => { const at = i * 0.11; if (t <= at) { q.hide(); return; } const k = 1 - out(p(t, at, 0.72), 3); q.set({ h: 90 * k, rot: 66 * k, scl: 1 / (1 - 0.92 * k) }); });
    const n = this.name.length, m = this.words.length, step = Math.min(0.035, 0.35 / n), next = Math.min(0.013, 0.36 / m); this.name.forEach((q, i) => swing(q, t, 0.84 + i * step, 0.55, 50)); this.words.forEach((q, i) => swing(q, t, 1.5 + i * next, 0.45, 35, 58));
  }
}
