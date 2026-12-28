import { cl, LINK, out, p, smooth, TOP } from '../fit';
import { played, type Beat, type Kind } from '../format';
import { Scene } from './scene';
import { area, bounds, cut, inside, moved, oval, path, rect, type Ring, type Shape } from './shape';
import { named, over } from './open';
import { lighter, mix, near, Sheet, slide, type Paper, type Piece } from './sheet';
import { wrong } from './spell';
import { STAR } from './star';
import { block, digits, fit, fromRight, parts, row, seenAs, wide, type Type } from './type';
import { BACKS, curved, IVORY as SHEETS, PILES, rows, SIGN } from './words';

const CLAY = '#E2613A', BUTTER = '#FFC83D', COBALT = '#2454D6', SKY = '#8CC4F5', FOREST = '#17784A', RED = '#F4502E', INK = '#1D1A17', IVORY = '#F7F0E3', MIDNIGHT = '#1D2F86', PAD = '#FFE766', WHITE = '#FFFFFF', CREAM = '#FFF6E6', D = Math.PI / 180;
/** the quilt: four fields across, five down, and one row of plain ones below. X, Y = the middle of the star */
const S = 100.5, HH = 99.3, Y0 = 218, X = 2 * S, Y = Y0 + 2 * HH;

// ---- which field has which moment
/** The quilt for 0 to 13 moments: the same letter is one field, * the star, . a plain field, - the plain field on which the button of the page stands. The fewer moments, the larger their fields. */
const QUILTS = [['..../.**./.**./..../.--.'], ['..../.**./.**./.aa./.--.', '.aa./.**./.**./..../.--.'], ['.aa./.**./.**./.bb./.--.', 'aa../.**./.**./..bb/.--.'], ['aabb/.**./.**./.cc./.--.', '.aa./b**./b**./.cc./.--.'], ['aabb/.**./.**./ccdd/.--.', 'aabb/c**d/c**d/..../.--.', '.aa./b**./b**c/.ddc/.--.'], ['aabb/c**./c**./ddee/.--.', 'aabb/.**c/.**c/ddee/.--.', 'aabb/c**d/c**d/.ee./.--.'],
  ['aabb/c**d/c**d/eeff/.--.', 'aabb/.**c/d**c/deef/.--f', 'aabb/c**./c**d/eefd/.--.'], ['aabb/c**d/c**d/eeff/g--.', 'aabb/c**d/e**d/effg/.--g', 'aabb/c**d/c**d/eeff/.--g'], ['aabb/c**d/c**d/eeff/g--h', 'aabb/c**d/c**d/effg/e--h', 'aabb/c**d/e**f/gghh/.--.'], ['aabb/c**d/e**f/gghh/i--.', 'aabb/c**d/c**e/ffgg/h--i', 'aabb/c**d/e**d/fggh/f--i'],
  ['aabb/c**d/e**f/gghh/i--j', 'aabb/c**d/c**e/fggh/i--j', 'aabc/d**e/f**g/hhii/j--.'], ['aabc/d**e/f**g/hhii/j--k', 'aabb/c**d/e**f/ghhi/j--k', 'aabb/c**d/e**f/gghi/j--k'], ['aabc/d**e/f**g/hiij/k--l', 'aabb/c**d/e**f/ghij/k--l', 'aabc/d**e/f**g/hhij/k--l'], ['aabc/d**e/f**g/hijk/l--m', 'abcd/e**f/g**h/ijjk/l--m', 'abbc/d**e/f**g/hijk/l--m']];
/** the order in which they lie there, and the paper of each field */
const FIELD: Partial<Record<Kind, string>> = { hello: IVORY, flip: COBALT, moods: FOREST, spell: BUTTER, word: SKY, thanks: IVORY, night: MIDNIGHT, words: COBALT, undo: FOREST, right: PAD, streak: RED, three: SKY, praise: MIDNIGHT }, ORDER = Object.keys(FIELD) as Kind[];
/** the heights of the fields: two that touch never lie at the same one */
const LEVEL = [9.65, 10.4, 11.15, 11.9];
interface Field { id: string; c: number; r: number; w: number; h: number; kind: Kind | null; color: string; /** its middle, the height of its paper, and how much larger than one square its picture can be */ x: number; y: number; z: number; k: number }
function fields(plan: string): Field[] { const rows = [...plan.split('/'), 'wxyz'], o: Field[] = [], seen = new Map<string, Field>(); rows.forEach((t, r) => [...t].forEach((id, c) => { let f = id === '.' ? undefined : seen.get(id); if (!f) { f = { id, c, r, w: 1, h: 1, kind: null, color: '', x: 0, y: 0, z: 0, k: 1 }; o.push(f); seen.set(id, f); } f.w = Math.max(f.w, c - f.c + 1); f.h = Math.max(f.h, r - f.r + 1); })); for (const f of o) { f.x = (f.c + f.w / 2) * S; f.y = Y0 + (f.r + f.h / 2) * HH; f.k = Math.min(f.w, f.h); } return o; }
const touch = (a: Field, b: Field) => { const x = Math.min(a.c + a.w, b.c + b.w) - Math.max(a.c, b.c), y = Math.min(a.r + a.h, b.r + b.h) - Math.max(a.r, b.r); return (x === 0 && y > 0) || (y === 0 && x > 0); };
/** 1 = the same color, less = too close to each other */
const clash = (a: string, b: string) => { if (a === b) return 1; const q = [a, b]; return (q.includes(CLAY) && q.includes(RED)) || (q.includes(BUTTER) && q.includes(PAD)) ? 0.5 : q.includes(COBALT) && q.includes(MIDNIGHT) ? 0.25 : 0; };
/** how badly two fields go together where they touch. The torn sheet is yellow above and blue below: beside it both count. */
const meet = (a: Field, A: string, b: Field, B: string, torn: Field | null) => { const beside = a.c + a.w === b.c || b.c + b.w === a.c; return torn && beside ? Math.max(clash(A, B), clash(torn === a ? BUTTER : A, torn === b ? BUTTER : B)) : clash(A, B); };
/** Every moment gets the field that suits it: `cost(kind, w, h)` = how badly it fills a field of so many squares; two fields that touch never have the same color. */
function* quilt(kinds: Kind[], cost: (k: Kind, w: number, h: number) => number): Generator<void, Field[]> {
  const all = ORDER.filter(k => kinds.includes(k)), n = all.length; let best: Field[] = [], least = Infinity;
  for (const [v, plan] of QUILTS[n]!.entries()) {
    const F = fields(plan), own = F.filter(f => /[a-m]/.test(f.id)), pairs: [number, number][] = [], star = F.find(f => f.id === '*')!; own.forEach((a, i) => own.forEach((b, j) => { if (i < j && touch(a, b)) pairs.push([i, j]); }));
    const worth = (o: Kind[]) => { let c = v * 0.12; o.forEach((k, i) => { c += cost(k, own[i]!.w, own[i]!.h) + 0.015 * Math.abs(all.indexOf(k) - i); if (touch(own[i]!, star)) c += 1.8 * clash(FIELD[k]!, CLAY); }); for (const [i, j] of pairs) c += 6 * meet(own[i]!, FIELD[o[i]!]!, own[j]!, FIELD[o[j]!]!, o[i] === 'flip' ? own[i]! : o[j] === 'flip' ? own[j]! : null); return c; };
    for (let turn = 0; turn < Math.min(n, 5) || !turn; turn++) {
      const o = all.map((_, i) => all[(i + turn * 3) % n]!); let c = worth(o); for (let again = true; again; ) { again = false; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { [o[i], o[j]] = [o[j]!, o[i]!]; const e = worth(o); if (e < c - 1e-9) { c = e; again = true; } else [o[i], o[j]] = [o[j]!, o[i]!]; } }
      if (c < least) { least = c; own.forEach((f, i) => { f.kind = o[i]!; f.color = FIELD[o[i]!]!; }); star.color = CLAY; best = F.map(f => ({ ...f })); } yield;
    }
  }
  // the plain ones: the colors of the approved row, or the next ones that do not meet themselves
  const near1 = best.map(a => best.map((b, i) => (touch(a, b) ? i : -1)).filter(i => i >= 0)), PLAIN = [BUTTER, SKY, CLAY, IVORY, FOREST, COBALT, RED, MIDNIGHT], LIGHT = [IVORY, SKY, BUTTER, CLAY], bare = best.map((f, i) => (f.color ? -1 : i)).filter(i => i >= 0);
  const paint = (q: number): boolean => { if (q === bare.length) return true; const i = bare[q]!, f = best[i]!, own = f.id === '-' ? LIGHT : PLAIN, from = f.id === '-' ? 0 : f.r === 5 ? f.c : (f.r * 3 + f.c * 5) % 8; for (let j = 0; j < own.length; j++) { const c = own[(from + j) % own.length]!; if (near1[i]!.some(o => best[o]!.color && meet(f, c, best[o]!, best[o]!.color, best[o]!.kind === 'flip' ? best[o]! : null) > 0.3)) continue; f.color = c; if (paint(q + 1)) return true; f.color = ''; } return false; }; if (!paint(0)) for (const i of bare) best[i]!.color ||= PLAIN[i % 8]!;
  const at = new Array<number>(best.length).fill(-1), lay = (i: number): boolean => { if (i === best.length) return true; for (const l of best[i]!.id === '*' ? [2] : [i % 2, 1 - (i % 2), 2, 3]) { if (near1[i]!.some(o => at[o] === l)) continue; at[i] = l; if (lay(i + 1)) return true; at[i] = -1; } return false; };
  const star = best.findIndex(f => f.id === '*'); at[star] = 2; lay(0); best.forEach((f, i) => (f.z = LEVEL[at[i]!]! + 1.4)); return best;
}

// ---- which words
const HI = /^(h+e+y+|h+i+|hiya|hell+o+|hallo+|yo+|sup|howdy|hej|hei|hola|ol[aá]|oi|salut|bonjour|bonsoir|coucou|ciao|salve|servus|moin|ahoj|cześć|merhaba|selam|привет|здравствуй(те)?|γει[αά]|שלום|مرحبا|مرحباً|السلام|नमस्ते|你好|您好|嗨|こんにちは|안녕|안녕하세요)$/iu;
const BEST = /((the|der|die|das|le|la|el|lo|il|o) )?\p{L}*(best|perfect|perfekt|parfait|perfecto|perfeito|perfetto|beautiful|gorgeous|amazing|incredible|brilliant|genius|awesome|fantastic|wonderful|excellent|stunning|flawless|legend|großartig|wunderbar|genial|génial|magnifique|incroyable|merveilleux|increíble|hermoso|maravillos|maravilhos|incrível|bellissimo|fantastico|ottimo|идеальн|прекрасн|отличн|гениальн|лучш|супер|τέλει|υπέροχ|رائع|ممتاز|مذهل)\p{L}*|太棒了?|完美|太好了|厉害|天才|最高|完璧|素晴らしい|すごい|최고|완벽|대박/iu;
const HAN = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af]/, count = (t: string) => [...t].length;
/** One to three whole words out of a text that make sense alone: the greeting with which it begins, or its praise; the whole text when it is short; else its longest word. A key that was held down counts four times; only an address is cut. */
function pick(text: string, what: 'hello' | 'mood' | 'praise'): string {
  const t = text.normalize('NFC').replace(/['‘]/g, '’').replace(/[\p{Extended_Pictographic}\ufe0f\u200d]/gu, '').replace(/\s+/g, ' ').trim().replace(/[\s.,;:…。，、]+$/u, '').replace(/(\p{L})\1{4,}/gu, '$1$1$1$1'), all = parts(t).map(w => w.trim().replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '')).filter(w => /[\p{L}\p{N}]/u.test(w)), first = all[0] ?? '';
  if (what === 'hello' && HI.test(first)) return first; if (what === 'praise') { const m = t.match(BEST)?.[0].trim(); if (m && count(m) <= 16) return m; } if (count(t) <= (what === 'hello' ? 12 : 9)) return t;
  const long = all.filter(w => count(w) <= 14 && !(what === 'mood' && HI.test(w))).reduce((a, w) => (count(w) > count(a) ? w : a), ''); if (count(long) >= (HAN.test(long) ? 2 : 5) || (count(t) > 24 && long)) return long; const least = all.reduce((a, w) => (count(w) < count(a) ? w : a), first); return count(t) <= 24 ? t : /[^\p{L}\p{M}’-]/u.test(least) ? [...least].slice(0, 14).join('') : least;
}
interface Line { t: string; size: number; /** where it stands: from the middle of the field */ y: number }
interface Ink { w: number; top: number; low: number }
const ink = (o: Omit<Type, 'size'>) => { const seen = new Map<string, Ink>(); return (t: string): Ink => { let v = seen.get(t); if (!v) { const b = bounds(row(seenAs(t), { ...o, size: 100, air: 0 }).flatMap(l => l.shape)); seen.set(t, v = b[0] > b[2] ? { w: 0.01, top: 0, low: 0 } : { w: (b[2] - b[0]) / 100, top: b[1] / 100, low: b[3] / 100 }); } return v; }; };
/** A few words as large as a field lets them be: in rows that are each as wide as it, none more than `more` times as large as another. A word is never cut: a long one gets smaller letters, and alone in its row they are cut a little higher, as on its own screen. */
function fill(text: string, W: number, H: number, of: (t: string) => Ink, { more = 1.1, lead = 0.13, tall = 1, most = 1e3 }: { more?: number; lead?: number; tall?: number; most?: number }): { lines: Line[]; size: number; full: number; tall: number } {
  const w = parts(text), some = (a: number, b?: number) => w.slice(a, b).join('').trim(); let best = { lines: [] as Line[], size: 0, full: 0, tall }, worth = -1;
  const test = (r: string[], k: number) => { const b = r.map(of), least = Math.min(...b.map(q => W / q.w)), s = b.map(q => Math.min(W / q.w, least * more, most)), up = r.length > 1 ? tall : cl(28 / s[0]!, tall, 1.5), gaps = s.slice(1).map((v, i) => lead * Math.min(v, s[i]!)), high = b.reduce((a, q, i) => a + (q.low - q.top) * s[i]! * up, 0) + gaps.reduce((a, v) => a + v, 0), f = Math.min(1, H / high), size = Math.min(...s) * f, v = size * k; if (v <= worth) return; worth = v; let y = (-high * f) / 2; best = { size, tall: up, full: (Math.max(...b.map((q, i) => q.w * s[i]!)) * f * high * f) / (W * H), lines: r.map((t, i) => { const q = b[i]!, z = s[i]! * f, at = y - q.top * z * up; y += (q.low - q.top) * z * up + (gaps[i] ?? 0) * f; return { t, size: z, y: at }; }) }; };
  for (let n = 1; n <= Math.min(4, w.length); n++) { const go = (from: number, r: string[]) => { if (r.length === n - 1) { test([...r, some(from)], n > 1 ? 0.97 : 1); return; } for (let e = from + 1; e <= w.length - (n - 1 - r.length); e++) go(e, [...r, some(from, e)]); }; if (w.length < 9 || n < 3) go(0, []); } return best;
}

// ---- paper
/** numbers that look thrown and are always the same */
const dice = (seed: number) => { let s = seed * 7919 + 13; const r = () => (s = (s * 48271) % 2147483647) / 2147483647; r(); r(); return r; };
/** a line that wanders between -1 and 1 and turns every `wave` points; with n it is closed after n points */
const wander = (seed: number, wave: number, n = 0) => { const r = dice(seed), m = n ? Math.max(3, Math.round(n / wave)) : 512, v = Array.from({ length: m }, () => r() * 2 - 1); return (x: number) => { const u = n ? (x / n) * m : x / wave + 200, i = Math.floor(u), q = smooth(u - i); return v[i % m]! * (1 - q) + v[(i + 1) % m]! * q; }; };
/** the paper comes up from one point toward another: by h there, slowly at first */
const ramp = (x0: number, y0: number, x1: number, y1: number, h: number, n = 2) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1; return (x: number, y: number) => h * Math.max(0, ((x - x0) * dx + (y - y0) * dy) / l) ** n; };
const craft = (color: string, o: Partial<Paper> = {}): Paper => ({ color, grain: 0.12, fiber: 0.2, ...o });
/** a line that crosses itself, without its loops. It begins at a point that lies in no loop. */
function untied(r: number[], ahead: number): number[] {
  const n = r.length / 2, o: number[] = []; let ax = r[0]!, ay = r[1]!; for (let i = 1; i <= n; ) {
    const k = i % n, bx = r[k * 2]! - ax, by = r[k * 2 + 1]! - ay; let to = -1, best = 2, x = 0, y = 0; o.push(ax, ay);
    for (let j = i + 1; j < Math.min(n - (i === 1 ? 1 : 0), i + ahead); j++) { const e = (j + 1) % n, cx = r[j * 2]! - ax, cy = r[j * 2 + 1]! - ay, dx = r[e * 2]! - r[j * 2]!, dy = r[e * 2 + 1]! - r[j * 2 + 1]!, q = bx * dy - by * dx; if (Math.abs(q) < 1e-12) continue; const u = (cx * dy - cy * dx) / q, v = (cx * by - cy * bx) / q; if (u >= 0 && u < best && u <= 1 && v >= 0 && v <= 1) { best = u; to = j; x = ax + bx * u; y = ay + by * u; } }
    if (to < 0) { ax = r[k * 2]!; ay = r[k * 2 + 1]!; i++; } else { ax = x; ay = y; i = to + 1; }
  } return o;
}
/** an outline made larger all around by b, with round corners; it begins at its point furthest from 0, 0 */
function larger(r: Ring, b: number): number[] {
  const n = r.length / 2, o: number[] = [], w = area(r) > 0 ? 1 : -1; let far = 0; for (let i = 0; i < n; i++) if (Math.hypot(r[i * 2]!, r[i * 2 + 1]!) > Math.hypot(r[far * 2]!, r[far * 2 + 1]!)) far = i;
  const at = (i: number): [number, number] => { i = ((i % n) + n) % n; return [r[i * 2]!, r[i * 2 + 1]!]; }, ang = (i: number) => { const [x, y] = at(i), [u, v] = at(i + 1); return Math.atan2(-(u - x) * w, (v - y) * w); };
  for (let q = 0; q < n; q++) { const i = far + q, [x, y] = at(i), a = ang(i - 1); let d = ang(i) - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const m = d * w > 0 ? Math.ceil(Math.abs(d) / 0.16) : 1; for (let k = 0; k <= m; k++) o.push(x + b * Math.cos(a + (d * k) / m), y + b * Math.sin(a + (d * k) / m)); } return untied(o, o.length / 4);
}
/** A letter torn out of red paper: the red skin, and the white core that shows where the paper tore. k = how coarse, in points */
function torn(shape: Shape, seed: number, k: number): { red: Shape; white: Shape } {
  const side = dice(seed)() * 6.28, red: Shape = [], white: Shape = []; let s = seed * 31;
  for (const g of cut(shape).parts) g.forEach((r, hole) => {
    const n = r.length / 2, P: number[] = [], at = [0]; for (let i = 0; i < n; i++) at.push(at[i]! + Math.hypot(r[((i + 1) % n) * 2]! - r[i * 2]!, r[((i + 1) % n) * 2 + 1]! - r[i * 2 + 1]!)); const L = at[n]!, m = Math.max(12, Math.round(L / (1.25 * k))); for (let j = 0, i = 0; j < m; j++) { const u = (j * L) / m; while (at[i + 1]! < u) i++; const q = (u - at[i]!) / (at[i + 1]! - at[i]! || 1), e = (i + 1) % n; P.push(r[i * 2]! + (r[e * 2]! - r[i * 2]!) * q, r[i * 2 + 1]! + (r[e * 2 + 1]! - r[i * 2 + 1]!) * q); }
    const A: number[] = [], B: number[] = [], N = (wave: number) => wander(s++, wave * k, L), slow = N(36), mid = N(13), fine = N(5), tiny = N(2.6), ro = N(40), w1 = N(21), w2 = N(7), w3 = N(2.6), most = hole ? 0.2 * Math.sqrt(Math.abs(area(r))) : 9;
    for (let j = 0; j < m; j++) { const a = ((j + 2) % m) * 2, b = ((j - 2 + m) % m) * 2, dx = P[a]! - P[b]!, dy = P[a + 1]! - P[b + 1]!, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, u = (j * L) / m, rough = cl(0.85 + 0.7 * ro(u), 0.45, 1.45), wob = k * (1.5 * slow(u) + rough * (1.1 * mid(u) + 0.7 * fine(u) + 0.4 * tiny(u)) - 0.4), c = Math.max(0, nx * Math.cos(side) + ny * Math.sin(side)) ** 0.8, w = Math.min(most, k * (cl(3 + 2.2 * c + 1.2 * w1(u) + 0.8 * w2(u), 1.8, 5.8) + rough * 0.6 * w3(u))); A.push(P[j * 2]! + nx * wob, P[j * 2 + 1]! + ny * wob); B.push(P[j * 2]! + nx * (wob + w), P[j * 2 + 1]! + ny * (wob + w)); }
    const begin = (q: number[]) => { let f = 0; for (let i = 0; i < q.length; i += 2) if (q[i]! < q[f]!) f = i; return untied([...q.slice(f), ...q.slice(0, f)], 24); }; red.push(begin(A)); const b = begin(B); if (!hole || area(b) < -2 * k * k) white.push(b);
  }); return { red, white };
}
/** how high the folds of a paper stand that was crushed in a fist and pulled flat again */
const crushed = (k: number) => (x: number, y: number) => { let h = 0; for (const [cell, slope, a] of [[21.7 * k, 0.15, 0.5], [10.5 * k, 0.11, 1.3]] as const) { const u = (x * Math.cos(a) - y * Math.sin(a)) / cell, v = (x * Math.sin(a) + y * Math.cos(a)) / cell, i = Math.floor(u), j = Math.floor(v); let d = 9; for (let e = i - 1; e < i + 2; e++) for (let f = j - 1; f < j + 2; f++) { let q = Math.imul(e, 374761393) ^ Math.imul(f, 668265263); q = Math.imul(q ^ (q >>> 13), 1274126177); q ^= q >>> 16; d = Math.min(d, Math.abs(e + (q & 1023) / 1023 - u) + Math.abs(f + ((q >>> 10) & 1023) / 1023 - v)); } h += d * slope * cell; } return h; };
type Point = [number, number, number];
/** a bent sheet from a grid of its points: its two sides, each of its own paper, and its cut edges */
function bent(s: Sheet, A: Point[][], thick: number, front: Paper, back: Paper, edge: string): Piece[] {
  const J = A.length, I = A[0]!.length, sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: Point): Point => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const along = (j: number, i: number) => sub(A[j]![Math.min(I - 1, i + 1)]!, A[j]![Math.max(0, i - 1)]!), across = (j: number, i: number) => sub(A[Math.min(J - 1, j + 1)]![i]!, A[Math.max(0, j - 1)]![i]!), sign = cross(along(J >> 1, 2), across(J >> 1, 2))[2] < 0 ? -1 : 1, N = A.map((r, j) => r.map((_, i) => unit(cross(along(j, i), across(j, i)).map(v => v * sign) as Point)));
  const t: number[] = []; for (let j = 0; j < J - 1; j++) for (let i = 0; i < I - 1; i++) { const a = j * I + i; t.push(a, a + 1, a + I + 1, a, a + I + 1, a + I); } const side = (q: 1 | -1) => ({ v: A.flatMap((r, j) => r.flatMap((c, i) => c.map((x, d) => x + (N[j]![i]![d]! * q * thick) / 2))), n: N.flatMap(r => r.flatMap(c => c.map(x => x * q))) });
  const f = side(1), b = side(-1), rim = new Array<number>(J * I).fill(0), T = t.slice(); const wall = (j: number, i: number, e: number, h: number, o: Point) => { for (const [a, c] of [[j, i], [e, h]] as const) for (const q of [1, -1]) { f.v.push(...A[a]![c]!.map((x, d) => x + (N[a]![c]![d]! * q * thick) / 2)); f.n.push(...o); rim.push(1); } const m = rim.length - 4; T.push(m, m + 1, m + 3, m, m + 3, m + 2); };
  for (let i = 0; i < I - 1; i++) { wall(0, i, 0, i + 1, unit(sub(A[0]![i]!, A[1]![i]!))); wall(J - 1, i, J - 1, i + 1, unit(sub(A[J - 1]![i]!, A[J - 2]![i]!))); } for (let j = 0; j < J - 1; j++) { wall(j, 0, j + 1, 0, unit(sub(A[j]![0]!, A[j]![1]!))); wall(j, I - 1, j + 1, I - 1, unit(sub(A[j]![I - 1]!, A[j]![I - 2]!))); }
  return [s.body(f.v, f.n, T, { ...front, edge: { w: 0, color: edge } }, undefined, rim), s.body(b.v, b.n, t, back)];
}

// ---- gold: letters folded like a roof
type P2 = [number, number];
/** a smooth outline in a few straight cuts (y up). Corners stay; a curve is cut along the same few directions everywhere, so that all letters share the same tones. */
function facets(ring: Ring, k: number): P2[] {
  const step = 34, least = 3.6 * k, turn = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180; let q: P2[] = []; for (let i = 0; i < ring.length; i += 2) { const x = ring[i]!, y = -ring[i + 1]!, l = q.at(-1); if (!l || Math.hypot(x - l[0], y - l[1]) > 1e-3) q.push([x, y]); } if (q.length > 2 && Math.hypot(q[0]![0] - q.at(-1)![0], q[0]![1] - q.at(-1)![1]) <= 1e-3) q.pop(); if (area(q.flat()) < 0) q = q.reverse();
  const n = q.length, d = q.map((a, i) => { const b = q[(i + 1) % n]!; return [b[0] - a[0], b[1] - a[1]] as P2; }), L = d.map(v => Math.hypot(...v)), a = d.map(v => Math.atan2(v[1], v[0]) / D), t = a.map((v, i) => turn(v - a[(i + n - 1) % n]!)); let c = t.map((v, i) => (Math.abs(v) > 22 ? i : -1)).filter(i => i >= 0); const closed = !c.length, o: P2[] = []; if (closed) c = [q.reduce((m, v, i) => (v[1] > q[m]![1] ? i : m), 0)];
  const meet = (P: P2, u: P2, Q: P2, v: P2): P2 | null => { const m = u[0] * v[1] - u[1] * v[0]; if (Math.abs(m) < 0.05) return null; const s = ((Q[0] - P[0]) * v[1] - (Q[1] - P[1]) * v[0]) / m; return [P[0] + u[0] * s, P[1] + u[1] * s]; };
  c.forEach((i, j) => {
    let e = c[(j + 1) % c.length]!; if (e <= i) e += n; const Q: P2[] = [], l = [0], th = [a[i]!]; for (let m = i; m <= e; m++) { Q.push(q[m % n]!); if (m < e) l.push(l.at(-1)! + L[m % n]!); if (m > i && m < e) th.push(th.at(-1)! + t[m % n]!); } const all = l.at(-1)!, T = th.slice(1).reduce((s, v, m) => s + Math.abs(v - th[m]!), 0);
    const at = (s: number): P2 => { let m = 0; while (m < Q.length - 2 && l[m + 1]! < s) m++; const u = cl((s - l[m]!) / (l[m + 1]! - l[m]! || 1)); return [Q[m]![0] + (Q[m + 1]![0] - Q[m]![0]) * u, Q[m]![1] + (Q[m + 1]![1] - Q[m]![1]) * u]; }; let g = step; while (T > g * 1.2 && all / (T / g) < least && g < 40) g *= 1.5;
    if (T <= g * 0.62 || all < least * 1.5) { const x = Q.at(-1)![0] - Q[0]![0], y = Q.at(-1)![1] - Q[0]![1], w = Math.hypot(x, y) || 1; o.push(Q[0]!); if (all > 12 * k && Q.some(v => Math.abs((v[0] - Q[0]![0]) * y - (v[1] - Q[0]![1]) * x) / w > 0.6 * k)) o.push(at(all / 2)); return; }
    const z = th.map(v => Math.round(v / g)), br: number[] = []; for (let m = 1; m < z.length; m++) if (z[m] !== z[m - 1]) br.push(l[m]!); const seg = closed ? (br.length ? [...br, br[0]! + all] : [0, all]) : [0, ...br, all]; for (let m = 1; m < seg.length - 1; ) if (seg[m]! - seg[m - 1]! < least * 0.62 || (m === seg.length - 2 && seg.at(-1)! - seg[m]! < least * 0.62)) seg.splice(m, 1); else m++;
    const w = (s: number) => (closed ? s % all : s), Li = seg.slice(1).map((s1, m) => { const s0 = seg[m]!, p0 = at(w(s0)), p1 = at(w(s1) || (closed ? 0 : s1)), x = p1[0] - p0[0], y = p1[1] - p0[1], h = Math.hypot(x, y) || 1; let u: P2 = [x / h, y / h]; const end = !closed && (s0 === 0 || s1 === all), v = Math.atan2(u[1], u[0]) / D, f = Math.round(v / g) * g; if (!end && Math.abs(v - f) < 12) u = [Math.cos(f * D), Math.sin(f * D)]; let off = 0; if (!end) for (let r = 1; r < 10; r++) { const b = at(w(s0 + ((s1 - s0) * r) / 10)), e1 = (b[0] - p0[0]) * -u[1] + (b[1] - p0[1]) * u[0]; if (Math.abs(e1) > Math.abs(off)) off = e1; } return [[p0[0] - off * u[1], p0[1] + off * u[0]], u] as [P2, P2]; });
    if (!closed) o.push(Q[0]!); for (let m = closed ? 0 : 1; m < Li.length; m++) { const b = at(w(seg[m]!)), v = Li.at(m - 1)!, x = meet(v[0], v[1], Li[m]![0], Li[m]![1]), room = 0.16 * Math.min(seg[m]! - (seg[m - 1] ?? Infinity), seg[m + 1]! - seg[m]!); o.push(x && Math.hypot(x[0] - b[0], x[1] - b[1]) < room ? x : b); }
  }); return o;
}
/** The roof over it: every point of the outline is joined with the ridge above it, the middle of the largest circle that touches the outline there. n = the way in, P = the edge, C = the ridge, R = how far away it is, F = how sharply the paper is folded there */
function roof(rings: P2[][], fine: number) {
  const R = rings.filter(q => q.length > 2).map((q, i) => (area(q.flat()) > 0 === !i ? q : q.slice().reverse())), A = R.flat(), dir: P2[] = [], N: P2[] = [], L: number[] = [], prev: number[] = []; let o = 0; for (const q of R) { q.forEach((a, i) => { const b = q[(i + 1) % q.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; L.push(l); dir.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); N.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]); prev.push(o + ((i + q.length - 1) % q.length)); }); o += q.length; }
  const ball = (x: number, y: number, n: P2, k: number, j = -1): [number, number] => { let m = Infinity, f = 0; for (let i = 0; i < A.length; i++) { const dx = x - A[i]![0], dy = y - A[i]![1]; if (i !== k && i !== j) { const num = N[i]![0] * dx + N[i]![1] * dy, den = 1 - n[0] * N[i]![0] - n[1] * N[i]![1]; if (den > 1e-7 && num > -1e-7) { const r = num / den, t = (dx + r * n[0] - r * N[i]![0]) * dir[i]![0] + (dy + r * n[1] - r * N[i]![1]) * dir[i]![1]; if (r > -1e-7 && r < m && t > -1e-4 && t < L[i]! + 1e-4) { m = r; f = den / 2; } } } if (j < 0 || i !== k) { const v = -2 * (n[0] * dx + n[1] * dy); if (v > 1e-7) { const r = (dx * dx + dy * dy) / v; if (r < m) { m = r; f = (1 - (n[0] * (x + r * n[0] - A[i]![0]) + n[1] * (y + r * n[1] - A[i]![1])) / Math.max(r, 1e-6)) / 2; } } } } return m < 1e6 ? [m, f] : [0, 0]; };
  type Spot = { x: number; y: number; r: number; s: number; cx: number; cy: number }; const faces: { n: P2; P: P2[]; R: number[]; C: P2[]; F: number[] }[] = [], spot = (x: number, y: number, n: P2, k: number, j = -1): Spot => { const [r, s] = ball(x, y, n, k, j); return { x, y, r, s, cx: x + r * n[0], cy: y + r * n[1] }; };
  /** one face, from t0 to t1: closer and closer where the ridge bends or jumps, so that two faces meet without a crack */
  const face = (n: P2, t0: number, t1: number, m: number, at: (t: number) => Spot) => { const f = { n, P: [] as P2[], R: [] as number[], C: [] as P2[], F: [] as number[] }, add = (o: Spot) => { f.P.push([o.x, o.y]); f.R.push(o.r); f.F.push(o.s); f.C.push([o.cx, o.cy]); }, go = (a: number, A: Spot, b: number, B: Spot, deep: number) => { const t = (a + b) / 2, M = at(t); if (Math.hypot(M.cx - (A.cx + B.cx) / 2, M.cy - (A.cy + B.cy) / 2) > 0.035 * fine) { if (deep < 8) { go(a, A, t, M, deep + 1); add(M); go(t, M, b, B, deep + 1); } else add(M); } }; let last = at(t0); add(last); for (let i = 1; i <= m; i++) { const t = t0 + ((t1 - t0) * i) / m, e = at(t); go(t0 + ((t1 - t0) * (i - 1)) / m, last, t, e, 0); add(e); last = e; } faces.push(f); };
  A.forEach((a, k) => {
    const n = N[k]!, d = dir[k]!, l = L[k]!; face(n, Math.min(0.002, l / 9), l - Math.min(0.002, l / 9), Math.max(2, Math.ceil(l / fine)), t => spot(a[0] + d[0] * t, a[1] + d[1] * t, n, k));
    const j = prev[k]!, turn = dir[j]![0] * d[1] - dir[j]![1] * d[0]; if (turn > -1e-4) return; const a0 = Math.atan2(N[j]![1], N[j]![0]); let da = Math.atan2(n[1], n[0]) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; const m = Math.max(1, Math.ceil(Math.abs(da) / D / 14)), fan = (q: number) => spot(a[0], a[1], [Math.cos(q), Math.sin(q)], k, j); face(N[j]!, a0, a0 + da / 2, m, fan); face(n, a0 + da / 2, a0 + da, m, fan);
  }); return { R, faces };
}

/** the five slips of a square: which form (0 = the most frequent, 1 = the next, 2 = a short one), paper, ink, place from the middle, turn */
type Strip = [form: number, paper: string, ink: string, x: number, y: number, turn: number];
const SLIPS: Strip[] = [[0, CLAY, INK, -9, 37, -11], [0, RED, CREAM, 3, -34, 8], [1, COBALT, CREAM, -33, -9, -36], [2, IVORY, INK, 14.5, -8.5, 13], [0, BUTTER, INK, 5, 15, -7]], INKS: [string, string][] = [[RED, CREAM], [COBALT, CREAM], [BUTTER, INK], [CLAY, INK], [IVORY, INK], [MIDNIGHT, BUTTER]];
const HALF = path('M0 .20C.055 .06 .155 0 .265 0C.40 0 .5 .10 .5 .255C.5 .47 .24 .66 0 .93', 0.0004)[0]!;
/** the turn, the shift (in parts of its size) and the height of the letters of the first word */
const TURN = [-4, 5, -5.5, 4.5, -8], SHIFT = [0.02, 0.04, -0.04, 0.028, 0.004], OVER = [1.2, 4.6, 7.8, 1.8, 7];

/** One field with all that lies on it: it is dealt as one card. */
interface Card { f: Field; all: Piece[]; /** what hangs over the edge of the card is there when the card lies */ late: Piece[]; at: number; up: number }

/** The end: it begins like the cover, but the six sheets of the star fall on and become one field, and the moments of the year are dealt around it like cards, each a small piece of its own screen. Then the turn of the cover brings the name. */
export class End extends Scene {
  static color = '#FFFAEE'; static light = { el: 35, color: '#FFF0D8', strength: 0.6 }; /** the button lies in the middle of its field */ static link = TOP + Y0 + 4.5 * HH - LINK.h / 2; dur = 3.6;
  private star: Piece[] = []; private head!: Piece; private cards: Card[] = []; private name: Piece[] = []; private say: Piece[] = []; private end1 = 2.03; protected s!: Sheet; protected on: Piece[] = []; protected loose: Piece[] = [];
  protected *cut() {
    const s = this.s = new Sheet(End.color, End.light, { fiber: 0.24, grain: 0.14, var: 0.04 }), b = this.beat;
    this.head = s.cut([rect(-90, -160, 582, 386)], craft(CLAY, { z: 7.6, edge: { w: 0.4 }, fiber: 0.08 })); yield;
    // the name as on the cover, the sentence under it
    const small: Omit<Type, 'size'> = { weight: HAN.test(b.c ?? '') ? 0 : 1, track: -0.012, air: 0.95, by: 'middle', x: X }, own = named(b.b!), two = own.rows.length > 1, q = rows(b.c ?? '', 350, 2, { ...small, size: two ? 34 : 41 }), below = block(q.rows, { ...small, size: q.size, y: q.rows.length < 2 ? 176 : two ? 162.5 : 155 + (41 - q.size) * 0.5 }, 1.06); yield;
    const { name, size, room } = yield* over(below, own, two ? 120.5 : 109.2, 49.7), up = two ? 0 : Math.min(room, 4.2);
    for (const [i, l] of name.entries()) { this.name.push(s.cut(moved(l.shape, 0, -up), { color: WHITE, z: 15.6, warp: 3, edge: { w: cl(size / 110, 0.4, 0.7), drop: 0.7 }, grain: 0.12, var: 0.04, fiber: 0.2, seed: i }).around(X, Y)); yield; } for (const l of below) { this.say.push(s.cut(l.shape, { color: WHITE, z: 12, edge: { w: 0.4 } }).around(X, 1200)); yield; }
    // the quilt
    const has = new Map<Kind, Beat>(); for (const e of played(this.story, 'paper')) if (FIELD[e.k] && !has.has(e.k)) has.set(e.k, e); this.words(has); yield; const seen = new Map<string, number>(), cost = (k: Kind, w: number, h: number) => { const key = `${k}${w}${h}`; let v = seen.get(key); if (v === undefined) seen.set(key, v = this.cost(k, w, h)); return v; };
    for (const k of has.keys()) for (const [w, h] of [[1, 1], [2, 1], [1, 2], [2, 2]] as const) { cost(k, w, h); yield; } const F = yield* quilt([...has.keys()], cost), r = dice(5); yield;
    for (const f of F) {
      const e = f.kind && has.get(f.kind), x0 = f.c * S - (f.c ? 1.1 : 40), y0 = Y0 + f.r * HH - (f.r ? 1.1 : 0), x1 = (f.c + f.w) * S + (f.c + f.w < 4 ? 1.1 : 40), y1 = Y0 + (f.r + f.h) * HH + (f.r < 5 ? 1.1 : 60), a = (r() - 0.5) * 0.44, soft = craft(f.color, { z: f.z - 1.4, edge: { w: 0.5 }, fiber: f.color === CLAY || f.color === RED ? 0.08 : 0.12, seed: f.c + f.r * 4 });
      if (f.id === '*') { yield* this.sparkle([rect(x0, y0, x1 - x0, y1 - y0)], soft); continue; } this.on = []; this.loose = []; const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, own: Shape = f.kind ? moved([rect(x0 - mx, y0 - my, x1 - x0, y1 - y0)], mx, my, 1, a) : [rect(x0, y0, x1 - x0, y1 - y0)]; this.on.push(s.cut(own, soft)); yield; if (e) yield* this.picture(f, e); this.cards.push({ f, all: this.on, late: this.loose, at: 0, up: 0 });
    }
    // one card after the other, faster and faster; one that comes over high things flies higher
    let tall = 0; this.cards.forEach((c, i) => { c.at = 0.72 + 0.125 * i - 0.0027 * i * i; c.up = cl((tall - 14) * 1.1, 0, 26); for (const q of c.all) { q.around(c.f.x, c.f.y); tall = Math.max(tall, q.high + q.cz - c.f.z > 0 ? q.high - c.f.z : 0); } }); this.end1 = this.cards.at(-1)!.at; this.dur = this.end1 + 1.57; return s;
  }
  /** the six sheets of the cover, cut out of the field in the middle. Every sheet lies so close over the next one that its shadow stays on it. */
  private *sparkle(own: Shape, soft: Paper): Generator<void> {
    const s = this.s, base = moved([STAR[5]!], 0, 0, 0.3468)[0]!, cx = X + 5.2, cy = Y + 1.7, inner = [rect(S + 3.2 - 1.1, Y0 + HH + 3.2 - 1.1, 2 * S - 4.2, 2 * HH - 4.2)];
    for (const [i, [color, b, z]] of ([[CLAY, 13.4, soft.z!], [MIDNIGHT, 10.7, 9.6], [COBALT, 8, 8.05], ['#5E97EE', 5.3, 6.5], [SKY, 2.6, 4.95], ['#FFBE30', 0, 3.4]] as const).entries()) { const hole = b ? larger(base, b) : base; this.star.unshift(s.cut([...(i ? inner : own), moved([hole], cx, cy)[0]!], i ? craft(color, { z, thick: 1.3, edge: { w: 0.4 }, fiber: 0.15 }) : { ...soft, edge: { w: 0.4 }, step: undefined }).around(X, Y)); yield; }
  }

  // ---- the words of the story, and how well a moment fills a field
  protected say1 = { hello: '', moods: '', praise: '', spell: '' }; private bad = new Set<number>(); private use: string[] = []; private long = 0;
  private words(has: Map<Kind, Beat>) {
    const o = this.say1, m = has.get('moods'), l = has.get('spell')?.s ?? []; o.hello = pick(has.get('hello')?.b ?? '', 'hello'); o.moods = pick(m?.b2 ?? m?.b ?? '', 'mood'); o.praise = pick(has.get('praise')?.b ?? '', 'praise'); this.long = has.get('streak')?.n ?? 0;
    // the most frequent form of their word, the next one and a short one
    const w = has.get('word'), forms = (w?.f?.length ? w.f : [[w?.w ?? '', 1] as [string, number]]).map(q => q[0]); this.use = [forms[0]!, forms[1] ?? forms[0]!, forms.slice(2).reduce((a, t) => (count(t) < count(a) ? t : a), forms[2] ?? forms[1] ?? forms[0]!)];
    // the first wrong spelling with only one wrong letter
    let least = 99; const right = [...(l[0] ?? '').normalize('NFC')]; for (const w of l.slice(1)) { const a = [...w.normalize('NFC')], bad = wrong(right, a); if (bad.size && bad.size < least) { least = bad.size; o.spell = a.join(''); this.bad = bad; } } o.spell ||= l[0] ?? '';
    // in a script whose letters hang together a word is one piece: no letter of it can be red
    if (row(o.spell, { size: 10 }).some(q => count(q.sign) > 1)) this.bad = new Set();
  }
  private gold = ink({ track: -0.012 }); private red = ink({ track: 0.01 });
  private mine = (t: string): Ink => { const b = bounds(this.heap(t).flatMap(l => l.shape)); return { w: b[2] - b[0], top: b[1], low: b[3] }; };
  private set(k: Kind, w: number, h: number): ReturnType<typeof fill> {
    const o = this.say1; if (k === 'hello') return fill(o.hello, w === 1 ? 88 : w * S * 0.815, h * HH * 0.94, this.mine, { most: 112 * Math.min(h, 1.7), more: 1.25, lead: 0.02 });
    if (k === 'moods') return fill(o.moods, w * S - 14, h * HH - 14, this.red, { more: 1.8, tall: w > h ? 1.08 : 1.16, lead: 0.2, most: 92 }); return fill(o.praise, w * S - 13, h * HH - 18, this.gold, { most: 92 });
  }
  /** the wrong word in one row; when it is written as several words, each of them may have its own */
  private wrongly(w: number, h: number) {
    const a = this.say1.spell, one = ink({ track: 0.032 }); let best = { rows: [[...a]], size: 0, lead: 1.02 }; for (const cuts of [best.rows, (a.match(/\S+\s*/g) ?? []).map(q => [...q])]) {
      let from = 0; const n = cuts.length, wide1 = cuts.map(q => { const more = q.reduce((v, t, i) => v + (this.bad.has(from + i) ? 0.3 * one(t).w + (i === q.length - 1 ? 0.12 : 0.03) : 0), 0); from += q.length; return one(q.join('')).w + more; }), size = Math.min((w * S - 12) / (Math.max(...wide1) + 0.02), (h * HH - 9.5) / (0.98 + best.lead * (n - 1)), 62); if (size > best.size * 1.12) best = { ...best, rows: cuts, size };
    } return best;
  }
  /** Their word on slips: how large, how wide its longest form is (in parts of the size), and how many slips beside each other. A short one lies thrown in one square, as on the approved picture. */
  private paper(w: number, h: number) {
    const use = this.use, one = w * h === 1, loose = one && Math.max(wide(seenAs(use[1]!), { size: 18.4, weight: 1, air: 0 }), wide(seenAs(use[2]!), { size: 17, weight: 1, air: 0 })) < 50, k = one ? 1 : w * h === 2 ? 1.1 : 1.35, most = Math.max(...use.map(t => wide(seenAs(t), { size: 1, weight: 1, track: 0.004, air: 0 }) * (t === t.toUpperCase() ? 0.92 : 1))), PADS = 5.9 * k; let across = loose ? 1 : 6, size = Math.min(21.5, 62.5 / most);
    // as many beside each other as there can be with every word whole
    while (!loose) { size = Math.min(23 * k, ((w * S - 4 + PADS * 0.8 * (across - 1)) / across - 2 * PADS) / most); if (size >= 18 * k || across === 1) break; across--; } return { loose, most, PADS, across, size };
  }
  private cost(k: Kind, w: number, h: number): number {
    // letters that are smaller than they should be cost something, and much more below the size at which a word is easy to read
    const small = (size: number, want: number, read = 20) => cl((1 - size / want) * 3, 0, 2.4) + 2.4 * cl((1 - size / read) * 2.5) + 2 * cl(1 - size / 12);
    const shape = w * 10 + h, odd = (a: number, b: number, c: number, d: number) => ({ 11: a, 21: b, 12: c, 22: d })[shape] ?? 1;
    if (k === 'hello' || k === 'moods' || k === 'praise') { const q = this.set(k, w, h), want = k === 'hello' ? 66 : k === 'moods' ? 30 : 38; return small(q.size, want, k === 'hello' ? 34 : 20) + (w * h > 1 ? 1.4 * cl(0.62 - q.full) : 0) + (k === 'hello' && w * h === 1 ? 0.3 : 0); }
    if (k === 'spell') return small(this.wrongly(w, h).size, 29) + (w * h > 1 ? 0.45 : 0); if (k === 'word') return small(this.paper(w, h).size, 18) + odd(0, 0.15, 0.2, 0.2);
    return { flip: odd(0, 0.3, 0.4, 0.5), thanks: odd(0, 4, 4, 0.05), night: odd(0, 1, 1, 0.05), words: odd(0, 0.35, 0.3, 0.1), undo: odd(0.6, 0, 1, 0.3), right: odd(0, 0.35, 0.4, 0.3), streak: odd(0.5, 0, 0.7, this.long < 9 ? 1.2 : 0.1), three: odd(0, 0.5, 0.5, 0.1) }[k as 'flip'] ?? 0;
  }

  // ---- the small versions
  protected picture(f: Field, b: Beat): Generator<void> { const q = { hello: this.hello, flip: this.flip, moods: this.moods, spell: this.spell, word: this.slips, thanks: this.heart, night: this.moon, words: this.books, undo: this.arrow, right: this.tally, streak: this.chain, three: this.sheets, praise: this.fold }[f.kind as 'moon' as never] as (f: Field, b: Beat) => Generator<void>; return q.call(this, f, b); }
  private put(shape: Shape, o: Paper) { const q = this.s.cut(shape, o); this.on.push(q); return q; }
  /** the letters of a row, one over the edge of the other (less in a long word, whose letters are small), each askew: 1 high, from 0, 0 */
  private heap(t: string): { shape: Shape; n: number }[] {
    let x = 0, last = 0, word = 0; const L = row(seenAs(t), { size: 100, air: 0 }), over = L.length > 5 || HAN.test(t) ? 0.6 : 1; return L.map((l, i) => { const [a, b, c, d] = l.box, w = ((c - a) * 0.89) / 100, lap = i ? (l.word !== word ? -0.24 : over * Math.min(0.115, 0.34 * w, 0.34 * last)) : 0, my = (b + d) / 200; x += last - lap; last = w; word = l.word; const one: Shape = l.shape.map(r => Array.from(r, (v, j) => (j % 2 ? v / 100 - my : ((v - (a + c) / 2) * 0.89) / 100))); return { shape: moved(one, x + w / 2, my + SHIFT[i % 5]!, 1, TURN[i % 5]!), n: i }; });
  }
  /** their first word */
  protected *hello(f: Field): Generator<void> {
    const colors = [COBALT, BUTTER, CLAY, SKY, FOREST]; let n = 0; for (const l of this.set('hello', f.w, f.h).lines) {
      const all = this.heap(l.t), b = bounds(all.flatMap(q => q.shape)), z = l.size, m = cl(z / 100, 0.45, 1); for (const q of all) {
        const k = n++ % 5, shape = moved(q.shape, f.x - ((b[0] + b[2]) / 2) * z, f.y + l.y, z), [x0, y0, x1, y1] = bounds(shape), w = x1 - x0, h = y1 - y0, lift = [ramp(x0, y0 + h * 0.55, x0, y0, 6 * m), ramp(x0 + w * 0.5, y0, x0, y0, 2.8 * m), ramp(x0, y0 + h * 0.5, x0, y0, 5.5 * m), ramp(x0, y0 + h * 0.4, x0, y0, 4.5 * m), ramp(x0 + w * 0.35, y0, x1, y0, 5 * m)][k]!;
        this.put(shape, craft(colors[k]!, { z: 12.55 + OVER[k]! * cl(z / 80, 0.7, 1), lift, step: Math.max(4, 9 * m), warp: 0.6, edge: { w: 0.5 }, seed: n })); yield;
      }
    }
  }
  /** their torn sheet */
  protected *flip(f: Field): Generator<void> {
    const w = f.w * S, h = f.h * HH, l = f.x - w / 2, t = f.y - h / 2, PX = [-0.03, 0.1, 0.22, 0.29, 0.43, 0.57, 0.66, 0.71, 0.84, 0.94, 1.05], PY = [70, 72, 71.5, 62, 59.5, 60, 57, 47, 45, 41, 37], d = PY.slice(1).map((v, i) => (v - PY[i]!) / (PX[i + 1]! - PX[i]!)), m = PY.map((_, i) => (i && i < 10 ? (d[i - 1]! * d[i]! > 0 ? 2 / (1 / d[i - 1]! + 1 / d[i]!) : 0) : d[Math.min(i, 9)]!));
    const slow = (u: number) => { let i = 0; while (i < 9 && u > PX[i + 1]!) i++; const g = PX[i + 1]! - PX[i]!, q = (u - PX[i]!) / g; return (1 + 2 * q) * (1 - q) ** 2 * PY[i]! + q * (1 - q) ** 2 * g * m[i]! + q * q * (3 - 2 * q) * PY[i + 1]! + q * q * (q - 1) * g * m[i + 1]!; }, N = [[13, 9, 1.1], [14, 3.6, 0.75], [15, 1.7, 0.45], [16, 0.9, 0.3]].map(([a, b, c]) => { const v = wander(a!, b!); return (x: number) => v(x) * c!; }), W = [wander(47, 22), wander(42, 8), wander(43, 3), wander(44, 2.6), wander(45, 1.2)];
    const tear: number[] = [], skin: number[] = []; for (let x = w + 1.5; x >= -1.5; x -= 0.5) { const y = (slow(x / w) / 99.3) * h, a = y + N.reduce((s, v) => s + v(x), 0), wide1 = 3.9 + 1.3 * W[0]!(x) + 0.8 * W[1]!(x) + 0.4 * W[2]!(x), b = y + 0.75 * N[0]!(x) - wide1 + 0.5 * W[3]!(x) + 0.3 * W[4]!(x); tear.push(l + x, t + a); skin.push(l + x, t + cl(b, a - 6, a - 2.2)); } yield;
    const y0 = t - (f.r ? 1.3 : 0.2), top = [l - 1.5, y0, l + w + 1.5, y0], lift = ramp(l + w * 0.48, t + h * 0.12, l + w * 0.58, t + h * 0.6, 5, 2.2); this.put([[...top, ...tear]], { color: '#FBF4E8', z: f.z + 0.4, thick: 0.8, lift, step: 6, grain: 0.25 }); yield; this.put([[...top, ...skin]], craft(BUTTER, { z: f.z + 1.23, thick: 0.3, lift, step: 6, edge: { w: 0.2, color: '#FFE7A6' } })); yield;
  }
  /** a word of their bad mood, torn */
  protected *moods(f: Field): Generator<void> {
    const { lines, tall } = this.set('moods', f.w, f.h); let n = 0; for (const [j, l] of lines.entries()) {
      const all = row(seenAs(l.t), { size: l.size, track: 0.01, air: Math.min(2.3, 0.075 * l.size), by: 'middle', x: 0, dots: true }), b = bounds(all.flatMap(q => q.shape)), w = f.w * S - 14, z = Math.min(1, w / (b[2] - b[0])); for (const q of all) {
        const r = dice(n + 40), [x0, y0, x1, y1] = q.box, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, one = q.shape.map(o => Array.from(o, (v, i) => (i % 2 ? (v - my) * tall : v - mx) * z)), k = cl(0.0088 * l.size, 0.16, 0.42), px = f.x + mx * z, py = f.y + l.y + my * tall * z + (r() - 0.5) * 1.2, turn = (n % 2 ? -4 : 4) + (r() - 0.5) * 3 + (j % 2 ? 1.4 : -2), { red, white } = torn(one, 60 + n, k * 1.05); yield;
        const A = moved(white, px, py, 1, turn), [a0, b0, a1, b1] = bounds(A), lift = ramp((a0 + a1) / 2, (b0 + b1) / 2, n % 2 ? a1 : a0, n % 3 ? b1 : b0, 2.2), folds = crushed(cl(l.size / 34, 0.6, 1.6)), up = (x: number, y: number) => lift(x, y) + folds(x, y), at = f.z + 0.6 + 0.9 * (n % 2); this.put(A, { color: '#FFF8EA', z: at, thick: 0.8, lift: up, step: 3.2, grain: 0.3 }); yield; this.put(moved(red, px, py, 1, turn), { color: '#D83F2F', z: at + 0.83, thick: 0.25, lift: up, step: 2.6, dark: 0.7 }); n++; yield;
      }
    }
  }
  /** one of their wrong spellings: the wrong letter is red, larger, and comes off the sheet */
  protected *spell(f: Field): Generator<void> {
    const { rows: R, size, lead } = this.wrongly(f.w, f.h), t = this.say1.spell, o: Type = { size, track: 0.032, air: 0.4, dots: true }, all: { shape: Shape; bad: boolean }[] = []; let i = 0;
    for (const [j, r] of R.entries()) {
      const L = row(r.join(''), o), y = (j - (R.length - 1) / 2) * lead * size, right = fromRight(t) ? bounds(L.flatMap(l => l.shape))[2] : 0; let x = -right, before = false; for (const l of L) {
        const [a, b, c, d] = l.box, bad = this.bad.has(i + l.i); let shape = moved(l.shape, x, y); if (bad) { shape = moved(moved(l.shape, -(a + c) / 2, -(b + d) / 2), x + (a + c) / 2, y + (b + d) / 2 - 0.11 * size, 1.34, 12); const e = bounds(shape), to = l === L[0] ? -right - 1 : x + a - (before ? 0.02 : 0.03) * size, dx = to - e[0]; shape = moved(shape, dx, 0); x += e[2] + dx - (x + c) - 0.045 * size; } all.push({ shape, bad }); before = bad;
      } i += r.length;
    }
    // Latin, Greek and Cyrillic letters lie in the middle by the height of the small ones, other signs by all of their ink
    const b = bounds(all.flatMap(q => q.shape)), z = Math.min(1, (f.w * S - 10) / (b[2] - b[0]), (f.h * HH - 8) / (b[3] - b[1])), dx = f.x - ((b[0] + b[2]) / 2) * z, dy = f.y + (/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u.test(t) ? 0.255 * size : -(b[1] + b[3]) / 2) * z;
    for (const [n, q] of all.entries()) {
      const shape = moved(q.shape, dx, dy, z); if (q.bad) { const [x0, y0, x1, y1] = bounds(shape); this.put(shape, craft('#D22A14', { z: f.z + 1.4, thick: 1.6, lift: ramp(x0, y0, x1, y1, 7 * cl(size / 31, 0.7, 1.3), 1.8), step: 5, edge: { w: 0.5 } })); } else this.put(shape, craft(INK, { z: f.z + 0.15, thick: 0.8, edge: { w: 0.25, color: '#3A332C' }, seed: n })); yield;
    }
  }
  /** their word on slips */
  protected *slips(f: Field): Generator<void> {
    const { use } = this, { loose, most, PADS, across, size } = this.paper(f.w, f.h), tall = Math.max(size * 1.36, 19), below: { shape: Shape; z: number }[] = [];
    // in a larger field they lie in rows like bricks, so that every word can be read
    const strips: Strip[] = loose ? SLIPS : [], W = f.w * S, H = f.h * HH; if (!loose) { const L = most * size + 2 * PADS, rnd = dice(17), down = Math.max(2, Math.round((H - 2) / (tall * (across === 1 && f.h > 1 ? 0.93 : 1.08)))), gap = across > 1 ? (W - 3 - L) / (across - 1) : 0; for (let j = 0, i = 0; j < down; j++) for (let c = 0; c < across; c++, i++) { const [paper, inkOf] = INKS[(i + j * (across % 2 ? 1 : 2)) % 6]!; strips.push([[0, 1, 0, 2, 0][i % 5]!, paper, inkOf, (c - (across - 1) / 2) * gap + (across === 1 ? (j % 2 ? 1 : -1) * Math.max(0, (W - L) / 2 - 3) : 0), (j - (down - 1) / 2) * ((H - tall - 4) / Math.max(1, down - 1)) + (rnd() - 0.5) * 3, ((i + j) % 2 ? 1 : -1) * (across === 1 ? 3.5 + rnd() * 6 : 2.5 + rnd() * 5)]); } strips.sort((a, b) => ((a[3] * 7 + a[4] * 13) % 5) - ((b[3] * 7 + b[4] * 13) % 5)); }
    for (const [form, paper, inkOf, dx, dy, turn] of strips) {
      const t = seenAs(use[form]!), caps = t === t.toUpperCase() && t !== t.toLowerCase(), z = caps ? size * 0.92 : size, letters = row(t, { size: z, weight: 1, track: 0.004, air: 0.4, by: 'middle', x: 0, y: 0 }), e = bounds(letters.flatMap(l => l.shape)), long = e[2] - e[0] + 2 * PADS, half = Math.abs(Math.cos(turn * D)) * long / 2 + Math.abs(Math.sin(turn * D)) * tall / 2, over = loose ? 9 : 2, lo = -W / 2 + half - (f.c ? over : -3), hi = W / 2 - half + (f.c + f.w < 4 ? over : -3), x = f.x + (lo > hi ? (lo + hi) / 2 : cl(dx, lo, hi)), y = f.y + dy, slip = moved([rect(-long / 2, -tall / 2, long, tall)], x, y, 1, turn);
      let at = f.z; const probe: P2[] = []; for (let u = -4; u <= 4; u++) for (const v of [-0.5, -0.2, 0.2, 0.5]) probe.push([x + (u * long * Math.cos(turn * D)) / 8 - v * tall * Math.sin(turn * D), y + (u * long * Math.sin(turn * D)) / 8 + v * tall * Math.cos(turn * D)]); for (const q of below) if (probe.some(([u, v]) => inside(q.shape[0]!, u, v))) at = Math.max(at, q.z); at += 0.8; below.push({ shape: slip, z: at + 0.95 });
      this.put(slip, craft(paper, { z: at, thick: 0.7, edge: { w: 0.3 }, seed: below.length })); const cap = caps ? 0.33 : /[\p{Lu}bdfhklt]/u.test(t) ? (/[gjpqy]/.test(t) ? 0.29 : 0.34) : 0.24, line = HAN.test(t) ? -(e[1] + e[3]) / 2 : /[a-z\u00c0-\u052f\u0370-\u03ff]/i.test(t) ? cap * z : -(e[1] + e[3]) / 2; for (const l of letters) this.put(moved(moved(l.shape, 0, line), x, y, 1, turn), { color: inkOf, z: at + 0.72, thick: 0.16, grain: 0.05 }); yield;
    }
  }
  /** a heart, cut from one piece and folded down the middle: its wings stand up from the fold */
  protected *heart(f: Field): Generator<void> {
    const w = 81 * f.k, cx = f.x - 1.5 * f.k, C = Math.cos(-8 * D), Z = Math.sin(-8 * D), open = 22 * D, thick = 1.1, M = 5, h: P2[] = []; for (let i = 0; i < HALF.length; i += 2) h.push([HALF[i]!, HALF[i + 1]!]); const long = [0]; h.forEach((q, i) => { if (i) long.push(long[i - 1]! + Math.hypot(q[0] - h[i - 1]![0], q[1] - h[i - 1]![1])); }); const v: number[] = [], n: number[] = [], t: number[] = [], rim: number[] = [];
    for (const g of [1, -1]) {
      const at = (u: number, y: number, up: number): Point => { const x = g * u * (Math.cos(open) + 0.1 * u) * w, q = (y - 0.46) * w; return [cx + x * C - q * Z, f.y + x * Z + q * C, f.z + 0.5 + w * u * Math.sin(open) * (1 + 0.35 * u) + up]; }, put = (q: Point, m: Point, e: number) => { v.push(...q); n.push(...m); rim.push(e); return rim.length - 1; }, from = rim.length;
      h.forEach(([u, y], i) => { const y0 = 0.2 + 0.73 * (long[i]! / long.at(-1)!); for (let j = 0; j <= M; j++) { const a = (u * j) / M, k = (Math.sin(open) * (1 + 0.7 * a)) / (Math.cos(open) + 0.2 * a), l = Math.hypot(k, 1), x = (-g * k) / l; put(at(a, y0 + ((y - y0) * j) / M, thick), [x * C, x * Z, 1 / l], 0); } });
      for (let i = 0; i < h.length - 1; i++) for (let j = 0; j < M; j++) { const a = from + i * (M + 1) + j; t.push(a, a + 1, a + M + 2, a, a + M + 2, a + M + 1); }
      for (let i = 0; i < h.length - 1; i++) { const [a, b] = [h[i]!, h[i + 1]!], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, X0 = (g * dy) / l, Y1 = -dx / l, o: Point = [X0 * C - Y1 * Z, X0 * Z + Y1 * C, 0], c = put(at(...a, 0), o, 1); put(at(...b, 0), o, 1); put(at(...b, thick), o, 1); put(at(...a, thick), o, 1); t.push(c, c + 1, c + 2, c, c + 2, c + 3); }
    } this.on.push(this.s.body(v, n, t, craft(RED, { edge: { w: 0, color: lighter(RED, 0.35) }, dark: 0.6 }), undefined, rim)); yield;
  }
  /** the moon of their nights: when their number has a 0, the moon is that 0 */
  protected *moon(f: Field, b: Beat): Generator<void> {
    const R = 39 * f.k, x = f.x - f.k, y = f.y + f.k, zero = /0/.test(digits(b.n ?? 0, `${this.story.lang ?? 'en'}-u-nu-latn`)), dent = (u: number, v: number, w: number, h: number, a = 0): Ring => moved([oval(0, 0, w * R, h * R, 64)], x + u * R, y + v * R, 1, a)[0]!, crater = (a: number, d: number, q: number) => dent(d * Math.cos(a * D), d * Math.sin(a * D), q * Math.sqrt(1 - d * d), q, a), hole = zero ? [dent(0, 0, 0.27, 0.66)] : [], more = zero ? [] : [crater(200, 0.12, 0.23), crater(75, 0.42, 0.12)];
    for (const [u, v, q, a] of [[-39, -38, 5.6, 0.3], [37, -41, 4.2, 0.7], [42, 36, 6.2, 0.2], [-42, 37, 4, 0.5], [-45, -14, 2.8, 0.1], [20, 44, 2.9, 0.4]] as const) { const k = f.k > 1 ? 1.5 : 1, X0 = f.x + u * f.w, Y1 = f.y + v * f.h; this.put([Array.from({ length: 16 }, (_, i) => { const e = (i >> 1) % 2 ? q * 0.36 * k : q * k, th = a + ((i >> 1) * Math.PI) / 4; return i % 2 ? Y1 + e * Math.sin(th) : X0 + e * Math.cos(th); })], craft('#FFE9A8', { z: f.z + 0.2, thick: 1, edge: { w: 0.25 } })); } yield;
    this.put([oval(x, y, R - 0.8, R - 0.8, 120), ...hole], craft('#EBD79A', { z: f.z + 4.5, thick: 1.2, edge: { w: 0.3 }, fiber: 0.1 })); yield; this.put([oval(x, y, R, R, 144), ...hole, crater(-38, 0.7, 0.165), crater(28, 0.6, 0.095), crater(152, 0.72, 0.2), crater(212, 0.6, 0.085), ...more], craft('#FFF0BA', { z: f.z + 6.15, thick: 0.8, edge: { w: 0.35, color: '#FFF9E0' }, fiber: 0.1 })); yield;
  }
  /** a pile on its shelf, from the book at the top to the one at the bottom */
  protected *pile(f: Field, x: number, tall: number, w: number, books: { h: number; look: readonly [string, string, string]; bands: [number, number][]; w: number; dx: number; sign?: Shape; mark?: string }[]): Generator<void> {
    const low = f.y + (f.h * HH) / 2 - 7.2, s = this.s, k = w / 78; let y = low - tall; for (const [i, o] of books.entries()) {
      const { h, look: [paper, inkOf, second] } = o, l = x - (o.w * k) / 2 + o.dx * k, r = x + (o.w * k) / 2 + o.dx * k, e = Math.min(0.45, h * 0.08), a = y + e, b = y + h - e, last = i === books.length - 1, up = Math.min(5, 0.8 + h * 0.1), curve = (q: number) => (_: number, v: number) => up * q * (1 - Math.min(1, Math.abs((v - (a + b) / 2) / ((b - a) / 2))) ** 2.4);
      this.put([rect(l, y, r - l, h + (last ? 1.5 : 0))], { color: paper === INK ? '#3A342D' : mix(paper, '#000000', 0.38), z: f.z + 0.6, thick: 1 }); this.on.push(curved(s, l + 0.4, r - 0.4, a, b, 0.6, up, { color: paper, z: f.z + 1.5, thick: 0.8 })); for (const [d, q] of o.bands) for (const u of [l + d * k, r - (d + q) * k]) this.on.push(curved(s, u, u + q * k, a, b, 0, up, { color: second, z: f.z + 2.25, thick: 0.2 }));
      if (o.sign && h > 7.5) this.put(moved(o.sign, (l + r) / 2, y + h / 2, Math.min(7 * k, h * 0.3)), { color: second, z: f.z + 2.4, thick: 0.3, lift: curve(1), step: 2 }); if (o.mark) { const size = (h * (h > 11 ? 0.7 : 0.78)) / 0.735, q = row(o.mark, { size, by: 'middle', x: (l + r) / 2 }), e1 = bounds(q.flatMap(v => v.shape)); for (const v of q) this.put(moved(v.shape, 0, y + h / 2 - (e1[1] + e1[3]) / 2), { color: inkOf, z: f.z + 2.4 + up * 0.7, thick: 0.3, lift: curve(0.25), step: 3 }); } y += h; if (i % 3 === 2) yield;
    } yield;
  }
  /** the copies of their book, on a shelf; in a wide field the pile of their own sheets stands beside them */
  protected *books(f: Field, b: Beat): Generator<void> {
    const n = Math.round(cl(b.book?.[2] ?? 1, 1, f.h > 1 ? 24 : 14)), high = (([130, 204, 258, 300, 328][n - 1] ?? 338.8) / 338.8) * (f.h * HH - 15.8), papers = PILES[Math.min(n, 7) - 1]!, sign = SIGN[[...(b.book?.[0] ?? '')].reduce((a, t) => a + t.codePointAt(0)!, 0) % 3]!, left = f.c ? f.x - (f.w * S) / 2 : -41, right = f.c + f.w < 4 ? f.x + (f.w * S) / 2 + 0.2 : 443, low = f.y + (f.h * HH) / 2 - 7.2, bookW = f.w > 1 ? (f.h > 1 ? 88 : 80) : 78, bx = f.w > 1 ? f.x + 48 : f.x;
    this.put([rect(left, low, right - left, 6.8)], craft(MIDNIGHT, { z: f.z + 2.2, thick: 1 })); yield; const DX = [2, -2, 1.5, -1, 1.5, -2, 0]; yield* this.pile(f, bx, high, bookW, Array.from({ length: n }, (_, i) => ({ h: high / n, look: BACKS[papers[(n - 1 - i) % papers.length]!]!, bands: [[4.5, 2.5], [9, 2.5]], w: 80, dx: DX[(n - 1 - i) % 7]!, sign })));
    if (f.w > 1) { const r = dice(21), m = Math.round(high / 3.7), h = high / m, w = bookW; let clay = 2; for (let i = 0; i < m; i++) { const y = low - (i + 1) * h, x = f.x - 48 - w / 2 + Math.sin(i / 5) * 1.6 + (r() - 0.5) * 3, more = r() < 0.12 ? 4 : 0, red = --clay < 0 && i < m - 1; if (red && r() < 0.65) clay = 2 + Math.floor(r() * 5); this.put([rect(x - (i % 2 ? more : 0), y - (i < m - 1 ? 0.9 : 0), w + more, h + 0.9)], { color: red ? CLAY : SHEETS[i % 3]!, z: f.z + 0.6 + (m - i) * 0.02, thick: 0.7, lift: ramp(x, y, x, y + h, 0.9, 1) }); if (i % 6 === 5) yield; } } yield;
  }
  /** a strip that runs on, folds over and runs back, and ends in an arrow that points to where it began */
  protected *arrow(f: Field): Generator<void> {
    const wide1 = f.w > 1, k = f.k * (f.w === 1 ? 0.78 : 1), w = 17.2 * k, pitch = f.h > f.w ? 40 : 22.6 * f.k * (f.w === 1 ? 0.88 : 1), n = 4, high = 3 * pitch + w, hw = 14.2 * k, l = f.x - (f.w * S) / 2, r = 1.15 * k, dl = (Math.PI * r) / Math.SQRT2, cx = l + (wide1 ? 10 : 7) * f.k + hw, y0 = f.y - high / 2 - 0.5, XR = l + f.w * S - (wide1 ? 10 : 7) * f.k - w - dl, XL = cx + w / 2 + (wide1 ? 7.5 : 3.5) * f.k + w + dl, x0 = l + (wide1 ? 10 : 7) * f.k, XA = cx - w / 2 + dl, hh = 15 * k, tip = y0 + w + 3.4 * k, thick = 0.8, Z = f.z + 0.7, sm = (t: number) => { t = cl(t); return t * t * t * (t * (6 * t - 15) + 10); };
    const zrow = (q: number, x: number) => (q === 0 ? Z + 3 * sm((x0 + 18 * k - x) / (18 * k)) : Z + 4 * r * (1 - sm(((q % 2 ? XR - x : x - XL) - 2) / Math.min(70 * k, (XR - XL) * 0.9)))), yh = tip + hh, YA = y0 + 3 * pitch, zarrow = (y: number) => Z + 2 * r * (1 - sm((YA - y) / (34 * k))) + 5.5 * sm((yh + 22 * k - y) / (hh + 22 * k));
    const way = (q: number): Point[] => {
      const o: Point[] = [], NR = 24, NB = 7; for (let i = 0; ; i++) {
        const g = i % 2 ? -1 : 1, y = y0 + i * pitch + q, a = i === 0 ? x0 : g < 0 ? XR + (w - q) : XL - (w - q), b = g > 0 ? XR + q : i < n - 1 ? XL - q : XA + q; for (let j = 0; j <= NR; j++) { const x = a + ((b - a) * j) / NR; o.push([x, y, zrow(i, x)]); } const z = zrow(i, b), over = (cxx: number, yb: number, side: number, up: number) => { for (let j = 1; j <= NB; j++) { const v = (Math.PI * j) / NB, e = (r * v) / Math.SQRT2, u = (r * Math.sin(v)) / Math.SQRT2; if (up) o.push([cxx + side * (-e + u), yb + e + u, z + 2 * r + r * (1 - Math.cos(v))]); else o.push([cxx + side * (e + u), yb + e - u, z + r * (1 - Math.cos(v))]); } };
        if (i === n - 1) { for (let j = 1; j <= NB; j++) { const v = (Math.PI * j) / NB, e = (r * v) / Math.SQRT2, u = (r * Math.sin(v)) / Math.SQRT2; o.push([b - e - u, y - e + u, z + r * (1 - Math.cos(v))]); } const ya = y - dl; for (let j = 1; j <= 20; j++) { const yy = ya + ((yh - ya) * j) / 20; o.push([XA - dl + q, yy, zarrow(yy)]); } return o; }
        over(b, y, g, 0); const cxx = b + g * dl, yb = y0 + (i + 1) * pitch - dl + (w - q), ya = y + dl; for (let j = 1; j <= 4; j++) o.push([cxx, ya + ((yb - ya) * j) / 4, z + 2 * r]); over(cxx, yb, g, 1); q = w - q;
      }
    };
    const light = craft('#FAF4E7', { fiber: 0, grain: 0.1 }), dark = craft('#E4D5B7', { fiber: 0, grain: 0.1 }); this.on.push(...bent(this.s, [0, 1, 2, 3, 4].map(j => way((w * j) / 4)), thick, light, dark, '#FFFDF6')); yield;
    this.on.push(...bent(this.s, Array.from({ length: 9 }, (_, j) => Array.from({ length: 13 }, (_, i): Point => [cx + hw * (j / 4 - 1) * (1 - (i / 12) * 0.999), yh - (hh * i) / 12, zarrow(yh - (hh * i) / 12) + 0.02])), thick, dark, light, '#FFFDF6')); yield;
  }
  /** the count on the legal pad: four strips and one across them */
  protected *tally(f: Field, b: Beat): Generator<void> {
    const l = f.x - (f.w * S) / 2, t = f.y - (f.h * HH) / 2, r = l + f.w * S + (f.c + f.w === 4 ? 40 : 0.6), line = (x: number, y: number, w: number, h: number, color: string) => this.put([rect(x, y, w, h)], { color, z: f.z + 0.03, thick: 0, grain: 0.06, var: 0.02 }); for (let y = t + 17.3; y < t + f.h * HH - 4; y += 33) line(f.c ? l - 0.8 : -40, y - 0.5, r - (f.c ? l - 0.8 : -40), 1, '#5DA9F0'); for (const x of [6.1, 9.4]) line(l + x - 0.48, t + 0.3, 0.95, f.h * HH - 0.6, '#E8391B'); yield;
    const large = f.k > 1 && (b.n ?? 5) < 20, k = large ? 1.85 : 1, across = large ? 1 : f.w, down = large ? 1 : f.h, rnd = dice(3), left = Math.max(1, Math.min(b.n ?? 5, 5 * across * down)); let n = left, seed = 0; const strip = (x: number, y: number, x0: number, y0: number, x1: number, y1: number, w: number) => { const a = Math.atan2(y1 - y0, x1 - x0), q = Math.hypot(x1 - x0, y1 - y0); return moved(moved([rect(-q / 2, -w / 2, q, w)], ((x0 + x1) / 2) * k, ((y0 + y1) / 2) * k, k, a / D), x, y, 1, -3); };
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
      const x = f.x + (i - (across - 1) / 2) * 92 + (across > 1 ? 4 : 0), y = f.y + (j - (down - 1) / 2) * HH, m = Math.min(5, n); n -= m; if (m <= 0) return; for (let q = 0; q < Math.min(4, m); q++) { const a = (rnd() - 0.5) * 0.09, L = 66 * (1 + (rnd() - 0.5) * 0.07), cx = (q - 1.5) * 15.2 + (rnd() - 0.5), cy = (rnd() - 0.5) * 3, one = strip(x, y, cx - (Math.sin(a) * L) / 2, cy - (Math.cos(a) * L) / 2, cx + (Math.sin(a) * L) / 2, cy + (Math.cos(a) * L) / 2, 7.6), e = bounds(one); this.put(one, craft(INK, { z: f.z + 0.2, thick: 1.1, edge: { w: 0.35, color: '#3A332C' }, lift: ramp(x, y, x, q % 2 ? e[1] : e[3], 1.2, 3), step: 9, seed: seed++ })); }
      yield; if (m === 5) { const one = strip(x, y, -35.8, 18.5, 35.8, -18.5, 8.2), e = bounds(one); this.put(one, craft(RED, { z: f.z + 2.6, thick: 1.1, edge: { w: 0.35 }, lift: ramp(x, y, e[2], e[1], 3.5, 2.4), step: 9 })); } yield;
    }
  }
  /** one ring of a paper chain at rest */
  private ring(f: Field, x: number, y: number, a: number, R: number, i: number, r: () => number) {
    const flat = i % 2 === 0, N = 40, q = R * (1 + (r() - 0.5) * 0.1), wide1 = 0.79 * R, thick = Math.min(1.4, 0.042 * R), tilt = ((flat ? 14 : 78) + (r() - 0.5) * 10) * D, C = Math.cos(tilt), Z = Math.sin(tilt), eu: Point = [Math.cos(a), Math.sin(a), 0], side: Point = [Math.sin(a), -Math.cos(a), 0], ev: Point = [side[0] * C, side[1] * C, Z], eq: Point = [-side[0] * Z, -side[1] * Z, C], v: number[] = [], n: number[] = [], t: number[] = [];
    for (let part = 0; part < 4; part++) for (let j = 0; j <= N; j++) for (const e of [0, 1]) { const w = (2 * Math.PI * j) / N, out1 = part < 2 ? part === 0 : e === 1, rad = out1 ? q : q - thick, up = part < 2 ? e * 2 - 1 : part === 2 ? 1 : -1, u = rad * 1.28 * Math.cos(w), g = rad * 0.86 * Math.sin(w), nu = Math.cos(w) / 1.28, ng = Math.sin(w) / 0.86, l = (part ? -1 : 1) / Math.hypot(nu, ng); for (let d = 0; d < 3; d++) { v.push([x, y, 0][d]! + u * eu[d]! + g * ev[d]! + ((up * wide1) / 2) * eq[d]!); n.push(part < 2 ? (nu * eu[d]! + ng * ev[d]!) * l : up * eq[d]!); } }
    for (let part = 0; part < 4; part++) for (let j = 0; j < N; j++) { const o = part * 2 * (N + 1) + j * 2; t.push(o, o + 2, o + 3, o, o + 3, o + 1); } let low = 1e9; for (let d = 2; d < v.length; d += 3) low = Math.min(low, v[d]!); for (let d = 2; d < v.length; d += 3) v[d] = (v[d]! - low) * 0.42 + f.z + 0.4;
    return this.s.body(v, n, t, { color: ['#1F8A5B', '#FFC93C', WHITE, '#2C5BE0', '#8CCBFF'][i % 5]!, dark: 0.65 });
  }
  /** a part of their chain: at the edge of the page it comes from outside, and it never has more rings than they had days */
  protected *chain(f: Field, b: Beat): Generator<void> {
    const n = b.n ?? 5, r = dice(9), big = f.k > 1 && n > 8, down = f.h > f.w, L = down ? f.h * HH : f.w * S, w = 2 * 1.28, step = 1.4, right = f.c + f.w === 4 && f.c > 0, open = !down && (f.c === 0 || right), P: { x: number; y: number; a: number }[] = []; let R = 28.5;
    if (big) { // two rows and a turn
      R = 31; const m = 46, y0 = f.y - m, x0 = f.x - f.w * S * 0.5 - (open ? 46 : -46), x1 = f.x + f.w * S * 0.5 - 88, one = x1 - x0, all = 2 * one + Math.PI * m, k = Math.min(n, Math.floor(all / (step * R)) + 1), gap = all / Math.max(1, k - 1), e = Math.min(gap, step * R), from = open ? 0 : (all - e * (k - 1)) / 2, at = (q: number): [number, number, number] => (q < one ? [x0 + q, y0, 0] : q < one + Math.PI * m ? [x1 + m * Math.sin((q - one) / m), f.y - m * Math.cos((q - one) / m), (q - one) / m] : [x1 - (q - one - Math.PI * m), f.y + m, Math.PI]); for (let i = 0; i < k; i++) { const [x, y, a] = at(from + i * e); P.push({ x, y, a }); }
    } else {
      const fits = Math.max(2, Math.floor((L - 14 - w * R) / (step * R) + 1.35)), inn = !open || n < fits + 2, k = inn ? Math.min(n, fits) : 0; if (inn) { R = Math.min(R, (L - 14) / (w + step * (k - 1))); if (k < fits) R = Math.min(f.k > 1 ? 52 : 34, (L - 14) / (w + step * (k - 1))); for (let i = 0; i < k; i++) { const q = (i - (k - 1) / 2) * step * R, y = 5 * Math.sin(i * 1.3); P.push(down ? { x: f.x + y, y: f.y + q, a: Math.PI / 2 - 0.12 * Math.cos(i * 1.3) } : { x: f.x + q, y: f.y + y, a: 0.12 * Math.cos(i * 1.3) }); } }
      else { const x0 = -39; for (let i = 0; x0 + i * step * R < L - 20; i++) { const q = x0 + i * step * R, y = 7.5 * Math.sin(((q + 10) / 201) * 2 * Math.PI * 0.98), a = Math.atan((7.5 * 2 * Math.PI * 0.98) / 201 * Math.cos(((q + 10) / 201) * 2 * Math.PI * 0.98)); P.push({ x: right ? f.x + L / 2 - q : f.x - L / 2 + q, y: f.y + y, a: right ? Math.PI - a : a }); } }
    }
    for (const [i, q] of P.entries()) { const o = this.ring(f, q.x, q.y, q.a, R, i, r); this.on.push(o); if (q.x < -12 || q.x > 414) this.loose.push(o); yield; }
  }
  /** three short messages, each begun with the mark of their language */
  protected *sheets(f: Field): Generator<void> {
    const k = f.k > 1 ? 1.9 : 1, wide1 = f.w > f.h, tall = f.h > f.w, mark = [...(this.story.marks ?? '“”')][0] ?? '“', sm = smooth, at = (wide1 ? [[-54, -8, -4], [0, 3, 3], [54, -2, -2.6]] : tall ? [[-5, -52, 2.2], [6, 0, -3.6], [-4, 52, 2.6]] : [[-5, -22, 2.2], [7, 2, -3.6], [-4, 25.5, 2.6]]) as Point[];
    const LOOK: [string, string, string, string, number, number, number[] | null][] = [['#EE4526', '#FF8A6A', '#FF8F73', WHITE, 70, 50, [1, 0, 17, 4.4, 166, -45]], ['#FFFAF0', '#EFE4CF', '#FFFFFF', INK, 69, 46, null], ['#FFCF46', '#FFE8A6', '#FFE9AE', INK, 72, 42, [1, 1, 18, 4.6, 164, 45]]];
    for (const [i, [front, back, edge, inkOf, w0, l0, curl]] of LOOK.entries()) {
      const w = w0 * k, l = l0 * k * (tall ? 1.2 : wide1 ? 1.35 : 1), [dx, dy, turn] = at[i]!, cx = f.x + dx * k, cy = f.y + dy * k, C = Math.cos(turn * D), Z = Math.sin(turn * D), up = (u: number, v: number) => (i === 0 ? 1 + 3 * sm((u - 0.72) / 0.28) * (1 - v) : i === 1 ? 2.4 + 3.4 * (wide1 || tall ? 0.6 : 1) * (1 - sm((v - 0.45) / 0.5)) : 4 + 4.5 * (wide1 || tall ? 0.6 : 1) * (1 - sm((v - 0.4) / 0.5))) + 0.5 * Math.sin(u * 5 + i * 2) * Math.cos(v * 3 + i);
      const lines = (m: number, fine: number) => { const o = [0]; while (o.at(-1)! < m) { const q = o.at(-1)!, d = Math.abs(fine - q); o.push(Math.min(m, q + (curl && d < 27 * k ? 1.7 * k : 5 * k))); } return o; }, U = lines(w, curl ? curl[0]! * w : 0), V = lines(l, curl ? curl[1]! * l : 0);
      const A = V.map(y0 => U.map((x0): Point => { let x = x0, y = y0, z = f.z + up(x / w, y / l); if (curl) { const [pu, pv, ln, rd, th, di] = curl as [number, number, number, number, number, number], a = Math.cos(di * D), b = Math.sin(di * D), q = (x - pu * w) * a + (y - pv * l) * b + ln * k; if (q > 0) { const m = th * D, rr = rd * k, g = Math.min(q / rr, m), e = Math.max(0, q - rr * m), to = rr * Math.sin(g) + e * Math.cos(g); x += (to - q) * a; y += (to - q) * b; z += rr * (1 - Math.cos(g)) + e * Math.sin(g); } } const X0 = x - w / 2, Y1 = y - l / 2; return [cx + X0 * C - Y1 * Z, cy + X0 * Z + Y1 * C, z]; }));
      this.on.push(...bent(this.s, A, 0.8, craft(front, { fiber: 0.13 }), { color: back }, edge)); yield; const size = 48 * k, one = row(mark, { size }), e = bounds(one.flatMap(q => q.shape)), lay = (x: number, y: number) => { const a = x - cx, b = y - cy; return up(cl((a * C + b * Z + w / 2) / w), cl((-a * Z + b * C + l / 2) / l)); }; for (const q of one) this.put(moved(moved(q.shape, 7 * k - e[0] - w / 2, 7 * k - e[1] - l / 2), cx, cy, 1, turn), { color: inkOf, z: f.z + 0.46, thick: 0.5, lift: lay, step: 4 }); yield;
    }
  }
  /** a word of their praise, folded from gold paper */
  protected *fold(f: Field): Generator<void> {
    const BRIGHT = '#FFD658', DEEP = '#FF9A1E', sun: Point = [Math.cos(128 * D) * Math.cos(35 * D), Math.sin(128 * D) * Math.cos(35 * D), Math.sin(35 * D)], slope = 0.68, l1 = Math.hypot(slope, 1), { lines, tall } = this.set('praise', f.w, f.h); for (const l of lines) for (const [i, q] of row(seenAs(l.t), { size: l.size, track: -0.012, air: Math.min(1.6, 0.04 * l.size), by: 'middle', x: f.x }).entries()) {
      const k = Math.min(l.size / 48, 1.9), r = dice(i * 3 + 7), v: number[] = [], n: number[] = [], t: number[] = [], rim: number[] = [], z = f.z + 2.2, lv: number[] = [], ln: number[] = [], lt: number[] = [], w = 0.3 * k; yield; for (const g of cut(q.shape.map(o => Array.from(o, (v, j) => (j % 2 ? f.y + l.y + v * tall : v)))).parts) {
        const { R, faces } = roof(g.map(o => facets(o, k)), 1.6 * k); this.put(R.map(o => o.flatMap(([x, y]) => [x, -y])), { color: mix(DEEP, BRIGHT, 0.5), z: f.z + 1, thick: 1.1, edge: { w: 0.15, color: '#E9B94A' } }); const tone = new Map<string, number>();
        for (const { n: [nx, ny], P, C, R: H, F } of faces) { const key = `${nx.toFixed(3)} ${ny.toFixed(3)}`; let e = tone.get(key); if (e === undefined) tone.set(key, e = (r() - 0.5) * 0.09); const lit = cl((((-slope * nx * sun[0] - slope * ny * sun[1] + sun[2]) / l1) - 0.12) / 0.6), dark = cl((1 - lit) * 0.8 + e), from = rim.length, m = P.length; P.forEach((a, j) => { const c = C[j]!, h = H[j]!; for (const [x, y, up] of [[a[0], a[1], 0], [c[0], c[1], h * slope], [c[0] + 0.5 * nx, c[1] + 0.5 * ny, h * slope + 0.5 * slope * (1 - 2 * F[j]!) - 0.12]] as const) { v.push(x, -y, z + up); n.push((-slope * nx) / l1, (slope * ny) / l1, 1 / l1); rim.push(dark); } }); for (let j = 0; j < m - 1; j++) for (const u of [0, 1]) { const a = from + j * 3 + u; t.push(a, a + 3, a + 4, a, a + 4, a + 1); }
          // the folds and the cut edge are worn: thin lighter lines, stronger where the paper is folded sharply
          for (const top of [false, true]) { const s0 = lv.length / 3; P.forEach((a, j) => { const h = H[j]!, sharp = top ? cl((F[j]! - 0.06) / 0.3) : 1, q = Math.min(w * (top ? sharp : 0.8), h * 0.3); for (const u of [0, 1]) { const d = top ? h - q * u : q * u; lv.push(a[0] + (C[j]![0] - a[0]) * (d / (h || 1)), -(a[1] + (C[j]![1] - a[1]) * (d / (h || 1))), z + d * slope + 0.05); ln.push((-slope * nx) / l1, (slope * ny) / l1, 1 / l1); } }); for (let j = 0; j < m - 1; j++) { const a = s0 + j * 2; lt.push(a, a + 2, a + 3, a, a + 3, a + 1); } } }
      } if (t.length) this.on.push(this.s.body(v, n, t, craft(BRIGHT, { edge: { w: 0, color: DEEP }, fiber: 0 }), undefined, rim), this.s.body(lv, ln, lt, { color: '#FFE2A2', grain: 0.05 })); yield;
    }
  }

  protected move(t: number) {
    this.star.forEach((q, i) => { const at = i * 0.073; if (t <= at) { q.hide(); return; } const k = 1 - out(p(t, at, 0.74) ** 1.25, 3); q.set({ h: 90 * k, rot: 75 * k, scl: 1 / (1 - 0.975 * k) }); }); slide(this.head, t, 0.45, 0.5, { y: -320, h: 40 });
    // dealt from a hand below the page
    for (const { f, all, late, at, up } of this.cards) { const q = p(t, at, 0.5), k = 1 - out(q, 3), h = (35 + up + 90 * k) * (1 - smooth(p(t, at + 0.25, 0.25))), way = { x: (290 - f.x) * k, y: (990 - f.y) * k, h, rot: 150 * k, scl: near(h, 600) }; for (const o of all) { if (t < at) o.hide(); else { o.cz = f.z; o.set(way); } } if (q < 1) for (const o of late) o.hide(); }
    const swing = (q: Piece, at: number, dur: number, h: number, a: number) => { if (t < at) { q.hide(); return; } const k = 1 - out(p(t, at, dur), 3); q.set({ h: h * k, rot: a * k }); }, n = this.name.length, m = this.say.length;
    this.name.forEach((q, i) => swing(q, this.end1 - 0.01 + i * Math.min(0.032, 0.32 / n), 0.52, 45, 72)); this.say.forEach((q, i) => swing(q, this.end1 + 0.52 + i * Math.min(0.012, 0.36 / m), 0.45, 35, 26));
  }
}
