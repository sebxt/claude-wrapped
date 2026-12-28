import type { Beat, Story } from '../format';
import { H, W } from '../fit';
import { clocks, fitting, moment, pairs, sameDay, type Pair, type Snap } from './choose';
import { draw as heic } from './heif';
import { about, Reader } from './moment';
import { breathe, load } from './person';
import { BLACK, place, WHITE, type Spot } from './place';
import { again, contrast, light, see, type Picture, type Sight } from './see';
import { compose, rule, type Line, type Said } from './set';
import { fill, ui } from '../ui';
import { need, seen, Wall } from './wall';

/** one screen, as it is kept: the picture without the type, and the type */
export interface Kept { id: string; say: string; /** the story bar on it is dark */ dark: boolean; ground: string; ink: string; middle: boolean; lines: Line[]; /** its place in the wall, and the height on the screen that lies in the middle of the tile */ cell?: number; mid: number; pic?: Blob }
export interface Made { shots: Kept[]; n: number; wall: Wall }
/** what is told while it works */
export interface Told { wall(w: Wall): void; count(done: number, all: number): void }
/** why the photos cannot be used, as a full sentence */
export class Sorry extends Error {}

export const GROUND = '#3F7FD6', LEAST = 20, MOST = 500;
const FINE = 3, PW = W * FINE, PH = H * FINE;   // a screen is kept with three pixels per point

/** one photo, upright, about `wide` pixels wide */
export async function open(file: File, wide: number): Promise<{ im: Picture; w: number; h: number; shut(): void }> {
  try { const im = await createImageBitmap(file, { resizeWidth: Math.round(wide), resizeQuality: 'high' }); return { im, w: im.width, h: im.height, shut: () => im.close() }; }
  catch (e) { const r = new Reader(file), v = await r.get(4, 4); if (v.getUint32(0) !== 0x66747970) throw e; const im = await heic(r, wide * 1.35); return { im, w: im.width, h: im.height, shut: () => { im.width = im.height = 0; } }; }
}
const jpeg = (c: HTMLCanvasElement) => new Promise<Blob>((yes, no) => c.toBlob(b => (b ? yes(b) : no(new Error('no picture'))), 'image/jpeg', 0.9));
const css = (c: readonly number[], a = 1) => `rgba(${c.map(v => Math.round(v)).join(',')},${+a.toFixed(3)})`;

/** The picture of a screen: the photo on its place, the field that goes on above it, and the shade behind the type. The people in it are never changed. */
export function paint(im: Picture, iw: number, ih: number, s: Spot): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d')!, F = FINE; g.imageSmoothingQuality = 'high';
  const photo = (to: CanvasRenderingContext2D) => to.drawImage(im, 0, 0, iw, ih, s.x * F, s.y * F, s.w * F, s.h * F);
  if (!s.field) photo(g);
  else if (!s.field.soft) { g.fillStyle = css(s.field.color); g.fillRect(0, 0, PW, PH); g.save(); g.beginPath(); g.rect(0, s.top * F, PW, (s.bottom - s.top) * F); g.clip(); photo(g); g.restore(); }
  else {
    // the colors of the photo's upper edge, very soft, go on to the top as they change in its first part
    const n = 16, m = 24, e = document.createElement('canvas'); e.width = n; e.height = 2; const q = e.getContext('2d', { willReadFrequently: true })!; q.imageSmoothingQuality = 'high'; const sx = (-s.x / s.w) * iw, sw = (W / s.w) * iw, band = (28 / s.h) * ih, t = document.createElement('canvas'); t.width = n * 8; t.height = 16; const u = t.getContext('2d')!; u.imageSmoothingQuality = 'high'; u.drawImage(im, sx, 0, sw, band * 2, 0, 0, n * 8, 16); q.drawImage(t, 0, 0, n * 8, 8, 0, 0, n, 1); q.drawImage(t, 0, 8, n * 8, 8, 0, 1, n, 1);
    const d = q.getImageData(0, 0, n, 2).data, f = document.createElement('canvas'); f.width = n; f.height = m; const v = f.getContext('2d')!, o = v.createImageData(n, m), soft = (i: number, k: number) => { let a = 0, w = 0; for (let j = 0; j < n; j++) { const z = Math.exp(-((j - i) ** 2) / 5); a += d[j * 4 + k]! * z; w += z; } return a / w; };
    const mean = [0, 1, 2].map(k => { let v = 0; for (let i = 0; i < n; i++) v += d[i * 4 + k]!; return v / n; }), trend = [0, 1, 2].map(k => { let v = 0; for (let i = 0; i < n; i++) v += d[i * 4 + k]! - d[(n + i) * 4 + k]!; return Math.max(-22, Math.min(22, (v / n) * 4)); });   // far from the edge the field has one color, and it changes as the photo's first part does
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const far = 1 - (j + 0.5) / m; for (let k = 0; k < 3; k++) { const a = soft(i, k), one = mean[k]!, even = Math.min(1, (far * s.top) / 170) ** 0.8; o.data[(j * n + i) * 4 + k] = a + (one - a) * even + trend[k]! * far; } o.data[(j * n + i) * 4 + 3] = 255; }
    v.putImageData(o, 0, 0); const end = (s.top + 30) * F; g.drawImage(f, 0.5, 0.5, n - 1, m - 1, 0, 0, PW, end);
    // fine grain, so that the field is made of the same stuff as the photo and shows no steps
    const k = document.createElement('canvas'); k.width = k.height = 192; const z = k.getContext('2d')!, noise = z.createImageData(192, 192); for (let i = 0; i < noise.data.length; i += 4) { const x = Math.random() < 0.5 ? 0 : 255; noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = x; noise.data[i + 3] = Math.random() * 9; } z.putImageData(noise, 0, 0); g.fillStyle = g.createPattern(k, 'repeat')!; g.fillRect(0, 0, PW, end);
    const l = document.createElement('canvas'); l.width = PW; l.height = PH; const p = l.getContext('2d')!; p.imageSmoothingQuality = 'high'; photo(p); p.globalCompositeOperation = 'destination-in'; const a = p.createLinearGradient(0, s.top * F, 0, (s.top + 30) * F); for (let i = 0; i <= 8; i++) { const x = i / 8; a.addColorStop(x, `rgba(0,0,0,${x * x * (3 - 2 * x)})`); } p.fillStyle = a; p.fillRect(0, 0, PW, PH); g.drawImage(l, 0, 0); l.width = l.height = 0;
  }
  if (s.shade) { const { color, a, to, end } = s.shade, y0 = to * F, y1 = end * F, l = g.createLinearGradient(0, y0, 0, y1); for (let i = 0; i <= 10; i++) { const x = i / 10; l.addColorStop(x, css(color, a * (1 - x * x * (3 - 2 * x)))); } g.fillStyle = l; g.fillRect(0, 0, PW, PH); }
  return c;
}
/** is a white story bar readable at the top of this picture? */
function bright(c: HTMLCanvasElement): boolean { const t = document.createElement('canvas'); t.width = 40; t.height = 2; const g = t.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 16 * FINE, 60 * FINE, 370 * FINE, 28 * FINE, 0, 0, 40, 2); const d = g.getImageData(0, 0, 40, 2).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += light(d[i]!, d[i + 1]!, d[i + 2]!); return contrast(l / (d.length / 4), 1) < 1.9; }
const middleColor = (c: HTMLCanvasElement) => { const t = document.createElement('canvas'); t.width = t.height = 1; const g = t.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; const k = document.createElement('canvas'); k.width = 20; k.height = 40; const q = k.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, 20, 40); g.drawImage(k, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return `#${[d[0]!, d[1]!, d[2]!].map(v => v.toString(16).padStart(2, '0')).join('')}`; };

/** “Ana, this was your 2026 with Claude.” with the year as the large type */
function around(b: Beat, story: Story): Said {
  const all = `${b.a ?? ''} ${b.b ?? ''} ${b.c ?? ''}`.replace(/\s+/g, ' ').trim(), y = String(story.year), i = all.indexOf(y); if (i < 0) return { lead: all, num: y, middle: true, size: 31 };
  return { lead: all.slice(0, i).trim() || undefined, num: y, tail: all.slice(i + y.length).trim() || undefined, middle: true, size: 31 };
}
/** the last screen: the end of the story and the number of messages, both in the story's own sentences */
function ending(story: Story): { said: Said; say: string } {
  const b = story.beats.find(x => x.k === 'end') ?? { k: 'end', b: story.name }, m = story.beats.find(x => x.k === 'months'), all = [b.a, b.b, b.c].filter(Boolean).join(' '); if (m?.n === undefined) return { said: around(b, story), say: all };
  const num = m.n.toLocaleString(story.lang ?? 'en'); return { said: { lead: `${all}\n${m.a ?? ''}`, num, tail: m.c, middle: true }, say: [all, m.a, num, m.c].filter(Boolean).join(' ') };
}

/** The picture of a screen in its full size. The photo is looked at once more from near, exactly where the type will stand: nobody may be under it, however small. */
export async function stand(file: File, sight: Sight, said: Said, s: Spot): Promise<{ c: HTMLCanvasElement; s: Spot }> {
  const o = await open(file, Math.min(3000, s.w * 1.1 * FINE));
  for (let k = 0; k < 4; k++) { const last = s.lines.at(-1)!, y0 = Math.max(s.top, s.lines[0]!.y - 20), y1 = Math.min(s.bottom, last.y + last.lh + 20); if (y1 - y0 < 20 || !(await again(o.im, o.w, o.h, sight, Math.max(0, -s.x / s.w), (y0 - s.y) / s.h, Math.min(1, (W - s.x) / s.w), Math.min(1, (y1 - s.y) / s.h)))) break; s = place(sight, said); }
  const c = paint(o.im, o.w, o.h, s); o.shut(); return { c, s };
}

interface Seen { sight: Sight; i: number }
/** Reads the photos one after the other, chooses, and makes the screens. Nothing leaves the page. */
export async function make(files: File[], story: Story, told: Told): Promise<Made> {
  if (files.length < LEAST) throw new Sorry(fill(ui.few, { a: LEAST }));
  void load(); await rule(); let all: Snap[] = files.map(file => ({ file, about: {} })), k = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (k < all.length) { const s = all[k++]!; s.about = await about(s.file); } }));
  // a browser that cannot open HEIC at all is found out before anything is shown
  const isHeic = (f: File) => /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name), one = all.find(s => isHeic(s.file)); if (one) { try { (await open(one.file, 64)).shut(); } catch { const rest = all.filter(s => !isHeic(s.file)); if (rest.length < LEAST) throw new Sorry(ui.heic); all = rest; } }
  clocks(all, story.year, story.tz); let list = pairs(all, story);
  if (all.length > MOST) { const first = new Set(list.slice(0, 200).map(p => p.snap)), rest = all.filter(s => !first.has(s)), left = MOST - first.size; all = [...first, ...rest.filter((_, i) => Math.floor(((i + 1) * left) / rest.length) > Math.floor((i * left) / rest.length))]; }
  all.sort((a, b) => (a.own ?? Infinity) - (b.own ?? Infinity)); const place_ = new Map(all.map((s, i) => [s, i]));

  // the photos that may become a screen: they are looked at closely, and first
  const look = new Set<Snap>(), add = (s: Snap | undefined, most: number) => { if (s && look.size < most) look.add(s); }, open_ = story.beats.find(b => b.k === 'open') ?? { k: 'open' as const, b: `${story.name},` }, extra = story.beats.filter(b => ['night', 'word', 'thanks', 'streak'].includes(b.k));
  for (const p of list) if (look.size < 26 && (look.has(p.snap) || [...look].filter(s => sameDay(s, p.snap)).length < 2)) look.add(p.snap);
  const spread = <A>(a: A[], n: number) => a.filter((_, i) => a.length <= n || Math.floor(((i + 1) * n) / a.length) > Math.floor((i * n) / a.length)), selfies = all.filter(s => s.about.selfie && s.own !== undefined); for (const s of spread(selfies, 8)) add(s, 34); if (selfies.length < 4) for (const s of spread(all.filter(x => x.about.camera), 6)) add(s, 34); for (const b of extra) for (const s of fitting(b, all, story).filter(x => !look.has(x)).slice(0, 3)) add(s, 44); if (!list.length) for (const s of spread(all, 24)) add(s, 44);

  let wall = new Wall(all.length, GROUND); told.wall(wall); const size = need(wall.cells), bad = new Set<number>(), sights = new Map<Snap, Seen>(); let done = 0;
  const read = async (s: Snap, closely: boolean) => {
    const i = place_.get(s)!; try {
      // wide enough for its tile, whatever its shape is
      const o = await open(s.file, Math.max(size.w, size.h * 0.76, closely ? 840 : 0)), t = wall.cells[i]!, k = Math.max(t.w / o.w, t.h / o.h), sw = t.w / k, sh = t.h / k; let cx = 0.5, cy = 0.42;
      if (closely) { const sight = await see(o.im, o.w, o.h); sights.set(s, { sight, i }); const h = sight.heads[0]; if (h) { cx = h.x + h.w / 2; cy = h.y + h.h / 2; } }
      wall.put(i, o.im, Math.max(0, Math.min(o.w - sw, cx * o.w - sw / 2)), Math.max(0, Math.min(o.h - sh, cy * o.h - sh * 0.45)), sw, sh, performance.now()); o.shut();
    } catch { bad.add(i); }
    told.count(++done, all.length); await breathe();
  };
  for (const s of look) await read(s, true);

  // the first screen: a person with room for the year above them
  const said0 = around(open_, story), firsts = [...sights].map(([snap, v]) => { const spot = place(v.sight, said0), h = v.sight.heads, big = h[0] ? h[0].w * h[0].h : 0; return { snap, spot, v, cost: spot.cost - (snap.about.selfie ? 0.3 : 0) - (h.length === 1 ? 0.15 : 0) - Math.min(0.25, big * 1.5) + (h.length ? 0 : 0.35) + (snap.about.camera ? 0 : 0.6) }; }).sort((a, b) => a.cost - b.cost), first = firsts[0]; if (!first) throw new Sorry(ui.none);

  // the pairs: close in time, a good line, a photo that carries it, every one from another day
  interface Pick extends Pair { spot: Spot; v: Seen; value: number }
  const options: Pick[] = [], perSnap = new Map<Snap, number>(); for (const p of list) { const v = sights.get(p.snap), n = perSnap.get(p.snap) ?? 0; if (!v || n >= 3 || p.snap === first.snap) continue; perSnap.set(p.snap, n + 1); const spot = place(v.sight, p.said); options.push({ ...p, spot, v, value: p.worth - spot.cost * 0.42 + (v.sight.heads.length ? 0.07 : 0) }); if (options.length % 8 === 0) await breathe(); }
  const picks: Pick[] = [], fits = (p: { snap: Snap; text: string }) => p.snap !== first.snap && !picks.some(q => q.snap === p.snap || q.text.toLowerCase() === p.text.toLowerCase() || sameDay(q.snap, p.snap)), crowd = (p: Pick) => picks.reduce((v, q) => { const d = Math.abs(q.snap.own! - p.snap.own!) / 86400; return v + (d < 6 ? 0.12 : d < 16 ? 0.05 : 0); }, 0) + (p.snap.about.selfie ? Math.max(0, picks.filter(q => q.snap.about.selfie).length - 2) * 0.05 : 0);
  const place1 = (b: Beat) => { let best: Pick | null = null; fitting(b, all, story).filter(s => sights.has(s)).forEach((snap, i) => { const p = moment(b, story, snap); if (!fits(p)) return; const v = sights.get(snap)!, spot = place(v.sight, p.said), value = 0.6 - spot.cost * 0.5 - i * 0.02 + (v.sight.heads.length ? 0.1 : 0) - crowd({ ...p, spot, v, value: 0 }); if (!best || value > best.value) best = { ...p, spot, v, value }; }); if (best) picks.push(best); };
  const night = extra.find(b => b.k === 'night'); if (night) place1(night);
  const moments = Math.min(3, extra.length); for (let most = 12 - moments + picks.length; picks.length < Math.min(9 + (picks[0]?.beat ? 1 : 0), most);) { let best: Pick | null = null, top = -Infinity; for (const p of options) { if (!fits(p)) continue; const v = p.value - crowd(p); if (v > top) { top = v; best = p; } } if (!best || (picks.length >= 6 && top < 0.3)) break; picks.push(best); }
  let used = picks.filter(p => p.beat).length; for (const b of extra) if (b !== night && used < 3 && picks.length < 12) { const n = picks.length; place1(b); used += picks.length - n; }
  // few photos lie close to a message: other sentences of the story, which say nothing about the photo
  if (picks.length < 8) for (const b of [...story.beats.filter(x => x.q && !x.a2 && !x.notes), ...story.beats.filter(x => ['commands', 'right', 'long', 'many'].includes(x.k))]) if (picks.length < 8) place1(b);
  if (picks.length < 3) throw new Sorry(all.some(s => s.about.camera && s.own !== undefined && s.own >= 0 && s.own < 366 * 86400) ? ui.far : fill(ui.year, { year: story.year }));
  picks.sort((a, b) => a.snap.own! - b.snap.own!);

  const screen = async (snap: Snap, v: Seen, said: Said, say: string, id: string, spot: Spot): Promise<Kept> => {
    const { c, s } = await stand(snap.file, v.sight, said, spot), t = wall.cells[v.i]!, part = seen(t, s.mid); wall.put(v.i, c, 0, part.top * FINE, PW, part.h * FINE, performance.now()); const kept: Kept = { id, say, dark: s.lines[0]!.y < 300 ? s.ink === BLACK : bright(c), ground: middleColor(c), ink: s.ink, middle: !!said.middle, lines: s.lines, cell: v.i, mid: part.mid, pic: await jpeg(c) }; c.width = c.height = 0; await breathe(); return kept;
  };
  const shots = [await screen(first.snap, first.v, said0, [open_.a, open_.b, open_.c].filter(Boolean).join(' '), 'open', first.spot)]; for (const [i, p] of picks.entries()) shots.push(await screen(p.snap, p.v, p.said, p.say, p.beat?.k ?? `p${i + 1}`, p.spot));
  // the rest of the wall, from all over the year
  const rest = all.filter(s => !look.has(s)); for (let i = 0, step = 7; i < step; i++) for (let j = i; j < rest.length; j += step) await read(rest[j]!, false);
  if (bad.size) { const good = all.map((_, i) => i).filter(i => !bad.has(i)), to = new Map(good.map((i, k) => [i, k])); wall = wall.without(bad); told.wall(wall); for (const s of shots) { s.cell = to.get(s.cell!)!; s.mid = seen(wall.cells[s.cell]!, s.mid).mid; } }
  const e = ending(story), b = compose(e.said, 104), top = 110 + Math.max(0, (386 - 110 - 16 - b.h) / 2) * 0.35; shots.push({ id: 'end', say: e.say, dark: false, ground: GROUND, ink: WHITE, middle: true, lines: b.lines.map(l => ({ ...l, y: l.y + top })), mid: H / 2 });
  return { shots, n: wall.cells.length, wall };
}
