import { rem, W } from './fit';

/** The wall in the band of Photos: small flat pictures of places and things, drawn here. Nobody's photos. */
const COLS = 22, ROWS = 9, PX = 18.27, PY = 30.2, GAP = 1.2, K = 3;
type Pen = CanvasRenderingContext2D;
const SKY = ['#8CC8F5', '#5AAEF0', '#BFE3FA', '#F7C267', '#F59A7A', '#F4D9C2', '#2C4A9A', '#A9DCEB'], dot = (c: Pen, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, box = (c: Pen, x: number, y: number, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(x, y, w, h); }, hill = (c: Pen, x: number, y: number, rx: number, ry: number, f: string) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }, tip = (c: Pen, p: number[], f: string) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.fill(); };
/** each draws on a sheet of 17 x 29 */
const SCENES: ((c: Pen, r: () => number) => void)[] = [
  (c, r) => { box(c, 0, 0, 17, 17, pick(SKY, r)); dot(c, 4 + r() * 9, 8 + r() * 6, 2.2, '#FFF3C9'); box(c, 0, 16, 17, 13, pick(['#1F7FC4', '#2A9BB8', '#1C5FA8'], r)); box(c, 0, 24, 17, 5, '#F0D9A8'); },   // the sea
  (c, r) => { box(c, 0, 0, 17, 29, pick(SKY, r)); hill(c, 3, 25, 12, 10, '#5DA63F'); hill(c, 15, 29, 12, 11, '#3E8A35'); },
  (c, r) => { box(c, 0, 0, 17, 29, pick(['#5AAEF0', '#8CC8F5', '#F4D9C2'], r)); tip(c, [-3, 25, 7, 8, 17, 25], '#6C7A94'); tip(c, [4, 13, 7, 8, 10, 13], '#FFFFFF'); tip(c, [6, 25, 14, 13, 23, 25], '#56627B'); box(c, 0, 23, 17, 6, '#F4F7FB'); },
  (c, r) => { box(c, 0, 0, 17, 29, '#1D2E6B'); dot(c, 12, 5, 1.8, '#FFF3C9'); for (const x of [0, 5, 11]) { const h = 9 + r() * 9; box(c, x, 29 - h, 5, h, '#101A40'); for (let y = 30 - h; y < 28; y += 3) for (const q of [1, 3]) if (r() > 0.4) box(c, x + q, y, 1, 1.4, '#FFD257'); } },   // a town at night
  (c, r) => { box(c, 0, 0, 17, 29, pick(['#E9D8C2', '#C9402F', '#2E7D5B', '#F3EFE6'], r)); dot(c, 8.5, 15, 7, '#FFFFFF'); dot(c, 8.5, 15, 5.4, pick(['#F2B62B', '#D8532B', '#8DBB45'], r)); dot(c, 7, 13.4, 1.6, '#C2321F'); dot(c, 10.4, 16, 1.5, '#3E8A35'); },   // dinner
  (c, r) => { box(c, 0, 0, 17, 29, pick(['#CFE9C4', '#BFE3FA', '#F9E3A3'], r)); box(c, 8, 15, 1.2, 14, '#3E8A35'); const f = pick(['#E5402A', '#F2B62B', '#D85A9A', '#FFFFFF'], r); for (let i = 0; i < 6; i++) dot(c, 8.6 + 3.4 * Math.cos(i * 1.047), 11 + 3.4 * Math.sin(i * 1.047), 2.3, f); dot(c, 8.6, 11, 2, '#7A4A1E'); },
  (c, r) => { box(c, 0, 0, 17, 29, pick(['#D98F6A', '#E9C46A', '#8FB8C9', '#C65B4A'], r)); box(c, 4.5, 10, 8, 19, pick(['#24513F', '#23407A', '#7A2E22'], r)); hill(c, 8.5, 10, 4, 3.4, '#F6E7C8'); dot(c, 11, 20, 0.7, '#F2B62B'); },   // a door
  (c, r) => { box(c, 0, 0, 17, 29, pick(['#8CC8F5', '#BFE3FA', '#F7C267'], r)); box(c, 0, 23, 17, 6, '#5DA63F'); box(c, 7.7, 15, 1.8, 10, '#7A5029'); dot(c, 8.6, 12, 5.6, pick(['#3E8A35', '#E08A2B', '#C94F2C', '#F3B7C6'], r)); },
  (c, r) => { box(c, 0, 0, 17, 29, pick(['#5AAEF0', '#A9DCEB'], r)); hill(c, 8.5, 10, 5, 6, pick(['#E5402A', '#F2B62B', '#8A4FC4'], r)); hill(c, 8.5, 10, 2, 6, '#FFFFFF'); tip(c, [5.6, 14.6, 11.4, 14.6, 9.6, 18, 7.4, 18], '#7A5029'); box(c, 7, 19, 3, 2.4, '#7A5029'); },   // a balloon
  (c, r) => { box(c, 0, 0, 17, 15, pick(['#F59A7A', '#F7C267', '#8CC8F5'], r)); box(c, 0, 14, 17, 15, '#4B5C78'); tip(c, [7.6, 14, 9.4, 14, 16, 29, 1, 29], '#39465C'); for (const y of [16, 19, 24]) box(c, 8.1, y, 0.8, (y - 12) / 4, '#FFFFFF'); },   // a road
];
const pick = <T>(a: readonly T[], r: () => number) => a[Math.floor(r() * a.length)]!;

export function wallpaper(): HTMLElement {
  const c = document.createElement('canvas'), h = ROWS * PY; c.className = 'wallpaper'; c.width = W * K; c.height = Math.round(h * K); c.style.cssText = `height:${rem(h)}`; const g = c.getContext('2d')!; let s = 11, last = -1; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { let i = Math.floor(r() * SCENES.length); if (i === last) i = (i + 1) % SCENES.length; last = i; g.save(); g.setTransform(K, 0, 0, K, (x * PX + GAP / 2) * K, y * PY * K); g.beginPath(); g.rect(0, 0, PX - GAP, PY - GAP); g.clip(); SCENES[i]!(g, r); g.restore(); }
  return c;
}
