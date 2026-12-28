import { rem, W, H, TOP } from '../fit';
import type { Beat, Story } from '../format';
import { calm, layer, type Screen, type Shot } from '../screen';
import { Table, type View } from './gl';
import type { Sheet } from './sheet';
import { letters } from './type';

/** seconds from the tap to the first motion: by then the new sheet is well on its way over the old one */
const LEAD = 0.08;
/** what one turn of cutting may take, and the rest after it, in milliseconds: so the screen that stands goes on moving; and when the screen is already waited for */
const TURN = [5, 8] as const, HURRY = [12, 0] as const;
let one: Table | null = null, owner: Scene | null = null, alive = 0;
/** how much finer or coarser the paper is drawn while it moves: less than 1 on a phone that is too slow for more. At rest it is always drawn fully. */
let pace = 1;
export const table = () => (one ??= new Table());
/** can this browser draw paper? */
export const able = () => { try { table(); return true; } catch { return false; } };

/** One screen of the Paper look. A scene says what is cut (`cut`) and where every piece is at a moment (`move`); everything else is done here. */
export abstract class Scene implements Screen {
  readonly el = layer('paper'); readonly ready: Promise<unknown>; protected sheet!: Sheet;
  private still: HTMLCanvasElement | null = null; private kept = false; private built = false; private hurry = false; private late: number | null = null; private last = NaN; private view: View | null = null; private gone = false; private steps: number[] = []; private before = 0;
  constructor(readonly shot: Shot, protected readonly beat: Beat, protected readonly story: Story) {
    alive++; this.el.style.backgroundColor = shot.ground; window.addEventListener('resize', this.changed); this.ready = letters().then(() => this.build());
  }
  /** the seconds its motion takes */ protected abstract readonly dur: number;
  /** Cuts all pieces and gives back the sheet on which they lie. `yield` now and then: there the work may rest for a moment. */ protected abstract cut(): Generator<void, Sheet>;
  /** Lays every piece where it is t seconds after the first motion. A pure function of t; from `dur` on everything lies at rest: `set()` for every piece. */ protected abstract move(t: number): void;
  private async build() {
    const g = this.cut(); for (let from = performance.now(); ;) { if (this.gone) return; const r = g.next(); if (r.done) { this.sheet = r.value; break; } const [work, rest] = this.hurry ? HURRY : TURN; if (performance.now() - from > work) { await new Promise(y => setTimeout(y, rest)); from = performance.now(); } }
    this.sheet.seal(); this.sheet.upload(table()); this.built = true;
  }
  /** made before anybody asks for it: it is drawn once, unseen, so that the graphics chip has everything ready */
  async warm() { await this.ready; if (this.gone || owner) return; table().draw(this.sheet, this.look(1)); this.view = null; }
  get end() { return calm.matches ? 0 : LEAD + (this.late ?? 0) + this.dur; }
  private changed = () => { this.view = null; this.kept = false; this.last = NaN; };
  /** the whole stage and a little more, so that the table fills every phone. k = pixels per point */
  private look(k: number): View {
    if (!this.view) { const m = parseFloat(getComputedStyle(this.el).getPropertyValue('--m')) || 1, css = parseFloat(getComputedStyle(document.documentElement).fontSize) / 10; this.view = { x: (W - W * m) / 2, y: -TOP + (H - H * m) / 2, w: W * m, h: H * m, k: Math.min(3, Math.max(2, css * (window.devicePixelRatio || 1))) }; }
    return { ...this.view, k: this.view.k * k };
  }
  private fits(c: HTMLCanvasElement) { const v = this.look(1); c.style.cssText = `left:${rem(v.x)};top:${rem(v.y + TOP)};width:${rem(v.w)};height:${rem(v.h)}`; return c; }
  /** a picture of what lies here now, for the time when the one table shows another screen */
  private keep() {
    if (this.kept || !this.built || Number.isNaN(this.last)) return; const T = table(); T.draw(this.sheet, this.look(1)); const c = (this.still ??= document.createElement('canvas')); c.className = 'cut'; if (c.width !== T.canvas.width || c.height !== T.canvas.height) { c.width = T.canvas.width; c.height = T.canvas.height; } c.getContext('2d')!.drawImage(T.canvas, 0, 0); this.fits(c); if (!c.isConnected) this.el.prepend(c); this.kept = true;
  }
  draw(t: number) {
    if (!this.built) { this.hurry = true; return; } this.late ??= Math.max(0, t - LEAD); const T = table(); if (T.lost) return;
    if (owner !== this) { owner?.keep(); owner = this; this.fits(T.canvas); this.el.append(T.canvas); this.last = NaN; this.steps = []; this.before = 0; }
    const s = calm.matches ? this.dur : Math.min(this.dur, Math.max(0, t - LEAD - this.late)), now = performance.now();
    if (s === this.last && T.life === this.sheet.life) { if (s >= this.dur && !this.kept && now - this.before > 200) { this.keep(); this.before = now; } return; }
    if (s < this.dur && this.before) { this.steps.push(now - this.before); if (this.steps.length === 14) { const slow = this.steps.sort((a, b) => a - b)[9]!; if (slow > 25 && pace > 0.55) pace *= 0.8; this.steps = []; } }
    this.before = now; this.last = s; this.kept = false; this.move(s); if (!this.view) this.fits(T.canvas); T.draw(this.sheet, this.look(s >= this.dur ? 1 : pace));
  }
  hold() { /* it is a function of the player's clock */ }
  async seek(t: number) { await this.ready; this.late = 0; this.draw(t); }
  free() { if (this.gone) return; this.gone = true; window.removeEventListener('resize', this.changed); if (this.built) this.sheet.free(); if (owner === this) { owner = null; one?.canvas.remove(); } this.el.remove(); if (!--alive) one?.rest(); }
}
