import { at, has, own, picture } from './files';
import { H, out, p, rem } from './fit';
import type { LookName } from './music';
import { calm, layer, type Screen, type Shot } from './screen';
import { ui } from './ui';
import { wallpaper } from './wallpaper';

/** The line that a person pastes into Claude, and where it may be broken on the screen. */
export const LINE = 'Clone github.com/sebxt/claude-wrapped and make my Claude Wrapped.';
const ROWS = ['Clone github.com/', 'sebxt/claude-wrapped', 'and make my', 'Claude Wrapped.'];

/** What stands on the start screen. three: the looks. line: the line to paste, and the looks under it with an invented story. friend: somebody opened the story of somebody else: two looks (the photos stay with the person whose story it is), and the line for their own. mine: a story without lines for photos: two looks, and the line for a friend. */
export type Mode = 'three' | 'line' | 'friend' | 'mine';
/** the bands, in points of the phone: where each begins and ends */
type Bands = { blocks: [number, number]; paper: [number, number]; photos?: [number, number]; paste?: [number, number] };
const TWO: Bands = { blocks: [0, 262], paper: [262, 458], paste: [458, H] };
const BANDS: Record<Mode, Bands> = { three: { blocks: [0, 305], paper: [305, 556], photos: [556, H] }, line: { paste: [0, 331], blocks: [331, 509], paper: [509, 684], photos: [684, H] }, friend: TWO, mine: TWO };
/** what stands above the line, and the points from the upper edge of its band to those words, to the line and to the button */
const PASTE: Record<Mode, { say: () => string[]; at: [number, number, number] }> = { three: { say: () => [], at: [0, 0, 0] }, line: { say: () => [ui.paste], at: [74, 111, 267] }, friend: { say: () => [`${ui.own}.`, ui.paste], at: [23, 91, 247] }, mine: { say: () => [ui.send], at: [38, 76, 234] } };
const NAMES: [LookName, string][] = [['blocks', 'Blocks'], ['paper', 'Paper'], ['photos', 'Photos']];
const hevc = document.createElement('video').canPlayType('video/mp4; codecs="hvc1.2.4.L150.B0"') !== '';
/** the pictures of the bands (media/start/<look>.webp, .mp4, _h264.mp4): their height at the full width, their color, and how much of what a lower band cuts off is cut off above */
const ART = { blocks: { h: 305, ground: '#2F86F0', up: 0.787 }, paper: { h: 251, ground: '#E75824', up: 0.447 } } as const;

/** copies in a tap; the old way where the new one is refused */
export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; t.readOnly = true; document.body.append(t); t.select(); t.setSelectionRange(0, text.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* it stays false */ } t.remove(); return ok;
}
/** a button that copies: it says so for a moment */
export function copier(label: () => string, text: () => string): HTMLButtonElement {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = label(); let timer = 0;
  b.addEventListener('click', () => { void copy(text()).then(ok => { if (!ok) return; b.textContent = ui.copied; clearTimeout(timer); timer = window.setTimeout(() => { b.textContent = label(); }, 1800); }); }); return b;
}

/** The first thing one sees: three bands, each made of its own look, each with its name. One tap chooses. Without a story the line to paste stands above them, and they play an invented one. */
export class Start implements Screen {
  readonly el = layer('start'); readonly end = 1.4; readonly ready: Promise<unknown>; readonly shot: Shot;
  private word = document.createElement('div'); private wall: HTMLElement; private films: HTMLVideoElement[] = []; private t = 0; private raf = 0;
  constructor(mode: Mode, pick: (l: LookName) => void) {
    const edge = BANDS[mode], all: Promise<unknown>[] = []; this.shot = { id: 'start', say: mode === 'three' ? 'Choose Blocks, Paper or Photos.' : '', dark: false, ground: edge.paste?.[0] === 0 ? '#FFC42E' : ART.blocks.ground };
    if (edge.paste) this.el.append(this.paste(mode, edge.paste));
    for (const l of ['blocks', 'paper'] as const) {
      const a = ART[l], [top, end] = edge[l], h = end - top, b = document.createElement('div'), box = document.createElement('div'), im = new Image(); b.className = 'band'; b.style.cssText = `top:${rem(top)};height:${rem(h)};background:${a.ground}`;
      box.className = 'art'; box.style.cssText = `top:${rem(edge.blocks[0] ? (h - a.h) * a.up : l === 'paper' ? (h - a.h) * a.up : 0)};height:${rem(a.h)}`; im.alt = ''; box.append(im); b.append(box); this.el.append(b);
      if (has(`start/${l}.webp`)) all.push(picture(at(`start/${l}.webp`), im));
      const film = `start/${l}${hevc ? '' : '_h264'}.mp4`; if (!has(film) || calm.matches) continue; im.style.visibility = 'hidden'; const v = document.createElement('video'); v.muted = v.defaultMuted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.tabIndex = -1; v.disablePictureInPicture = true;
      v.addEventListener('error', () => { im.style.visibility = ''; v.remove(); }); all.push(own(at(film)).then(u => { v.src = u; })); box.append(v); this.films.push(v);
    }
    this.wall = edge.photos ? wallpaper() : document.createElement('div');
    if (edge.photos) { const band = document.createElement('div'), [top, end] = edge.photos, low = mode === 'line'; band.className = 'band photos-band'; band.style.cssText = `top:${rem(top)};height:${rem(end - top)}`; this.word.className = 'photos-word'; this.word.style.top = rem(low ? 15 : 26); this.word.textContent = 'Photos'; this.wall.style.top = rem(low ? 104 : 118); band.append(this.wall, this.word); this.el.append(band); }
    NAMES.forEach(([name, label]) => { const at = edge[name]; if (!at) return; const b = document.createElement('button'), [top, end] = at; b.type = 'button'; b.className = 'pick'; b.setAttribute('aria-label', label); b.dataset.look = name; b.style.cssText = `top:${rem(top)};height:${rem(end - top)}`; b.addEventListener('click', () => pick(name)); this.el.append(b); });
    this.ready = Promise.all(all);
  }
  private paste(mode: Mode, [top, end]: [number, number]): HTMLElement {
    const d = document.createElement('div'), a = document.createElement('p'), l = document.createElement('p'), c = copier(() => ui.copy, () => LINE), { say, at } = PASTE[mode]; d.className = 'paste'; d.style.cssText = `top:${rem(top)};height:${rem(end - top)}`; a.style.top = rem(at[0]); l.style.top = rem(at[1]); c.style.top = rem(at[2]); l.className = 'line'; l.setAttribute('aria-label', LINE);
    for (const [q, rows] of [[a, say()], [l, ROWS]] as const) rows.forEach((r, i) => { if (i) q.append(document.createElement('br')); q.append(r); }); d.append(a, l, c); return d;
  }
  /** its own small motion, once */
  play() { this.t = 0; this.draw(0); let last = performance.now(); const f = (now: number) => { this.t += Math.min(0.1, (now - last) / 1000); last = now; this.draw(this.t); if (this.t < this.end) this.raf = requestAnimationFrame(f); }; void this.ready.then(() => { for (const v of this.films) { v.currentTime = 0; void v.play().catch(() => { (v.previousElementSibling as HTMLElement | null)?.style.removeProperty('visibility'); v.remove(); }); } last = performance.now(); this.raf = requestAnimationFrame(f); }); }
  draw(t: number) { const q = calm.matches ? 1 : out(p(t, 0.35, 0.7), 4), k = calm.matches ? 1 : out(p(t, 0.3, 0.6), 4); this.wall.style.transform = q >= 1 ? '' : `translateY(${rem((1 - q) * 330)})`; this.word.style.transform = k >= 1 ? '' : `translateY(${rem((1 - k) * 330)})`; }
  hold() { /* it waits for a tap anyway */ }
  async seek(t: number) { await this.ready; for (const v of this.films) { if (v.readyState < 2) await new Promise(r => v.addEventListener('loadeddata', r, { once: true })); await new Promise(r => { v.addEventListener('seeked', r, { once: true }); v.currentTime = Math.min(v.duration - 0.01, t + 1 / 240); }); } this.draw(t); }
  free() { cancelAnimationFrame(this.raf); for (const v of this.films) { v.pause(); v.removeAttribute('src'); v.load(); } this.el.remove(); }
}
