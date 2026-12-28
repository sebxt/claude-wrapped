/** Everything is measured in the points of the approved screens: a phone of 402 x 874, on which the page (402 x 714) begins 62 points from the top. */
export const W = 402, H = 874, TOP = 62, PAGE = 714;
/** The place of the one button (`Copy link`) on the last screen of every look, in points of the phone. Nothing that matters stands there. */
export const LINK = { x: 121, y: 739, w: 160, h: 34 } as const;
/** points -> css. The html font size is ten points. */
export const rem = (v: number) => `${+(v / 10).toFixed(5)}rem`;
export const cl = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const p = (t: number, at: number, dur: number) => cl((t - at) / dur);
export const out = (q: number, n = 3) => 1 - (1 - cl(q)) ** n;
export const io = (q: number, n = 3) => { q = cl(q); return q < 0.5 ? 0.5 * (2 * q) ** n : 1 - 0.5 * (2 - 2 * q) ** n; };
export const smooth = (q: number) => { q = cl(q); return q * q * (3 - 2 * q); };

export interface Place { x: number; y: number; /** css pixels per point */ k: number; /** how much larger than its place a picture is drawn, so that it fills the whole phone */ m: number; /** on a computer: a tall card with round corners */ card: boolean }
/** Where the phone screen of the design lies on this screen. area = what no bar covers, vw and vh = everything. */
export function place(area: { left: number; top: number; width: number; height: number }, vw: number, vh: number): Place {
  const dpr = window.devicePixelRatio || 1, snap = (v: number) => Math.round(v * dpr) / dpr;
  let k = Math.min(area.width / W, area.height / PAGE);
  const x = area.left + (area.width - W * k) / 2, y = area.top + (area.height - PAGE * k) / 2 - TOP * k, cx = x + (W * k) / 2, cy = y + (H * k) / 2;
  const m = Math.max(1, Math.max(cx, vw - cx) / ((W * k) / 2), Math.max(cy, vh - cy) / ((H * k) / 2));
  if (m <= 1.12) return { x: snap(x), y: snap(y), k, m: m < 1.004 ? 1 : m, card: false };
  const pad = Math.min(vw, vh) < 560 ? 0 : Math.max(18, vh * 0.03); k = Math.min((vw - 2 * pad) / W, (vh - 2 * pad) / H);
  return { x: snap((vw - W * k) / 2), y: snap((vh - H * k) / 2), k, m: 1, card: true };
}
