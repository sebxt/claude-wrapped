import { at, bytes } from '../files';

/** Where people stand in a picture. The network is "Selfie Segmentation" of Google's MediaPipe (Apache 2.0), here with 8 bit weights and its own small reader: it runs in the page, and no picture leaves it. */
export const SIDE = 256;
interface Net { steps: number[][]; f: Float32Array; q: Int8Array }
interface Sheet { h: number; w: number; c: number; d: Float32Array<ArrayBuffer> }
let net: Promise<Net> | null = null;
export const load = () => (net ??= bytes(at('photos/person.bin')).then(b => b.arrayBuffer()).then(a => {
  const [j, f] = new Uint32Array(a, 0, 2) as unknown as [number, number];
  return { steps: JSON.parse(new TextDecoder().decode(new Uint8Array(a, 8, j))) as number[][], f: new Float32Array(a, 8 + j, f / 4), q: new Int8Array(a, 8 + j + f) };
}));

/** gives the page time to draw */
export const breathe = () => new Promise<void>(yes => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); yes(); }; c.port2.postMessage(0); });

const sheet = (h: number, w: number, c: number): Sheet => ({ h, w, c, d: new Float32Array(h * w * c) });
/** how many rows are added above, when the picture keeps its size through a step */
const before = (n: number, k: number, s: number) => Math.max((Math.ceil(n / s) - 1) * s + k - n, 0) >> 1;

/** every pixel on its own: all colors in, all colors out */
function point(a: Sheet, n: number, w: Float32Array, b: Float32Array): Sheet {
  const o = sheet(a.h, a.w, n), c = a.c, x = a.d, y = o.d, all = a.h * a.w;
  for (let i = 0, p = 0, q = 0; i < all; i++, p += c, q += n) {
    for (let k = 0, r = 0; k < n; k++) { let v = b[k]!, j = 0; for (; j + 3 < c; j += 4, r += 4) v += x[p + j]! * w[r]! + x[p + j + 1]! * w[r + 1]! + x[p + j + 2]! * w[r + 2]! + x[p + j + 3]! * w[r + 3]!; for (; j < c; j++, r++) v += x[p + j]! * w[r]!; y[q + k] = v; }
  }
  return o;
}
/** a window over all colors */
function full(a: Sheet, n: number, k: number, s: number, w: Float32Array, b: Float32Array): Sheet {
  const o = sheet(Math.ceil(a.h / s), Math.ceil(a.w / s), n), c = a.c, up = before(a.h, k, s), left = before(a.w, k, s);
  for (let i = 0, q = 0; i < o.h; i++) for (let j = 0; j < o.w; j++) for (let e = 0, r = 0; e < n; e++, q++) {
    let v = b[e]!; for (let u = 0; u < k; u++) { const y = i * s + u - up; for (let t = 0; t < k; t++) { const x = j * s + t - left; if (y < 0 || x < 0 || y >= a.h || x >= a.w) { r += c; continue; } for (let z = 0, p = (y * a.w + x) * c; z < c; z++) v += a.d[p + z]! * w[r++]!; } }
    o.d[q] = v;
  }
  return o;
}
/** a window over each color alone */
function each(a: Sheet, k: number, s: number, w: Float32Array, b: Float32Array): Sheet {
  const o = sheet(Math.ceil(a.h / s), Math.ceil(a.w / s), a.c), c = a.c, up = before(a.h, k, s), left = before(a.w, k, s), y = o.d, x = a.d;
  for (let i = 0, q = 0; i < o.h; i++) for (let j = 0; j < o.w; j++, q += c) {
    for (let z = 0; z < c; z++) y[q + z] = b[z]!;
    for (let u = 0; u < k; u++) { const yy = i * s + u - up; if (yy < 0 || yy >= a.h) continue; for (let t = 0; t < k; t++) { const xx = j * s + t - left; if (xx < 0 || xx >= a.w) continue; const p = (yy * a.w + xx) * c, r = u * k + t; for (let z = 0; z < c; z++) y[q + z]! += x[p + z]! * w[z * k * k + r]!; } }
  }
  return o;
}
/** twice as large, soft between two pixels */
function twice(a: Sheet): Sheet {
  const o = sheet(a.h * 2, a.w * 2, a.c), c = a.c;
  for (let i = 0, q = 0; i < o.h; i++) {
    const y = Math.max(0, Math.min(a.h - 1, (i + 0.5) / 2 - 0.5)), y0 = Math.floor(y), y1 = Math.min(a.h - 1, y0 + 1), fy = y - y0;
    for (let j = 0; j < o.w; j++) { const x = Math.max(0, Math.min(a.w - 1, (j + 0.5) / 2 - 0.5)), x0 = Math.floor(x), x1 = Math.min(a.w - 1, x0 + 1), fx = x - x0, p = (y0 * a.w + x0) * c, r = (y0 * a.w + x1) * c, s = (y1 * a.w + x0) * c, t = (y1 * a.w + x1) * c; for (let z = 0; z < c; z++) o.d[q++] = (a.d[p + z]! * (1 - fx) + a.d[r + z]! * fx) * (1 - fy) + (a.d[s + z]! * (1 - fx) + a.d[t + z]! * fx) * fy; }
  }
  return o;
}
const on = (a: Sheet, f: (v: number) => number): Sheet => { const o = sheet(a.h, a.w, a.c); for (let i = 0; i < o.d.length; i++) o.d[i] = f(a.d[i]!); return o; };
const curve = (v: number) => 1 / (1 + Math.exp(-v));

/** rgba = a picture of 256 x 256 pixels, stretched to that size. Gives for each pixel how sure the network is that a person is there, 0 to 1. */
export async function people(rgba: Uint8ClampedArray): Promise<Float32Array> {
  const { steps, f, q } = await load(), S: Sheet[] = [sheet(SIDE, SIDE, 3)]; let F = 0, Q = 0, last = performance.now();
  for (let i = 0, j = 0; i < rgba.length; i += 4) { S[0]!.d[j++] = rgba[i]! / 255; S[0]!.d[j++] = rgba[i + 1]! / 255; S[0]!.d[j++] = rgba[i + 2]! / 255; }
  // n rows of weights with one scale for each row, then what is added to each row
  const weights = (n: number, m: number) => { const w = new Float32Array(n * m); for (let i = 0, r = 0; i < n; i++) { const s = f[F + i]!; for (let j = 0; j < m; j++) w[r++] = q[Q++]! * s; } F += n; const b = f.subarray(F, F + n); F += n; return [w, b] as const; };
  for (const [kind, from, to, m = 0, k = 1, s = 1] of steps as [number, number, number, number?, number?, number?][]) {
    const a = S[from]!; let o: Sheet;
    if (kind === 0) { const [w, b] = weights(m, a.c); o = point(a, m, w, b); }
    else if (kind === 1) { const [w, b] = weights(m, k * k * a.c); o = full(a, m, k, s, w, b); }
    else if (kind === 2) { const [w, b] = weights(m, k * k); o = each(a, k, s, w, b); }
    else if (kind === 3) o = on(a, v => (v <= -3 ? 0 : v >= 3 ? v : (v * (v + 3)) / 6));
    else if (kind === 4) o = on(a, v => (v > 0 ? v : 0));
    else if (kind === 5) o = on(a, curve);
    else if (kind === 6) { o = sheet(1, 1, a.c); for (let i = 0; i < a.d.length; i++) o.d[i % a.c]! += a.d[i]!; for (let z = 0; z < a.c; z++) o.d[z]! /= a.h * a.w; }
    else if (kind === 7) { const b = S[m]!; o = sheet(a.h, a.w, a.c); for (let i = 0; i < a.d.length; i++) o.d[i] = a.d[i]! * b.d[i % a.c]!; }
    else if (kind === 8) { const b = S[m]!; o = sheet(a.h, a.w, a.c); for (let i = 0; i < a.d.length; i++) o.d[i] = a.d[i]! + b.d[i]!; }
    else if (kind === 9) o = twice(a);
    else { const [w, b] = weights(1, 4 * a.c); o = sheet(a.h * 2, a.w * 2, 1); for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) for (let u = 0; u < 4; u++) { let v = b[0]!; for (let z = 0; z < a.c; z++) v += a.d[(y * a.w + x) * a.c + z]! * w[u * a.c + z]!; o.d[(y * 2 + (u >> 1)) * o.w + x * 2 + (u & 1)] = v; } }
    S[to] = o; if (performance.now() - last > 10) { await breathe(); last = performance.now(); }
  }
  return S[(steps.at(-1) as number[])[2]!]!.d;
}
