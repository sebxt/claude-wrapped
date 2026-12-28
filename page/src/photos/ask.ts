import { H, out, p, rem } from '../fit';
import { calm, layer, type Screen, type Shot } from '../screen';
import { fill, ui } from '../ui';
import { LEAST, MOST } from './make';
import { Wall, whole, type Cam } from './wall';

/** the wall stands lower as long as the button is above it */
export const LOW: Cam = { ...whole, y: H / 2 - 478 };
const words = (year: number) => fill(ui.choose, { a: LEAST, b: MOST, year });

/** The screen before the story: one sentence, one button, and what happens to the photos. Then the photos land on the wall one by one. */
export class Ask implements Screen {
  readonly el = layer('ask'); readonly end = 0.9; readonly shot: Shot; private rows: HTMLElement[] = []; private title = document.createElement('p'); private button = document.createElement('button'); private safe = document.createElement('p'); private box = document.createElement('input'); private count = document.createElement('div'); private n = document.createElement('b'); private of = document.createElement('p');
  /** nobody knows yet whether photos were kept from the last visit */ private open = false; private since = 0; private busy = 0; private t = 0; /** somebody goes back to it: the wall is on its way (Photos.change) */ flying = false; /** then the words wait until the wall has passed */ late = 0;
  constructor(year: number | null, ground: string, readonly ready: Promise<unknown>, private wall: () => Wall, /** the photos are there from the last visit */ private has: () => boolean, private chosen: (files: File[]) => void) {
    this.shot = { id: 'choose', say: year ? `${words(year)} ${ui.safe}` : '', dark: false, ground }; if (!year) { this.open = true; return; }   // the invented year has its photos: only the wall comes, and then the story begins
    const { el, title, button, safe, box, count, n, of } = this;
    title.className = 'say'; title.textContent = words(year).replace(/(\d+) (\S+) (\d+)/, '$1\u00a0$2\u00a0$3'); button.type = 'button'; button.textContent = ui.pick; safe.className = 'safe'; safe.textContent = ui.safe; count.className = 'count'; count.append(n, of); count.style.visibility = 'hidden';
    // iPhones and iPads turn HEIC into JPEG by themselves when only pictures are asked for; elsewhere HEIC files are named, or they could not be picked
    const phone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); box.type = 'file'; box.multiple = true; box.accept = phone ? 'image/*' : 'image/*,.heic,.heif'; box.hidden = true;
    button.addEventListener('click', () => { if (!this.busy) box.click(); }); box.addEventListener('change', () => { const f = [...(box.files ?? [])]; box.value = ''; if (f.length) chosen(f); });
    this.rows = [title, button, safe]; el.append(title, button, safe, count, box); void ready.then(() => { this.open = true; });
  }
  get waits() { return !this.has(); }
  /** the photos are being read: the number of those that lie on the wall */
  work(done: number, all: number) { if (!this.busy) this.busy = performance.now(); this.count.style.visibility = ''; for (const r of this.rows) r.style.visibility = 'hidden'; this.button.disabled = true; this.n.textContent = String(done); this.of.textContent = fill(ui.ready[done === 1 ? 0 : 1], { all }); this.shot.say = `${done} ${this.of.textContent}`; }
  /** it did not work: why, and the button once more */
  sorry(why: string) { this.busy = 0; this.count.style.visibility = 'hidden'; this.title.textContent = why; this.title.classList.toggle('long', why.length > 64); for (const r of this.rows) r.style.visibility = ''; this.button.disabled = false; this.el.setAttribute('aria-label', why); }
  draw(t: number) {
    this.t = t; if (!this.open) { for (const r of this.rows) r.style.opacity = '0'; this.since = t; return; } const s = calm.matches ? 9 : t - this.since - this.late;
    this.rows.forEach((r, i) => { const q = out(p(s, 0.05 + i * 0.08, 0.5), 4); r.style.opacity = q > 0 ? '1' : '0'; r.style.transform = q >= 1 ? '' : `translateY(${rem((1 - q) * (i < 2 ? 120 : 44))})`; });
    if (this.flying) return; const up = this.busy ? out((performance.now() - this.busy) / 500, 3) : 0; this.wall().draw({ ...whole, y: LOW.y + (whole.y - LOW.y) * up + (calm.matches ? 0 : (1 - out(p(s, 0, 0.7), 4)) * -330) });
  }
  /** the story begins: what stands here goes up and away */
  leave(t: number) { const q = calm.matches ? 1 : p(t, 0, 0.2); this.el.style.transform = `translateY(${rem(-(q ** 1.6) * 420)})`; if (q >= 1) this.el.style.visibility = 'hidden'; }
  hold() { /* it waits for the person anyway */ }
  async seek(t: number) { await this.ready; this.open = true; this.since = 0; this.draw(t); }
  free() { this.el.remove(); }
}
