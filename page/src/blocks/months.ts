import { cl } from '../fit';
import type { Zone } from '../lines';
import type { Curve } from './scenes';
export { PARTS, Towers } from './towers';
export { initials } from './glyphs';

/** The towers of the year, one for each month, in points of the phone. The ground they stand on, their columns, and the room between them are those of the approved scene; the heights are the person's own twelve numbers. */
export const FOOT = 698, BLOCK = 10.23, FIRST = 21.98, PITCH = 3 * BLOCK;
/** The highest tower, in layers of four blocks; what it is at least when others stand under the type; and what it is when the type runs over the whole width */
const HIGH = 46, FULL = 39, UNDER = 29;
export interface Tower { x: number; w: number; /** its blocks, four in a layer; the last layer may have fewer */ n: number; /** layers of blocks, not rounded */ h: number; gold: boolean; /** when it begins to grow, and for how long */ at: number; dur: number }
export interface Year {
  towers: Tower[]; zone: Partial<Zone>; count: Curve;
  /** the month with the person on it; the month where Claude is, and its side seen from the person: -1 left, 1 right */ rec: number; mate: number; side: -1 | 1;
  /** when the gold tower begins, and when it stands */ go: number; top: number; /** the tower that carries Claude begins; it is the ground when `ride` is null */ ride: number | null; /** when the person turns from the months at one side to those at the other */ turn: number | null; /** the months at which he looks first: -1 left, 1 right */ look: -1 | 1;
  /** at the end everything stands */ end: number;
}

const middle = (i: number) => FIRST + PITCH * i + BLOCK;
/** how the last tower grows: slowly at first, faster and faster, in five even steps, so that the number runs with it to the block */
const STEPS = [0, 1, 2, 3, 4, 5].map(k => [k / 5, (k / 5) ** 1.7] as const);
const rise = (q: number) => { const k = Math.min(4, Math.floor(cl(q) * 5)), a = STEPS[k]!, b = STEPS[k + 1]!; return a[1] + ((b[1] - a[1]) * (cl(q) - a[0])) / (b[0] - a[0]); };

export function year(m: number[]): Year {
  const max = Math.max(...m, 1), rec = Math.max(0, m.lastIndexOf(max)), sum = m.reduce((a, b) => a + b, 0) || 1, has = (i: number) => (m[i] ?? 0) > 0;
  // Claude is on the tower before the record. When that month is empty, on the one after it; when both are empty, on the ground.
  const mate = rec === 0 ? 1 : has(rec - 1) || rec === 11 || !has(rec + 1) ? rec - 1 : rec + 1, side = mate < rec ? -1 : 1;
  // The record carries the person up beside the type: at the right from October on, at the left until March. In between the type runs over all towers, and they are lower.
  const right = rec >= 9, left = rec <= 2, me = middle(rec), arm = rec === 0 || rec === 11 ? 30 : 36, air = 8.4;
  const zone: Partial<Zone> = right ? { left: 22.6, width: Math.min(272, me - arm - air - 22.6) } : left ? { left: Math.max(107.4, me + arm + air), width: 379.4 - Math.max(107.4, me + arm + air) } : { left: 22.6, width: 357 };
  let high = right || left ? HIGH : UNDER;
  // no other tower may reach into the type, and Claude on top of one neither
  if (right || left) m.forEach((n, i) => { const x = middle(i), half = i === mate ? 20 : 12; if (i !== rec && n > 0 && x + half > zone.left! && x - half < zone.left! + zone.width!) high = Math.min(high, Math.max(i === mate ? FULL - 3 : FULL, Math.floor(((i === mate ? FULL - 3 : FULL) * max) / Math.max(n, 1)))); });
  const all = 4 * high - 1, blocks = m.map((n, i) => (n === max ? all : n > 0 ? Math.min(all - 1, Math.max(1, Math.round((n / max) * all))) : 0));
  if (has(mate)) { const b = blocks[mate]!, r = b % 4; blocks[mate] = b < 4 ? 4 : r === 2 ? b - 1 : r === 3 ? b + 1 : b; }      // Claude needs a place to stand: a whole layer, or one block at the back
  const towers: Tower[] = m.map((n, i) => ({ x: FIRST + PITCH * i, w: 2 * BLOCK, n: blocks[i]!, h: blocks[i]! / 4, gold: n === max, at: 0, dur: 0 }));

  // January to December, one after the other in a steady run, quickly over the empty ones; the tower with Claude takes a little longer. A short pause, and the record comes last.
  const count: Curve = [[0.75, 0]]; let t = 0.75, done = 0, ride: number | null = null, turn: number | null = null; const after = m.filter((n, i) => i > rec && n > 0).length;
  m.forEach((n, i) => {
    if (i === rec) return; const w = towers[i]!; w.at = t; w.dur = i === mate && n ? 0.25 : 0.133; if (i === mate && n) ride = t; if (i > rec && n && turn === null && after > 2 && rec > 2) turn = t;
    if (n) { count.push([t, done / sum]); done += n; count.push([t + w.dur, done / sum]); } t += n ? (i === mate ? 0.3 : 1 / 6) : 1 / 12;
  });
  const top = Math.ceil((t + 0.17 + 0.6) * 4 - 1e-6) / 4, go = top - 0.6, r = towers[rec]!; r.at = go; r.dur = 0.6; for (const [q, v] of STEPS) count.push([go + 0.6 * q, (done + m[rec]! * v) / sum]);
  return { towers, count, zone, rec, mate, side, go, top, ride, turn, look: rec > 2 ? -1 : 1, end: top + 0.8 };
}
/** how much of a tower stands at the moment t, 0 to 1 */
export const grown = (t: Tower, at: number, last = t.gold) => { const q = cl((at - t.at) / t.dur); return last ? rise(q) : q; };

