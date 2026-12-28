import { cl, H, W } from '../fit';
import { contrast, light, there, type Head, type Rgb, type Sight } from './see';
import { compose, fill, type Block, type Line, type Said } from './set';

export const WHITE = '#FFFFFF', BLACK = '#17130F'; const INK = light(23, 19, 15);
/** Where everything of a screen stands, in points of the phone. */
export interface Spot {
  /** the whole photo; what lies outside of top and bottom is covered by the field */ x: number; y: number; w: number; h: number; top: number; bottom: number;
  /** the plain field above or below the photo. soft: it goes on with the color of the photo's edge, and no edge is seen */ field?: { color: Rgb; soft: boolean };
  /** the photo is made darker where the type stands: this color, so much of it, all of it until `to`, nothing of it from `end` on */ shade?: { color: Rgb; a: number; to: number; end: number };
  ink: string; lines: Line[]; /** the middle of what matters, for the tile in the wall */ mid: number; cost: number;
}
const FIRST = 110, LAST = 752, AIR = 11;   // top of the first line, foot of the last one, and how near the type may come to a person
const TALL = [186, 150, 118], BIG = [150, 122, 98];   // how high the large type may be, from the best to the smallest

interface Try { x: number; y: number; w: number; h: number; top: number; bottom: number }
/** On some screens the picture is drawn up to 1.12 times as large, around the middle of the phone, and the type is not (fit.ts): both places count. */
const wide = (y: number, f: (a: number, b: number) => number) => f(y, H / 2 + (y - H / 2) / 1.12);
/** the lightest and the darkest points, the color and the unrest of the photo behind some lines */
function behind(s: Sight, t: Try, lines: Line[], up: number) {
  const low: number[] = [], high: number[] = []; let r = 0, g = 0, b = 0, busy = 0, n = 0, most = 0;
  for (const l of lines) for (let j = Math.max(0, Math.floor(((wide(l.y + up, Math.min) - t.y) / t.h) * s.rows)), J = Math.min(s.rows - 1, Math.floor(((wide(l.y + up + l.lh, Math.max) - t.y) / t.h) * s.rows)); j <= J; j++) for (let i = Math.max(0, Math.floor(((l.x - 4 - t.x) / t.w) * s.cols)), I = Math.min(s.cols - 1, Math.floor(((l.x + l.w + 4 - t.x) / t.w) * s.cols)); i <= I; i++) { const y = t.y + ((j + 0.5) / s.rows) * t.h; if (y < t.top || y > t.bottom) continue; const c = s.cells[j * s.cols + i]!; low.push(c.low); high.push(c.high); r += c.r; g += c.g; b += c.b; busy += c.busy; most = Math.max(most, c.busy); n++; }
  if (!n) return null; low.sort((a, c) => a - c); high.sort((a, c) => a - c); return { low: low[Math.floor(n * 0.04)]!, high: high[Math.ceil(n * 0.96) - 1]!, color: [r / n, g / n, b / n] as Rgb, busy: busy / n, most, n };
}
/** how many points of a person lie under the type, or closer to it than AIR */
const touch = (s: Sight, t: Try, lines: Line[], up: number) => lines.reduce((n, l) => { const y0 = Math.max(t.top, wide(l.y + up - 7, Math.min)), y1 = Math.min(t.bottom, wide(l.y + up + l.lh + 9, Math.max)); return y1 <= y0 ? n : n + there(s, (l.x - AIR - t.x) / t.w, (y0 - t.y) / t.h, (l.x + l.w + AIR - t.x) / t.w, (y1 - t.y) / t.h); }, 0);
/** the part of each head that can be seen, the largest heads count most */
function shown(heads: Head[], t: Try) { let all = 0, seen = 0; for (const h of heads) { const v = h.w * h.h, x0 = t.x + h.x * t.w, x1 = x0 + h.w * t.w, y0 = t.y + h.y * t.h, y1 = y0 + h.h * t.h, px = Math.max(0, Math.min(W - 6, x1) - Math.max(6, x0)) / (x1 - x0), py = Math.max(0, Math.min(t.bottom, y1) - Math.max(t.top, y0)) / (y1 - y0); all += v; seen += v * Math.min(1, px * 1.02) * Math.min(1, py * 1.02); } return all ? seen / all : 1; }
/** the color of a shade: the photo's own, very dark */
const dim = (c: Rgb): Rgb => { const m = Math.max(...c, 1), k = 46 / m; return c.map(v => Math.round(v * k * 0.72 + 5)) as Rgb; };
const mix = (l: number, c: Rgb, a: number) => { const s = l <= 0 ? 0 : l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055, k = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255; return light(255 * (s * (1 - a) + k * a), 255 * (s * (1 - a) + k * a), 255 * (s * (1 - a) + k * a)); };

/** the color of a plain field, and the ink on it */
function plain(s: Sight): { color: Rgb; ink: string } {
  let color: Rgb = s.colors[0] ?? [63, 127, 214]; const l = light(...color); if (contrast(l, 1) >= 3.9) return { color, ink: WHITE }; if (color[0] > color[2] && contrast(l, INK) >= 5.8) return { color, ink: BLACK };
  // a warm color becomes lighter, a cool one darker, until its ink can be read well
  if (color[0] > color[2]) { while (contrast(light(...color), INK) < 5.8) color = color.map(v => v + (255 - v) * 0.02) as Rgb; return { color, ink: BLACK }; }
  while (contrast(light(...color), 1) < 3.9) color = color.map(v => v * 0.98) as Rgb; return { color, ink: WHITE };
}
/** how calm the upper edge of the photo is where it is seen, and its color; a person who touches it makes it unusable */
function edge(s: Sight, t: Try) {
  const c = s.cells, i0 = Math.max(0, Math.floor((-t.x / t.w) * s.cols)), i1 = Math.min(s.cols, Math.ceil(((W - t.x) / t.w) * s.cols)), deep = Math.max(2, Math.round(s.rows * 0.07)); let busy = 0, n = 0, r = 0, g = 0, b = 0; const all: number[] = [];
  for (let j = 0; j < deep; j++) for (let i = i0; i < i1; i++) { const q = c[j * s.cols + i]!; busy += q.busy; n++; r += q.r; g += q.g; b += q.b; all.push(0.3 * q.r + 0.59 * q.g + 0.11 * q.b); } const m = all.reduce((a, v) => a + v, 0) / n, wave = Math.sqrt(all.reduce((a, v) => a + (v - m) ** 2, 0) / n), who = there(s, -t.x / t.w, 0, (W - t.x) / t.w, 0.07);
  return { calm: busy / n < 3.2 && wave < (t.top > 150 ? 9 : 15) && who < 40, color: [r / n, g / n, b / n] as Rgb };
}

/** All places where the type of a screen can stand on a photo, the best one, or nothing when there is none. */
export function place(s: Sight, said: Said): Spot {
  let best: Spot | null = null; const keep = (q: Spot) => { if (!best || q.cost < best.cost) best = q; }, focus = s.heads.length ? s.heads.reduce((a, h) => { const v = h.w * h.h; return [a[0]! + (h.x + h.w / 2) * v, a[1]! + (h.y + h.h / 2) * v, a[2]! + v]; }, [0, 0, 0]) : [0.5, 0.5, 1], fx = focus[0]! / focus[2]!, fy = focus[1]! / focus[2]!, spare = plain(s);
  (said.num ? BIG : TALL).forEach((tall, tier) => {
    const b = compose(said, tall), small = tier * 0.13 + (said.quote ? cl((46 - b.fs) / 46) * 0.5 : 0);
    const tryOne = (t: Try, up: number, soft: boolean, side: 'full' | 'top', b: Block) => {
      const hidden = 1 - shown(s.heads, t); if (hidden > 0.3 && side === 'full') return; const mid = cl(s.heads.length ? t.y + fy * t.h : (t.top + t.bottom) / 2, 200, H - 200), lines = b.lines.map(l => ({ ...l, y: l.y + up }));
      let cost = small + hidden * 2.4 + (hidden > 0.03 ? 0.08 : 0); const on = behind(s, t, b.lines, up), field = side === 'full' ? undefined : { soft, color: soft ? edge(s, t).color : spare.color };
      if (side !== 'full') cost += (soft ? 0.08 + (H - (t.bottom - t.top)) / H * 0.35 : 0.62 + (H - (t.bottom - t.top)) / H * 0.25); if (up > 300) cost += 0.2;
      if (!on) {
        let ink = spare.ink, shade: Spot['shade']; if (soft) {
          const c = field!.color, l = light(...c); ink = contrast(l, 1) >= 3.2 ? WHITE : BLACK;
          // on a blue sky the type is white, and the sky is a little darker behind it
          if (ink === BLACK && c[2] - c[0] > Math.max(...c) * 0.3) { const color = dim(c); let a = 0.06; while (a < 0.4 && contrast(mix(l, color, a), 1) < 3.7) a += 0.02; if (a < 0.4) { ink = WHITE; shade = { color, a, to: up + b.h, end: Math.min(H, up + b.h + 130) }; cost += a * 0.3; } }
        }
        keep({ ...t, field, shade, ink, lines, mid, cost }); return;
      }
      if (touch(s, t, b.lines, up) > 3 || (field && !soft)) return;
      const rough = cl((on.busy - 2.2) / 14), need = 3.1 + rough * 2.4, whole = up < 300; cost += rough * 0.75 + (whole ? cl((on.most - 16) / 14) * 0.12 : cl((on.most - 10) / 16) * 0.4); let hi = on.high, lo = on.low; if (field) { const l = light(...field.color); hi = Math.max(hi, l); lo = Math.min(lo, l); }
      // black ink belongs on what is light and has little color, white on everything else, darker behind the type where that is needed
      if (contrast(hi, 1) >= need) { keep({ ...t, field, ink: WHITE, lines, mid, cost }); return; }
      const max = Math.max(...on.color), pure = (max - Math.min(...on.color)) / max * 0.4 + Math.max(0, (on.color[2] - on.color[0]) / max) * 0.9; if (contrast(lo, INK) >= 5.5 + rough * 3) keep({ ...t, field, ink: BLACK, lines, mid, cost: cost + 0.04 + pure + Math.max(0, 0.55 - light(...on.color)) * 0.9 });
      const color = dim(on.color); let a = 0.12; while (a < 0.75 && contrast(mix(hi, color, a), 1) < need + 0.5) a += 0.02; if (a > 0.66) return;
      const foot = up + b.h, shade = whole ? { color, a, to: foot, end: Math.min(H, foot + 130) } : { color, a, to: up - 8, end: up - 150 }; keep({ ...t, field, shade, ink: WHITE, lines, mid, cost: cost + a * 0.55 + Math.max(0, a - 0.36) * 1.3 });
    };
    const spread = (t: Omit<Try, 'x'>, f: (t: Try) => void) => { const free = W - t.w; if (free > -1) { f({ ...t, x: free / 2 }); return; } const want = cl(W / 2 - fx * t.w, free, 0); for (const x of new Set([want, cl(want - 40, free, 0), cl(want + 40, free, 0), ...(s.heads.length ? [] : [free * 0.25, free * 0.75])])) f({ ...t, x }); };
    // 1. the photo fills the phone
    for (const more of [1, 1.12]) { const h0 = Math.max(H, W / s.shape) * more, w0 = h0 * s.shape; for (const y of new Set([0, H - h0, cl(H * 0.62 - fy * h0, H - h0, 0)])) spread({ y, w: w0, h: h0, top: 0, bottom: H }, t => { tryOne(t, FIRST, false, 'full', b); tryOne(t, LAST - b.h, false, 'full', b); }); }
    // 2. it stands lower, and its calm upper edge goes on behind the type
    for (let top = 24; top <= 380; top += 28) { const room = H - top, h = Math.max(room, W / s.shape); spread({ y: top, w: h * s.shape, h, top, bottom: H }, t => { if (edge(s, t).calm) tryOne(t, FIRST, true, 'top', b); }); }
    // 3. it stands lower, under a plain field that carries all of the type. Where a wide group needs the photo small, the type is larger
    const foot = FIRST + b.h + 26; if (!tier) for (const top of [foot, 340, 400, 460, 520, H - W / Math.min(1.34, s.shape)]) { if (top < foot) continue; const big = top > foot ? fill(said, top - 26 - FIRST) : b, room = H - top, h = Math.max(room, W / s.shape), free = room - h; for (const y of new Set([top, top + free, top + cl(room * 0.45 - fy * h, free, 0)])) spread({ y, w: h * s.shape, h, top, bottom: H }, t => tryOne(t, Math.max(FIRST, (62 + top - big.h) / 2), false, 'top', big)); }
  });
  return best!;
}
