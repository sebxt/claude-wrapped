import type { Music } from './music';
import { calm, type Look, type Screen } from './screen';

/** what the player tells the page around it */
export interface Around {
  /** a screen opens: its colors */ paint(s: Screen): void;
  /** somebody goes back from the first screen, or on from the last one */ over(dir: 1 | -1): void;
  /** the last screen has landed (true), or another one opens (false) */ last(on: boolean): void;
}
/** The story of one look: which screen stands, its clock, the bar on top, and when it moves on by itself. */
export class Player {
  i = -1; t = 0; cur: Screen | null = null; private old: Screen | null = null; private next: Screen | null = null; private moving = false;
  private lastTime = 0; private raf = 0; private stops = new Set<string>(); private due: number | null = null; private ended = false; /** seconds this screen waited for its film */ private lost = 0;
  /** somebody moves with a screen reader or the Tab key: nothing goes on by itself */ manual = false;
  constructor(readonly look: Look, private stage: HTMLElement, private bar: HTMLElement, private music: Music, private around: Around, private live: boolean, /** after the last screen it goes back by itself */ private back = false) {
    this.parts(); look.changed = go => { this.next?.free(); this.next = null; this.parts(); if (go !== undefined) this.open(go, 1); else [...this.bar.children].forEach((_, j) => this.fill(j, j < this.i ? 1 : 0)); };
  }
  private parts() { this.bar.replaceChildren(...this.look.shots.map(() => { const i = document.createElement('i'); i.append(document.createElement('b')); return i; })); }
  /** from = the start screen, for the first one */
  open(i: number, dir: 1 | -1 = 1, from?: Screen) {
    const n = this.next && this.next.shot === this.look.shots[i] ? this.next : this.look.make(i); if (this.next && this.next !== n) this.next.free(); this.next = null;
    if (this.moving) this.old?.free();
    this.old = this.cur ?? from ?? null; this.cur = n; this.i = i; this.t = 0; this.lost = 0; this.due = null; this.ended = false; this.around.last(false); this.old?.hold(true);
    this.stage.append(n.el); this.look.begin(n, this.old, dir); this.moving = true; this.around.paint(n); this.draw();
    [...this.bar.children].forEach((_, j) => this.fill(j, j < i ? 1 : 0)); this.stage.setAttribute('aria-label', n.shot.say);
    if (this.live) { this.go(); setTimeout(() => { if (this.cur !== n) return; for (const k of [1, 2, 3]) this.look.fetch(i + k); void n.ready.then(() => { if (this.cur === n && i + 1 < this.look.shots.length && !this.next && !n.waits) this.next = this.look.make(i + 1); }); }, 350); }
  }
  private fill(j: number, q: number) { const b = this.bar.children[j]?.firstElementChild as HTMLElement | undefined; if (b) b.style.transform = `scaleX(${q})`; }
  private draw() {
    const c = this.cur!; if (this.moving && this.look.change(this.t)) { this.moving = false; this.old?.free(); this.old = null; }
    c.draw(this.t); if (!this.ended && this.i === this.look.shots.length - 1 && this.t >= c.end + this.lost && !c.waits) { this.ended = true; this.around.last(true); }
  }
  /** everything has landed and the sentence has been read */
  get length() { const words = this.cur!.shot.say.split(/\s+/).length; return Math.max(this.cur!.end + 1.3, 0.7 + Math.max(2.2, 1.4 + words * 0.24)); }
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame); const dt = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000)); this.lastTime = now; if (this.stops.size || !this.cur) return;
    this.t += dt; this.draw(); if (this.cur.waits) return; if (this.cur.coming) this.lost += dt; const end = this.length + this.lost; this.fill(this.i, Math.min(1, this.t / end));
    if (this.t < end || this.manual || (!this.back && this.i >= this.look.shots.length - 1)) return;
    const beat = this.music.beat(); if (beat === null || (this.due !== null && beat > this.due)) this.step(1); else this.due ??= beat;   // with music the page turns on the next beat
  };
  private go() { if (this.raf) return; this.lastTime = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  step(by: 1 | -1) { if (by > 0 && this.cur?.waits) return; const to = this.i + by; if (to < 0 || to >= this.look.shots.length) this.around.over(by); else this.open(to, by); }
  hold(why: string, on: boolean) { const was = this.stops.size > 0; if (on) this.stops.add(why); else this.stops.delete(why); const is = this.stops.size > 0; if (was !== is) this.cur?.hold(is); }
  /** for the tools: the screen exactly t seconds after the tap */
  async seek(t: number) { this.t = t; const c = this.cur!; await c.ready; if ((this.moving || this.old) && this.look.change(t)) { this.moving = false; this.old?.free(); this.old = null; } await c.seek(t); this.fill(this.i, Math.min(1, t / this.length)); if (this.i === this.look.shots.length - 1) this.around.last(t >= c.end && !c.waits); }
  /** the story is over; the screen that stands is given back, so that it can leave */
  end() { cancelAnimationFrame(this.raf); this.raf = 0; const c = this.cur; this.cur = null; this.old?.free(); this.next?.free(); this.old = this.next = null; this.look.changed = undefined; this.look.free?.(); return c; }
  get state() { return { i: this.i, t: this.t, id: this.cur?.shot.id, end: this.cur?.end, length: this.cur ? this.length : 0, moving: this.moving, ended: this.ended, stops: [...this.stops], calm: calm.matches }; }
}
