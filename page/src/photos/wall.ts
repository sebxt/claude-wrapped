import { cl, H, smooth, W } from '../fit';

/** where one looks at the wall from: the point in the middle of the phone, and how much of the wall fits into its width. In points of the finished wall, which is 402 wide and 334 tall. */
export interface Cam { x: number; y: number; w: number }
export interface Cell { x: number; y: number; w: number; h: number }
const TALL = 334, FINE = 8.75, GAP = 1, SHAPE = 0.61;   // pixels per point in the large pictures; the shape of a tile in the approved wall
/** the whole wall, where the last screen has it */
export const whole: Cam = { x: W / 2, y: H / 2 - 386, w: W };

/** the places of n photos: full rows from edge to edge, no hole */
export function grid(n: number): Cell[] {
  let rows = 1, best = Infinity; for (let r = 1; r <= Math.min(n, 40); r++) { const a = (W * r * r) / (TALL * n), off = Math.abs(Math.log(a / SHAPE)) + (a < 0.5 ? 9 : 0); if (off < best) { best = off; rows = r; } }
  const all: Cell[] = [], h = (TALL + GAP) / rows; for (let j = 0; j < rows; j++) { const c = Math.floor(((j + 1) * n) / rows) - Math.floor((j * n) / rows), w = (W + GAP) / c; for (let i = 0; i < c; i++) all.push({ x: i * w, y: j * h, w: w - GAP, h: h - GAP }); } return all;
}
/** the size of the largest tile, in pixels */
export const need = (cells: Cell[]) => ({ w: Math.ceil(Math.max(...cells.map(c => c.w)) * FINE), h: Math.ceil(cells[0]!.h * FINE) });
/** so close that the screen of this photo fills the phone. mid = the height on the screen that lies in the middle of the tile */
export const close = (t: Cell, mid: number): Cam => ({ x: t.x + t.w / 2, y: t.y + t.h / 2 + ((H / 2 - mid) * t.w) / W, w: t.w });
/** the part of a screen that its tile shows, in points of the phone */
export const seen = (t: Cell, mid: number) => { const h = Math.min(H, (W * t.h) / t.w), m = cl(mid, h / 2, H - h / 2); return { mid: m, top: m - h / 2, h }; };

/** All photos of the person, in the order of the year, on a plain ground. */
export class Wall {
  readonly el = document.createElement('div'); private canvas = document.createElement('canvas'); private g = this.canvas.getContext('2d')!; readonly cells: Cell[]; readonly rows: { y: number; h: number; from: number; to: number; im: HTMLCanvasElement | HTMLImageElement | null }[] = [];
  private small = document.createElement('canvas'); private fresh = new Map<number, number>(); private full: Set<number>; private r = 0; cam: Cam = { ...whole };
  constructor(n: number, readonly ground: string, strips?: HTMLImageElement[]) {
    this.el.className = 'layer wall'; this.el.style.zIndex = '0'; const bg = document.createElement('div'); bg.className = 'pic'; bg.style.background = ground; this.canvas.className = 'pic'; this.el.append(bg, this.canvas); this.cells = grid(n); this.full = new Set(strips ? this.cells.keys() : []);
    this.cells.forEach((c, i) => { const last = this.rows.at(-1); if (last && last.y === c.y) last.to = i + 1; else this.rows.push({ y: c.y, h: c.h, from: i, to: i + 1, im: null }); });
    this.small.width = W * 3; this.small.height = TALL * 3; if (strips) strips.forEach((im, j) => { const r = this.rows[j]; if (!r) return; r.im = im; const g = this.small.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, r.y * 3, W * 3, r.h * 3); });
  }
  private strip(j: number) { const r = this.rows[j]!; if (!(r.im instanceof HTMLCanvasElement)) { const c = document.createElement('canvas'); c.width = W * FINE; c.height = Math.round(r.h * FINE); if (r.im) c.getContext('2d')!.drawImage(r.im, 0, 0); r.im = c; } return r.im; }
  /** puts a photo on its place: the part sx, sy, sw, sh of a picture */
  put(i: number, im: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, now = 0) {
    const c = this.cells[i]!, j = this.rows.findIndex(r => i >= r.from && i < r.to); for (const [g, k, y] of [[this.strip(j).getContext('2d')!, FINE, 0], [this.small.getContext('2d')!, 3, c.y]] as const) { g.imageSmoothingQuality = 'high'; const x0 = Math.round(c.x * k), x1 = Math.round((c.x + c.w) * k), y0 = Math.round(y * k), y1 = Math.round((y + c.h) * k); g.drawImage(im, sx, sy, sw, sh, x0, y0, x1 - x0, y1 - y0); }
    this.full.add(i); if (now) this.fresh.set(i, now);
  }
  /** the same wall without the places that stayed empty */
  without(bad: Set<number>): Wall { const good = this.cells.map((_, i) => i).filter(i => !bad.has(i)), w = new Wall(good.length, this.ground); good.forEach((i, k) => { const c = this.cells[i]!, r = this.rows.find(q => i >= q.from && i < q.to)!, t = w.cells[k]!, a = Math.min(c.w, (c.h * t.w) / t.h), b = Math.min(c.h, (c.w * t.h) / t.w); if (r.im) w.put(k, r.im, (c.x + (c.w - a) / 2) * FINE, ((c.h - b) / 2) * FINE, a * FINE, b * FINE); }); return w; }
  /** the rows as files, for the next visit */
  files(): Promise<Blob[]> { return Promise.all(this.rows.map((_, j) => new Promise<Blob>((yes, no) => this.strip(j).toBlob(b => (b ? yes(b) : no(new Error('no picture'))), 'image/jpeg', 0.86)))); }
  /** true as long as a photo is still landing */
  get landing() { return this.fresh.size > 0; }
  private fit() { const r = Math.min(3, (this.el.getBoundingClientRect().width / W) * (window.devicePixelRatio || 1)) || 1; if (Math.abs(r - this.r) > 0.001) { this.r = r; this.canvas.width = Math.round(W * r); this.canvas.height = Math.round(H * r); } }
  /** where a piece of the wall is seen, in points of the phone */
  view(x: number, y: number) { const z = W / this.cam.w; return { x: (x - this.cam.x) * z + W / 2, y: (y - this.cam.y) * z + H / 2, z }; }
  draw(cam: Cam = this.cam, now = performance.now()) {
    if (!this.r || cam.w === W) this.fit(); this.cam = cam; const { g, r } = this, z = W / cam.w, o = this.view(0, 0), px = (v: number) => Math.round(v * r), near = cl((z - 1.25) / 0.5);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = z > 1.02 ? 'medium' : 'high';
    if (this.full.size < this.cells.length) { g.fillStyle = 'rgba(255,255,255,.17)'; this.cells.forEach((c, i) => { if (this.full.has(i) && !this.fresh.has(i)) return; const a = px(o.x + c.x * z), b = px(o.y + c.y * z); g.fillRect(a, b, px(o.x + (c.x + c.w) * z) - a, px(o.y + (c.y + c.h) * z) - b); }); }
    if (near < 1 && this.full.size) g.drawImage(this.small, px(o.x), px(o.y), W * z * r, TALL * z * r);
    if (near > 0) {
      g.globalAlpha = near;
      for (const q of this.rows) { const y0 = o.y + q.y * z, y1 = y0 + q.h * z; if (!q.im || y1 < 0 || y0 > H) continue; const k = (q.im instanceof HTMLImageElement ? q.im.naturalWidth : q.im.width) / W; for (let i = q.from; i < q.to; i++) { const c = this.cells[i]!, x0 = o.x + c.x * z, x1 = x0 + c.w * z; if (x1 < 0 || x0 > W) continue; const a = px(x0), b = px(y0), s0 = Math.round(c.x * k), s1 = Math.round((c.x + c.w) * k); g.drawImage(q.im, s0, 0, s1 - s0, Math.round(q.h * k), a, b, px(x1) - a, px(y1) - b); } }
      g.globalAlpha = 1;
    }
    // a photo that has just been read comes down onto its place and stops
    for (const [i, t0] of this.fresh) { const q = (now - t0) / 170, c = this.cells[i]!; if (q >= 1) { this.fresh.delete(i); continue; } const s = 1 + 1.1 * (1 - Math.max(0, q) ** 2), w = c.w * z * s, h = c.h * z * s, x = o.x + (c.x + c.w / 2) * z - w / 2, y = o.y + (c.y + c.h / 2) * z - h / 2; g.drawImage(this.small, Math.round(c.x * 3), Math.round(c.y * 3), Math.round(c.w * 3), Math.round(c.h * 3), x * r, y * r, w * r, h * r); }
  }
}

/** how much of a screen that lies on its tile is cut off above and below, as a part of all that is cut off in the wall: nothing when it fills the phone, all of it once it is a tile among the others */
export const cutOff = (w: number, own: number) => smooth((w / own - 1) / 0.5);
/** how far a screen goes beyond its tile, above and below, in points of the wall */
export const beyond = (t: Cell, mid: number) => ({ up: (mid * t.w) / W - t.h / 2, down: ((H - mid) * t.w) / W - t.h / 2 });
/** The same view, moved so that nothing beside the wall is seen as long as the wall is larger than the phone. */
export function inside(c: Cam, own: number, more: { up: number; down: number }): Cam {
  const h = (c.w * H) / W, k = 1 - cutOff(c.w, own), y0 = h / 2 - more.up * k, y1 = TALL - h / 2 + more.down * k, x0 = c.w / 2 - 0.2, x1 = W - x0; return { x: x0 < x1 ? cl(c.x, x0, x1) : c.x, y: y0 < y1 ? cl(c.y, y0, y1) : (y0 + y1) / 2, w: c.w };
}

const RHO = 1.42, HIGH = 172;
/** The smoothest way from one view to another: it rises until both places are in sight, and comes down again (van Wijk and Nuij, 2003). s = its length. Between two photos that are far apart it rises only so high that the wall still fills the phone: the whole wall is seen in the first and in the last moment of the story, and never in between. */
export function flight(a: Cam, b: Cam): { s: number; at(q: number): Cam } {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), low = Math.max(a.w, b.w), top = Math.max(HIGH / low, 1.01), rho = Math.min(RHO, Math.sqrt((2 * low * Math.sqrt(top * top - 1)) / Math.max(d, 1e-6))), r2 = rho * rho;
  if (d < 1e-3) { const s = Math.abs(Math.log(b.w / a.w)) / RHO; return { s, at: q => ({ x: a.x + dx * q, y: a.y + dy * q, w: a.w * (b.w / a.w) ** q }) }; }
  const b0 = (b.w ** 2 - a.w ** 2 + r2 * r2 * d * d) / (2 * a.w * r2 * d), b1 = (b.w ** 2 - a.w ** 2 - r2 * r2 * d * d) / (2 * b.w * r2 * d), r0 = Math.log(-b0 + Math.sqrt(b0 * b0 + 1)), r1 = Math.log(-b1 + Math.sqrt(b1 * b1 + 1)), s = (r1 - r0) / rho;
  return { s, at: q => { if (q >= 1) return { ...b }; const k = rho * s * q + r0, u = (a.w / (r2 * d)) * (Math.cosh(r0) * Math.tanh(k) - Math.sinh(r0)); return { x: a.x + dx * u, y: a.y + dy * u, w: (a.w * Math.cosh(r0)) / Math.cosh(k) }; } };
}
/** From one screen to the whole wall, or back: one point of the wall stays where it is on the phone, and everything draws together around it. */
export function zoom(a: Cam, b: Cam): { s: number; at(q: number): Cam } {
  const k = b.w / a.w; return { s: Math.abs(Math.log(k)) / RHO, at: q => { if (q >= 1) return { ...b }; const w = a.w * k ** q, u = (w - a.w) / (b.w - a.w); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, w }; } };
}
