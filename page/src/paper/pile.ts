import { cl, smooth } from '../fit';
import { bounds, wave, type Shape } from './shape';

/** One slip of a pile: its middle, how it is turned (radians), how long and how wide; its height along its length (a curve of the fourth degree, u = -1 to 1), its lean across, how much each end curls up, how its corners are cut. */
export interface Slip { x: number; y: number; a: number; L: number; B: number; p: number[]; r: number; e: [number, number]; j: number[]; color: number; form: number }
/** the height of a slip at u (along it, from its middle), v (across), in points above the table */
export const high = (s: Slip, u: number, v: number) => { const q = u / (s.L / 2), [a, b, c, d, e] = s.p as [number, number, number, number, number]; return (((a * q + b) * q + c) * q + d) * q + e + s.r * v + (u < 0 ? s.e[0] : s.e[1]) * Math.abs(q) ** 2.6; };

const M = 60, W = 402 + 2 * M, H = 812 + 2 * M, G = 2, w = W / G, h = H / G;
/** how far every place of the page is from what is drawn, in points, on a grid of 2 points */
function away(shapes: Shape, extra?: (g: CanvasRenderingContext2D) => void): Float32Array {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; g.scale(1 / G, 1 / G); g.translate(M, M); g.beginPath(); for (const r of shapes) { for (let i = 0; i < r.length; i += 2) if (i) g.lineTo(r[i]!, r[i + 1]!); else g.moveTo(r[0]!, r[1]!); g.closePath(); } g.fill('evenodd'); extra?.(g);
  const d = g.getImageData(0, 0, w, h).data, f = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float32Array(n + 1), q = new Float32Array(n); for (let i = 0; i < f.length; i++) f[i] = d[i * 4 + 3]! > 127 ? 0 : 1e9;
  const one = (at: number, step: number, m: number) => { let k = 0; for (let i = 0; i < m; i++) q[i] = f[at + i * step]!; v[0] = 0; z[0] = -1e18; z[1] = 1e18; for (let i = 1; i < m; i++) { let s = 0; do { const o = v[k]!; s = (q[i]! + i * i - q[o]! - o * o) / (2 * i - 2 * o); } while (s <= z[k]! && --k >= 0); k++; v[k] = i; z[k] = s; z[k + 1] = 1e18; } k = 0; for (let i = 0; i < m; i++) { while (z[k + 1]! < i) k++; const o = v[k]!; f[at + i * step] = (i - o) * (i - o) + q[o]!; } };
  for (let x = 0; x < w; x++) one(x, w, h); for (let y = 0; y < h; y++) one(y * w, 1, w); for (let i = 0; i < f.length; i++) f[i] = Math.sqrt(f[i]!) * G; return f;
}
const US = Array.from({ length: 13 }, (_, i) => i / 6 - 1), VS = [-0.5, -0.25, 0, 0.25, 0.5];
/** the smooth curve of the fourth degree through thirteen heights (least squares) */
const CURVE = (() => {
  const V = US.map(u => [u ** 4, u ** 3, u * u, u, 1]), A = [0, 1, 2, 3, 4].map(i => [...[0, 1, 2, 3, 4].map(j => V.reduce((s, r) => s + r[i]! * r[j]!, 0)), ...US.map((_, k) => V[k]![i]!)]);
  for (let i = 0; i < 5; i++) { let m = i; for (let k = i; k < 5; k++) if (Math.abs(A[k]![i]!) > Math.abs(A[m]![i]!)) m = k; [A[i], A[m]] = [A[m]!, A[i]!]; const d = A[i]![i]!; A[i] = A[i]!.map(v => v / d); for (let k = 0; k < 5; k++) if (k !== i) { const f = A[k]![i]!; A[k] = A[k]!.map((v, q) => v - f * A[i]![q]!); } } return A.map(r => r.slice(5));
})();

/** The pile: every slip falls on what already lies there, bends over it and comes to rest. It lies around the words, thin at its upper edge and behind the number.
 *  words = the sentence, last = its last word (it lies in a bay of the pile), num = the number, long = the length of each slip in the order in which they fall, k = how large the slips are, color(near) = a paper for a slip that lies so near to the number (0 to 1) */
export function* pile({ words, last, num, long, k, color, rnd }: { words: Shape; last: Shape; num: Shape; long: number[]; k: number; color: (near: number) => number; rnd: () => number }): Generator<void, { slips: Slip[]; top: number }> {
  const normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()), uni = (a: number, b: number) => a + (b - a) * rnd(), n = long.length, B0 = 17 * k, b = bounds(last), nb = bounds(num), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  const dw = away([...words, ...last]); yield; const cove = away([], g => { g.beginPath(); g.roundRect(b[0] - 14, b[1] - 14, b[2] - b[0] + 28, b[3] - b[1] + 28, 24); g.fill(); g.beginPath(); g.ellipse(cx + 1, cy + 3, Math.max(80, (b[2] - b[0]) * 0.62), 30, 0, 0, 7); g.fill(); }); yield; const dn = away(num); yield;
  const hull = away([], g => { g.beginPath(); g.roundRect(nb[0] - 9, nb[1] - 9, nb[2] - nb[0] + 18, nb[3] - nb[1] + 18, 9); g.fill(); }); yield;
  const EX = [-60, 0, 34, 62, 92, 130, 201, 268, 306, 338, 368, 402, 462], EY = [100, 108, 124, 146, 168, 177, 180, 178, 169, 148, 124, 100, 92], edge = (x: number) => { let i = 1; while (i < 12 && x > EX[i]!) i++; const q = (x - EX[i - 1]!) / (EX[i]! - EX[i - 1]!); return EY[i - 1]! + (EY[i]! - EY[i - 1]!) * q; }, T = new Float32Array(w * h), bad = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { if (y % 24 === 23) yield; for (let x = 0; x < w; x++) { const i = y * w + x, X = x * G - M + 1, Y = y * G - M + 1, sky = Y - edge(X), wob = wave(X / 38, Y / 38, 3) * 3.6; T[i] = cl(smooth((sky + wob * 5 + 7) / 31) * smooth((cove[i]! + wob * 7) / 40) * (1 + 0.6 * wave(X / 100, Y / 100, 5)) * (1 - 0.42 * (1 - smooth((dn[i]! - 5) / 18))), 0, 2); bad[i] = +(dw[i]! < 13 || cove[i]! < 1.5 || sky < -30); } } yield;
  const Z = new Float32Array(W * H), slips: Slip[] = [], KAP = 0.01 / k, TH = 0.6, sp = new Float64Array(13), env = new Float64Array(13);
  const cell = (x: number, y: number) => Math.max(0, Math.min(h - 1, ((y + M) / G) | 0)) * w + Math.max(0, Math.min(w - 1, ((x + M) / G) | 0)), tall = (x: number, y: number) => Z[Math.max(0, Math.min(H - 1, (y + M) | 0)) * W + Math.max(0, Math.min(W - 1, (x + M) | 0))]!;
  for (let i = 0; i < n; i++) {
    const top = i >= n * 0.73, L = long[i]! * uni(0.97, 1.06), B = B0 * uni(0.94, 1.05); let best = Infinity, x = 201, y = 600, a = 0;
    for (let turn = 0; turn < 8 && best === Infinity; turn++) for (let c = 0; c < 40; c++) {
      const X = uni(2, 400), Y = uni(20, 824), A = rnd() < 0.8 ? normal() * 0.7 : uni(-Math.PI, Math.PI), t = T[cell(X, Y)]!, r1 = rnd(), r2 = uni(0.75, 1.3); if (r1 >= t * 2.2 && turn < 6) continue; const C = Math.cos(A), S = Math.sin(A); let ok = true, sum = 0;
      for (let u = -2; u <= 2 && ok; u++) for (let v = -1; v <= 1; v++) { const U = (u * L) / 4, V = (v * B) / 2, px = X + U * C - V * S, py = Y + U * S + V * C; if (bad[cell(px, py)]) { ok = false; break; } sum += tall(px, py); } if (!ok) continue;
      const s = ((sum / 15 + 1) / (t + 0.04)) * r2; if (s < best) { best = s; x = X; y = Y; a = A; }
    }
    const C = Math.cos(a), S = Math.sin(a), near = cl(1 - hull[cell(x, y)]! / 40), r = cl(normal() * (top ? 0.13 : 0.05), -0.3, 0.3) * (1 - 0.6 * near), e: [number, number] = [0, 0]; for (const q of [0, 1] as const) e[q] = Math.abs(normal()) * (top ? 2.6 : 0.5) * (1 - 0.7 * near) * k; if (top && near < 0.3 && rnd() < 0.16) e[rnd() < 0.5 ? 0 : 1] += uni(4, 8) * k;
    // what lies under it, from end to end; then the smoothest bend that stays above all of it
    for (let q = 0; q < 13; q++) { sp[q] = -1e9; for (const f of VS) { const U = (US[q]! * L) / 2, V = f * B; sp[q] = Math.max(sp[q]!, tall(x + U * C - V * S, y + U * S + V * C) - r * V); } }
    for (let q = 0; q < 13; q++) { env[q] = -1e9; for (let o = 0; o < 13; o++) env[q] = Math.max(env[q]!, sp[o]! - KAP * (((US[q]! - US[o]!) * L) / 2) ** 2); } const p = CURVE.map(c => c.reduce((s, v, q) => s + v * env[q]!, 0)); let up = 0; for (let q = 0; q < 13; q++) { const u = US[q]!; up = Math.max(up, sp[q]! - ((((p[0]! * u + p[1]!) * u + p[2]!) * u + p[3]!) * u + p[4]!)); } p[4]! += up + 0.12;
    const s: Slip = { x, y, a, L, B, p, r, e, j: Array.from({ length: 8 }, (_, q) => uni(-1, 1) * (q % 2 ? 0.9 : 1.1)), color: color(near), form: 0 }; slips.push(s);
    const R = Math.hypot(L, B) / 2 + 1, y0 = Math.max(0, Math.floor(y + M - R)), y1 = Math.min(H, Math.ceil(y + M + R)), x0 = Math.max(0, Math.floor(x + M - R)), x1 = Math.min(W, Math.ceil(x + M + R)); for (let Y = y0; Y < y1; Y++) for (let X = x0; X < x1; X++) { const dx = X - M + 0.5 - x, dy = Y - M + 0.5 - y, u = dx * C + dy * S, v = dy * C - dx * S; if (Math.abs(u) > L / 2 + 0.4 || Math.abs(v) > B / 2 + 0.4) continue; const z = high(s, u, v) + TH; if (z > Z[Y * W + X]!) Z[Y * W + X] = z; }
    if (i % 10 === 9) yield;
  }
  // how high the pile is under the number, but for its very highest tips
  const under: number[] = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dn[y * w + x]! < 3) under.push(tall(x * G - M + 1, y * G - M + 1)); under.sort((a, c) => a - c); return { slips, top: under[Math.floor(under.length * 0.995)] ?? 0 };
}
