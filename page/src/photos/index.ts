import type { Story } from '../format';
import { at, soon } from '../files';
import { cl, H, out, rem, smooth, W } from '../fit';
import { calm, layer, type Look, type Screen, type Shot } from '../screen';
import { ui } from '../ui';
import { Ask, LOW } from './ask';
import { keep, kept, sample, SAMPLE } from './keep';
import { GROUND, make, Sorry, type Kept, type Made } from './make';
import { Type } from './rise';
import { beyond, close, cutOff, flight, inside, Wall, whole, zoom, type Cam } from './wall';

const EMPTY = 126;   // places of the wall before anybody has chosen photos

/** a photo that fills the phone, with the type on it; or, at the end, only the type over the wall */
class PhotoScreen implements Screen {
  readonly el = layer('photo'); private type: Type; readonly ready: Promise<unknown>; /** seconds from the tap to the first line */ lead = 0; readonly cam: Cam; private url = '';
  constructor(readonly shot: Shot, readonly k: Kept, wall: Wall, lang: string) {
    const cell = k.cell === undefined ? undefined : wall.cells[k.cell]; this.cam = cell ? close(cell, k.mid) : whole; let ready: Promise<unknown> = Promise.resolve();
    if (k.pic) { const im = new Image(); im.className = 'pic'; im.alt = ''; im.src = this.url = URL.createObjectURL(k.pic); ready = im.decode().catch(() => {}); this.el.append(im); } this.ready = ready;
    this.type = new Type(k.lines, k.ink, k.middle, lang); this.el.append(this.type.el);
  }
  /** the moment the last word stands, from the tap on */
  get end() { return this.lead + this.type.end; }
  draw(t: number) { this.type.draw(calm.matches ? 1e6 : t - this.lead); }
  /** its place on the phone, seen from where one looks at the wall: it shrinks into its tile */
  lie(wall: Wall) {
    const s = this.el.style, c = this.k.cell === undefined ? undefined : wall.cells[this.k.cell]; if (!c) return; const v = wall.view(c.x + c.w / 2, c.y + c.h / 2), k = (c.w * v.z) / W, { mid } = this.k, y = v.y - (mid - H / 2) * k;
    if (Math.abs(k - 1) < 1e-4 && Math.abs(v.x - W / 2) < 0.01 && Math.abs(y - H / 2) < 0.01) { s.transform = s.clipPath = ''; return; }
    // where the pictures are drawn larger than their place (--m, fit.ts), everything lies that much further from the middle
    const half = (W * c.h) / c.w / 2, cut = cutOff(wall.cam.w, c.w), far = (x: number) => `calc(var(--m,1)*${rem(x)})`, side = (from: number, off: number) => `calc(${rem(from)} - var(--m,1)*${rem(from - off)})`;
    s.transform = `translate(${far(v.x - W / 2)},${far(y - H / 2)}) scale(${k.toFixed(5)})`; s.clipPath = `inset(${side(H / 2, (mid - half) * cut)} ${side(W / 2, 0)} ${side(H / 2, (H - mid - half) * cut)})`;
  }
  hold() { /* nothing here runs by itself */ }
  async seek(t: number) { await this.ready; this.draw(t); }
  free() { this.el.remove(); if (this.url) URL.revokeObjectURL(this.url); }
}

/** Photos: the person's own photos and what they wrote to Claude minutes before or after. The picture shrinks into the wall of all photos, the view flies along the year, and the next one grows until it fills the phone. */
export class Photos implements Look {
  shots: Shot[]; changed?: (go?: number) => void; private made: Made | null = null; private wall = new Wall(EMPTY, GROUND); private ask: Ask | null = null; private known: Promise<unknown>; private readonly first: Shot;
  private now: PhotoScreen | null = null; private left: Screen | null = null; private way: { s: number; at(q: number): Cam } | null = null; private time = 1; private gone = false;
  constructor(readonly story: Story, /** the invented story of the page, with photos that are free to use */ private readonly invented = false) {
    this.first = { id: 'choose', say: '', dark: false, ground: GROUND }; this.shots = [this.first];
    this.known = invented ? Promise.resolve() : kept(story).then(m => { if (m && !this.gone) this.show(m); });
  }
  private show(m: Made) { const old = this.wall; this.made = m; this.wall = m.wall; if (old.el.isConnected) { old.el.replaceWith(m.wall.el); this.wall.draw(old.cam); } this.shots = [...(this.invented ? [] : [this.first]), ...m.shots.map(k => ({ id: k.id, say: k.say, dark: k.dark, ground: k.ground, beat: this.story.beats.find(b => b.k === k.id) }))]; this.changed?.(this.invented ? 0 : 1); }
  private async choose(files: File[]) {
    const ask = this.ask; if (!ask) return; try {
      const m = await make(files, this.story, { wall: w => { const o = this.wall; this.wall = w; o.el.replaceWith(w.el); w.draw(o.cam); ask.work(0, w.cells.length); }, count: (n, all) => ask.work(n, all) }); if (this.gone) return;
      // the last photo lands before the story begins
      await new Promise(r => setTimeout(r, 420)); this.show(m); void keep(this.story, m);
    } catch (e) { if (!(e instanceof Sorry)) console.error(e); if (!this.gone) ask.sorry(e instanceof Sorry ? e.message : ui.broken); }
  }
  make(i: number): Screen {
    const k = this.made?.shots[i - (this.invented ? 0 : 1)], shot = this.shots[i]!; if (k) return new PhotoScreen(shot, k, this.wall, this.story.lang ?? 'en');
    if (this.invented) this.known = sample().then(m => { if (m && !this.gone) this.show(m); });
    const a = (this.ask = new Ask(this.invented ? null : this.story.year, GROUND, this.known, () => this.wall, () => !!this.made, f => { this.made = null; this.shots = [this.first]; this.changed?.(); void this.choose(f); })); this.shots[i] = Object.assign(this.first, a.shot); return a;
  }
  fetch() { if (!this.made) void soon(this.invented ? SAMPLE() : at('photos/person.bin'), 'photos', 0); }
  begin(now: Screen, from: Screen | null) {
    const stage = now.el.parentElement!; if (!this.wall.el.isConnected) stage.insertBefore(this.wall.el, stage.firstChild); this.left = from; now.el.style.zIndex = '1'; if (from) from.el.style.zIndex = '2';
    if (!(now instanceof PhotoScreen)) { this.now = null; this.way = null; if (from instanceof PhotoScreen) { this.way = zoom(from.cam, LOW); this.time = 0.7; if (now instanceof Ask) { now.flying = true; now.late = 0.28; } } this.wall.draw(from instanceof PhotoScreen ? from.cam : LOW); return; }
    const n = (this.now = now), f = from instanceof PhotoScreen ? from : null, end = n.k.cell === undefined, a = { ...(f && !this.way ? f.cam : this.wall.cam) };
    // the picture that leaves lies on top until both are tiles of the wall: then neither covers the other
    if (!f) now.el.style.zIndex = '2'; if (f?.k.cell === undefined && f) f.el.style.visibility = 'hidden';
    if (end || a.w > 200) this.way = zoom(a, n.cam);
    else { const way = flight(a, n.cam), c1 = this.wall.cells[n.k.cell!]!, c0 = this.wall.cells[f?.k.cell ?? n.k.cell!]!, b1 = beyond(c1, n.k.mid), b0 = beyond(c0, f?.k.mid ?? n.k.mid), more = (q: number) => { const m = smooth(q); return [c0.w + (c1.w - c0.w) * m, { up: b0.up + (b1.up - b0.up) * m, down: b0.down + (b1.down - b0.down) * m }] as const; }, i = inside(a, ...more(0)), dx = a.x - i.x, dy = a.y - i.y; this.way = { s: way.s, at: q => { if (q >= 1) return { ...n.cam }; const c = inside(way.at(q), ...more(q)), m = 1 - smooth(q / 0.3); return { x: c.x + dx * m, y: c.y + dy * m, w: c.w }; } }; }
    this.time = end ? 1.55 : 0.6 + 0.085 * this.way.s; n.lead = this.time - (end ? 0.4 : 0.2); if (calm.matches) { this.wall.draw(n.cam); n.lie(this.wall); this.way = null; } else this.change(0);
  }
  change(t: number): boolean {
    const { way, now, left } = this; if (!now) { if (!way || t >= this.time) { this.way = null; this.left = null; if (this.ask) this.ask.flying = false; return true; } this.wall.draw(way.at(out(t / this.time))); if (left instanceof PhotoScreen) left.lie(this.wall); return false; }
    if (left instanceof Ask) left.leave(t); if (!way) { this.left = null; return true; }
    // it leaves at once and comes to rest softly
    const q = cl(t / this.time), a = ((q * q) / (q + 0.1)) * 1.1, e = q >= 1 ? 1 : out(a, now.k.cell === undefined ? 3 : 2.5), cam = way.at(e), own = this.wall.cells[now.k.cell ?? 0]!.w;
    if (now.el.style.zIndex === '1' && (e > 0.5 || cutOff(cam.w, own) >= 1)) { now.el.style.zIndex = '2'; if (left) left.el.style.zIndex = '1'; }
    this.wall.draw(cam); now.lie(this.wall); if (left instanceof PhotoScreen) left.lie(this.wall); if (q < 1) return false; this.way = null; this.left = null; return true;
  }
  free() { this.gone = true; this.wall.el.remove(); }
}
