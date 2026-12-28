import { people, SIDE } from './person';

export type Picture = ImageBitmap | HTMLCanvasElement | HTMLImageElement;
export type Rgb = [number, number, number];
/** One small square of the photo: its color, its light (0 to 1, as WCAG counts it), its darkest and its lightest points, and how busy it is (difference between neighbors, 0 to 255). */
export interface Cell { r: number; g: number; b: number; low: number; high: number; busy: number }
/** a person's head, as parts of the photo */
export interface Head { x: number; y: number; w: number; h: number }
/** what was seen in a photo */
export interface Sight { /** width divided by height */ shape: number; cols: number; rows: number; cells: Cell[]; /** how much person there is above and left of each point, for quick sums */ sum: Uint32Array; /** how much of the photo is people */ part: number; heads: Head[]; /** its strongest colors, the strongest first */ colors: Rgb[] }

const WIDE = 416, STEP = 8, SURE = 0.35;   // the photo is looked at this wide, in squares of 8 pixels; so sure is the network that a person is there
const line = Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export const light = (r: number, g: number, b: number) => 0.2126 * line[Math.round(r)]! + 0.7152 * line[Math.round(g)]! + 0.0722 * line[Math.round(b)]!;
export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const slate = document.createElement('canvas'), pen = slate.getContext('2d', { willReadFrequently: true })!;
/** a part of a picture in a small size, as pixels */
function small(im: Picture, sx: number, sy: number, sw: number, sh: number, w: number, h: number): Uint8ClampedArray {
  // halved step by step, so that no line gets lost
  let from: CanvasImageSource = im, [x, y, a, b] = [sx, sy, sw, sh]; if (sw > w * 2.2) { const k = document.createElement('canvas'); k.width = w * 2; k.height = h * 2; const g = k.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(im, sx, sy, sw, sh, 0, 0, w * 2, h * 2); from = k; [x, y, a, b] = [0, 0, w * 2, h * 2]; }
  slate.width = w; slate.height = h; pen.imageSmoothingQuality = 'high'; pen.fillStyle = '#fff'; pen.fillRect(0, 0, w, h); pen.drawImage(from, x, y, a, b, 0, 0, w, h); return pen.getImageData(0, 0, w, h).data;
}

interface Finder { detect(im: CanvasImageSource): Promise<{ boundingBox: DOMRectReadOnly }[]> }
/** the browser's own way to find faces, where it has one */
const finder = (() => { const F = (globalThis as { FaceDetector?: new () => Finder }).FaceDetector; try { return F ? new F() : null; } catch { return null; } })();

const total = (m: Uint8Array) => { const s = new Uint32Array((SIDE + 1) ** 2); for (let y = 0; y < SIDE; y++) for (let x = 0, r = 0; x < SIDE; x++) { r += m[y * SIDE + x]!; s[(y + 1) * (SIDE + 1) + x + 1] = s[y * (SIDE + 1) + x + 1]! + r; } return s; };
/** how many of the 65,536 points of the photo between these edges (parts of the photo) belong to a person */
export function there(s: Sight, x0: number, y0: number, x1: number, y1: number): number {
  const c = (v: number) => Math.max(0, Math.min(SIDE, v)), a = c(Math.floor(x0 * SIDE)), b = c(Math.floor(y0 * SIDE)), d = c(Math.ceil(x1 * SIDE)), e = c(Math.ceil(y1 * SIDE)), n = SIDE + 1; return a >= d || b >= e ? 0 : s.sum[e * n + d]! - s.sum[b * n + d]! - s.sum[e * n + a]! + s.sum[b * n + a]!;
}

export async function see(im: Picture, W: number, H: number): Promise<Sight> {
  const cw = WIDE, ch = Math.round((WIDE * H) / W / STEP) * STEP, px = small(im, 0, 0, W, H, cw, ch), cols = cw / STEP, rows = ch / STEP, cells: Cell[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let r = 0, g = 0, b = 0, d = 0; const lum: number[] = [];
    for (let y = j * STEP; y < (j + 1) * STEP; y++) for (let x = i * STEP; x < (i + 1) * STEP; x++) { const p = (y * cw + x) * 4, R = px[p]!, G = px[p + 1]!, B = px[p + 2]!; r += R; g += G; b += B; lum.push(light(R, G, B)); const q = x + 1 < cw ? p + 4 : p - 4, v = y + 1 < ch ? p + cw * 4 : p - cw * 4, l = 0.3 * R + 0.59 * G + 0.11 * B; d += Math.abs(l - 0.3 * px[q]! - 0.59 * px[q + 1]! - 0.11 * px[q + 2]!) + Math.abs(l - 0.3 * px[v]! - 0.59 * px[v + 1]! - 0.11 * px[v + 2]!); }
    lum.sort((a, c) => a - c); const n = STEP * STEP; cells.push({ r: r / n, g: g / n, b: b / n, low: lum[Math.floor(n * 0.06)]!, high: lum[Math.floor(n * 0.94)]!, busy: d / n / 2 });
  }
  const sure = await people(small(im, 0, 0, W, H, SIDE, SIDE)), mask = Uint8Array.from(sure, v => (v > SURE ? 1 : 0)), heads = headsOf(mask);
  if (finder) for (const { boundingBox: f } of await finder.detect(im).catch(() => [])) { const h = { x: f.x / W, y: f.y / H, w: f.width / W, h: f.height / H }; mark(mask, h); if (!heads.some(o => o.x < h.x + h.w && h.x < o.x + o.w && o.y < h.y + h.h && h.y < o.y + o.h)) heads.push(h); }
  const sum = total(mask); return { shape: W / H, cols, rows, cells, sum, part: sum.at(-1)! / SIDE / SIDE, heads, colors: strong(cells) };
}
const mark = (m: Uint8Array, h: Head) => { for (let y = Math.max(0, Math.floor(h.y * SIDE)); y < Math.min(SIDE, (h.y + h.h) * SIDE); y++) for (let x = Math.max(0, Math.floor(h.x * SIDE)); x < Math.min(SIDE, (h.x + h.w) * SIDE); x++) m[y * SIDE + x] = 1; };

/** Looks once more, and larger, at the part where the type is to stand (parts of the photo): somebody small in the background is only seen from near. True when somebody new was found there; the sight then knows them. */
export async function again(im: Picture, W: number, H: number, s: Sight, x0: number, y0: number, x1: number, y1: number): Promise<boolean> {
  const n = SIDE + 1, part = small(im, x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H, SIDE, SIDE); let found = 0;
  // in the dark a person is only found when the picture is made lighter
  const steps = new Uint32Array(256); for (let i = 0; i < part.length; i += 4) steps[Math.max(part[i]!, part[i + 1]!, part[i + 2]!)]!++; let half = 0, under = 0; while (half < 255 && (under += steps[half]!) < (SIDE * SIDE) / 2) half++; const gain = Math.min(9, 80 / Math.max(1, half)); if (gain > 1.6) for (let i = 0; i < part.length; i++) if (i % 4 < 3) part[i] = part[i]! * gain;
  const sure = await people(part);
  const mask = new Uint8Array(SIDE * SIDE); for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) mask[y * SIDE + x] = s.sum[(y + 1) * n + x + 1]! - s.sum[y * n + x + 1]! - s.sum[(y + 1) * n + x]! + s.sum[y * n + x]!;
  // what is found in the dark has no sharp end: it counts a little larger
  const more = gain > 1.6 ? 6 : 0, least = more ? 0.4 : 0.6; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) if (sure[y * SIDE + x]! > least) { const v0 = Math.floor((y0 + ((y + 0.5) / SIDE) * (y1 - y0)) * SIDE), u0 = Math.floor((x0 + ((x + 0.5) / SIDE) * (x1 - x0)) * SIDE); for (let v = Math.max(0, v0 - more); v <= Math.min(SIDE - 1, v0 + more); v++) for (let u = Math.max(0, u0 - more); u <= Math.min(SIDE - 1, u0 + more); u++) if (!mask[v * SIDE + u]) { mask[v * SIDE + u] = 1; found++; } }
  if (found > 24) s.sum = total(mask); return found > 24;
}

/** The heads: the upper end of every person that was found. People who touch each other count as one. */
function headsOf(m: Uint8Array): Head[] {
  const S = SIDE / 4, a = new Uint8Array(S * S), heads: Head[] = []; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let n = 0; for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) n += m[(y * 4 + v) * SIDE + x * 4 + u]!; a[y * S + x] = n > 8 ? 1 : 0; }
  for (let i = 0; i < S * S; i++) {
    if (a[i] !== 1) continue; const all = [i]; a[i] = 2; for (let k = 0; k < all.length; k++) { const p = all[k]!, x = p % S, y = (p - x) / S; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) if (u >= 0 && v >= 0 && u < S && v < S && a[v * S + u] === 1) { a[v * S + u] = 2; all.push(v * S + u); } }
    if (all.length < S * S * 0.004) continue; const ys = all.map(p => Math.floor(p / S)), y0 = Math.min(...ys), y1 = Math.max(...ys) + 1, high = Math.max(2, (y1 - y0) * 0.4), xs = all.filter(p => Math.floor(p / S) < y0 + high).map(p => p % S).sort((p, q) => p - q), x0 = xs[Math.floor(xs.length * 0.03)]!, x1 = xs[Math.floor(xs.length * 0.97)]! + 1; heads.push({ x: x0 / S, y: y0 / S, w: (x1 - x0) / S, h: high / S });
  }
  return heads.sort((p, q) => q.w * q.h - p.w * p.h);
}

/** The colors that a plain field may have: the hues of the photo, the one that is seen most and strongest first, each as a light and strong color. A photo without colors has none. */
function strong(cells: Cell[]): Rgb[] {
  const bins = Array.from({ length: 18 }, () => ({ v: 0, n: 0, x: 0, y: 0, s: 0, l: 0 }));
  for (const c of cells) { const max = Math.max(c.r, c.g, c.b), d = max - Math.min(c.r, c.g, c.b), sat = max ? d / max : 0; if (sat < 0.16 || max < 40) continue; const h = (max === c.r ? ((c.g - c.b) / d + 6) % 6 : max === c.g ? (c.b - c.r) / d + 2 : (c.r - c.g) / d + 4) * 60, w = (d / 255) ** 1.5, b = bins[Math.floor(h / 20) % 18]!; b.v += w; b.n++; b.x += Math.cos((h * Math.PI) / 180) * w; b.y += Math.sin((h * Math.PI) / 180) * w; b.s += sat * w; b.l += (max / 255) * w; }
  // skin, wood and brick are in most photos: another hue is the better field
  const worth = (b: (typeof bins)[number]) => { const h = (((Math.atan2(b.y, b.x) * 180) / Math.PI) + 360) % 360; return (b.v / b.n ** 0.45) * (h < 48 && b.s / b.v < 0.6 ? 0.4 : 1); };
  return bins.filter(b => b.n > cells.length * 0.006).sort((a, b) => worth(b) - worth(a)).map(b => { const h = (((Math.atan2(b.y, b.x) * 180) / Math.PI) + 360) % 360, warm = h < 55 || h > 320, sat = Math.min(0.86, Math.max(warm ? 0.66 : 0.7, (b.s / b.v) * 1.1)), v = Math.min(0.95, Math.max(warm ? 0.92 : 0.82, b.l / b.v)), f = (n: number) => { const k = (n + h / 60) % 6; return 255 * v * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1))); }; return [f(5), f(3), f(1)] as Rgb; });
}
