import { at, picture, soon } from '../files';
import { H, p, rem } from '../fit';
import { played, quotes, say, type Beat, type Story } from '../format';
import { lay, type Laid, type Line, type Zone } from '../lines';
import { calm, layer, type Look, type Screen, type Shot } from '../screen';
import { file, Film, made, still } from './film';
import { base, gone, mask } from './island';
import { initials, PARTS, Towers, year, type Year } from './months';
import { along, reel, SCENES, type Curve, type Scene } from './scenes';
import { Type, type Fall } from './type';

/** seconds from the tap to the first picture of the film: the change to the new screen is under way by then */
const LEAD = 0.12;
/** seconds from word to word of a quote, and from line to line of a sentence */
const PACE = 0.05, NEXT = 0.06;

/** 48212 -> 48,212, with the separators of the person's language */
export const digits = (n: number, lang = 'en') => { try { return n.toLocaleString(`${lang}-u-nu-latn`); } catch { return n.toLocaleString('en'); } };
/** the film of a scene for this story */
const filmOf = (scene: Scene, b: Beat, s: Story) => { const r = reel(scene, b); return b.k === 'end' ? { ...r, name: base(s), end: base(s) } : r; };
const ended = (t: string) => /[.?!…:]["”»“«’]?$/.test(t);

/** the words of a beat on their places. Everything between the marks is the person's own */
export function typeset(b: Beat, s: Story, scene: Scene, more: Partial<Zone> = {}): Laid {
  const [l, r] = quotes(s), num = b.n !== undefined, big = num ? digits(b.n!, s.lang) + (b.u ? ` ${b.u}` : '') : b.q ? `${l}${b.b}${r}` : b.b!;
  return lay({ a: b.a, b: big, c: b.c, num: num || !!scene.one && !b.q, count: num, lang: s.lang }, { ...scene, ...(b.q && scene.said ? { b: scene.said } : {}), zone: { ...scene.zone, ...more } });
}
/** The sentence before falls into the sky first, the quote or the number right after it, word by word, then the rest. early = the lines that come with the tap and do not wait for the film */
function falls(q: Laid, b: Beat, s: Story, scene: Scene, count: Curve | undefined = typeof scene.count === 'function' ? scene.count(b) : scene.count): { list: Fall[]; early: boolean[] } {
  const { land } = scene, list: Fall[] = [], early: boolean[] = []; let said = -1; const add = (at: number | number[], more: Partial<Fall> = {}) => { list.push({ at, from: list.length ? 5 : 14, ...more }); early.push((typeof at === 'number' ? at : at[0]!) <= 0.5); };   // the first line falls out of the empty sky; the others only a little, so that no word falls through the line above
  q.a.forEach((_, i) => add((land.a ?? 0.05) + i * NEXT));
  if (b.n !== undefined && (count || scene.steps)) {
    const n = b.n, tail = b.u ? ` ${b.u}` : '', named = scene.stop ? Math.max(0, ...(b.c?.match(/\d[\d.,\u00A0\u202F’']*\d/g) ?? []).map(t => +t.replace(/\D/g, ''))) : 0, stop = named > n * 0.4 && named < n ? { at: scene.stop!, n: named } : null;
    const steps = scene.steps, top = steps ? Math.max(0, steps.findLastIndex(q => q[1] <= n)) : 0, most = steps?.at(-1)![1] ?? 0, one = scene.last;
    // more than the film has: from the twelfth on every step is larger by the same part
    const step = (t: number) => { const k = steps!.findLastIndex(q => q[0] <= t), v = steps![Math.max(0, k)]![1]; return k >= top ? n : n <= most || v <= 12 ? v : 12 * (n / 12) ** (Math.log(v / 12) / Math.log(most / 12)); };
    const value = (t: number) => {
      if (steps) return Math.min(n, Math.floor(step(t) + 1e-6)); if (one && t >= one) return n;
      const hit = scene.hits?.filter(h => h[0] <= t).at(-1)?.[1] ?? 0, x = along(count!, t), all = one ? n - 1 : n, v = stop ? (x <= stop.at ? (x / stop.at) * stop.n : stop.n + ((x - stop.at) / (1 - stop.at)) * (n - stop.n)) : x * all; return Math.min(all, Math.max(hit, Math.floor(v + 1e-6)));
    };
    add(land.b, { number: t => digits(value(t), s.lang) + tail, until: one ?? (steps ? steps[top]![0] : count!.at(-1)![0]), keep: scene.zone.left !== undefined ? 'left' : 'middle' });
  } else {
    let over = false; const words = q.b.flatMap(l => l.words.map(w => w.t)), turn = land.rest ? words.findLastIndex((w, i) => i < words.length - 1 && ended(w)) : -1; let k = 0;   // the second sentence waits
    q.b.forEach((l, i) => add(l.words.map((_, j) => { let at = Math.max(said + PACE, j ? 0 : land.b + (over ? 0 : i * (land.step ?? 0))); if (turn >= 0 && k > turn) at = Math.max(at, land.rest!); if (k === turn) over = true; k++; return (said = at); })));
  }
  // what came after a quote waits until the quote has been read
  let rest = false, c = land.c ?? (b.q ? Math.max(1.3, said + 0.3 + 0.11 * q.b.reduce((n, l) => n + l.words.length, 0)) : 0.3); q.c.forEach((l, i) => { add(c); c += NEXT; if (land.rest && !rest && i < q.c.length - 1 && ended(l.text)) { rest = true; c = Math.max(c, land.rest); } });
  return { list, early };
}

class BlocksScreen implements Screen {
  readonly el = layer('blocks'); readonly end: number; readonly ready: Promise<unknown>; readonly type: Type; private film: Film | null = null; /** the last screen: nature where a place stands that this story did not have */ private land: Film | null = null; private cut = ''; private early: boolean[]; private towers: Towers | null = null;
  constructor(readonly shot: Shot, story: Story, scene: Scene) {
    const b = shot.beat!, film = filmOf(scene, b, story), { name, end } = film; let y: Year | null = null; this.el.style.backgroundColor = scene.ground; const wait: Promise<unknown>[] = [];
    if (made(name)) { if (calm.matches) { const im = new Image(); im.className = 'pic'; im.alt = ''; this.el.append(im); wait.push(picture(still(end), im)); } else { this.film = new Film(name, film.dur, this.el, end, film.stop); wait.push(this.film.ready); } }
    if (b.k === 'end' && made('end-land') && gone(story).length) {
      const over = document.createElement('div'); over.className = 'land'; this.el.append(over); wait.push(mask(story).then(u => { this.cut = u; over.style.setProperty('-webkit-mask-image', `url(${u})`); over.style.setProperty('mask-image', `url(${u})`); }));
      if (calm.matches) { const im = new Image(); im.className = 'pic'; im.alt = ''; over.append(im); wait.push(picture(still('end-land'), im)); } else { this.land = new Film('end-land', film.dur, over); wait.push(this.land.ready); }
    }
    if (b.m) { y = year(b.m); this.towers = new Towers(y, initials(story.lang)); this.el.append(this.towers.el); wait.push(this.towers.ready); }
    const laid = typeset(b, story, scene, y?.zone), q = falls(laid, b, story, scene, y?.count); this.early = q.early; this.type = new Type([...laid.a, ...laid.b, ...laid.c], q.list); this.el.append(this.type.el);
    this.ready = Promise.all(wait); this.end = calm.matches ? 0 : LEAD + Math.max(y ? y.end : film.dur, this.type.end);
  }
  draw(t: number) {
    if (calm.matches) { this.type.draw(() => 1e6, 1e6); this.towers?.draw(1e6); return; }
    const f = t - LEAD; this.film?.draw(f); this.land?.draw(f); const own = this.film?.time ?? f; this.paint(t, own);
  }
  private paint(t: number, own: number) { this.type.draw(i => (this.early[i] ? t : own), own); this.towers?.draw(own); }
  get coming() { return !!this.film?.late; }
  hold(on: boolean) { this.film?.hold(on); this.land?.hold(on); }
  async seek(t: number) { const f = t - LEAD; await this.film?.seek(f); await this.land?.seek(f); if (calm.matches) this.draw(t); else this.paint(t, f); }
  free() { this.film?.free(); this.land?.free(); if (this.cut) URL.revokeObjectURL(this.cut); (this.towers as { free?(): void } | null)?.free?.(); this.el.remove(); }
  /** for the tools */
  get lines(): Line[] { return this.type.lines; }
}

/** Blocks: the old picture falls out of the frame, and the new sky was behind it. */
export class Blocks implements Look {
  readonly shots: Shot[]; private now: Screen | null = null; private from: Screen | null = null; private dir: 1 | -1 = 1;
  constructor(private story: Story) { this.shots = played(story, 'blocks').flatMap(b => { const s = SCENES[b.k]; return s ? [{ id: b.k, say: say(b, story), dark: !!s.dark, ground: s.ground, beat: b }] : []; }); }
  make(i: number): Screen { const s = this.shots[i]!; return new BlocksScreen(s, this.story, SCENES[s.beat!.k]!); }
  fetch(i: number) {
    const s = this.shots[i]; if (!s) return; if (s.beat!.m) { for (const f of PARTS) void soon(at(`blocks/months-${f}.webp`), 'blocks', i); return; }
    const { name, end } = filmOf(SCENES[s.beat!.k]!, s.beat!, this.story); if (made(name)) void soon(calm.matches ? still(end) : file(name), 'blocks', i);
    if (s.beat!.k === 'end' && made('end-land') && gone(this.story).length) { void soon(calm.matches ? still('end-land') : file('end-land'), 'blocks', i); void soon(at('blocks/island.webp'), 'blocks', i); }
  }
  begin(now: Screen, from: Screen | null, dir: 1 | -1) { this.now = now; this.from = from; this.dir = dir; if (!from) return; now.el.style.zIndex = '1'; from.el.style.zIndex = '2'; from.el.classList.add('over'); this.change(0); }
  change(t: number): boolean {
    const { now, from, dir } = this; if (!from || !now || calm.matches) return true;
    const q = p(t, 0, 0.26); from.el.style.transform = `translateY(${rem(dir * q * q * H * 1.03)})`; if (q < 1) return false;
    this.from = null; return true;
  }
}
