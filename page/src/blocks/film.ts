import { at, has, own, picture } from '../files';

const hevc = document.createElement('video').canPlayType('video/mp4; codecs="hvc1.2.4.L150.B0"') !== '';
/** the file of a film for this browser, and the same film for a browser that says it can play the first one and then cannot */
export const file = (name: string, second = !hevc) => at(`blocks/${name}${second ? '_h264' : ''}.mp4`), still = (name: string) => at(`blocks/${name}.webp`), made = (name: string) => has(`blocks/${name}.webp`);
/** a film that has not begun this many seconds after its time is given up, and the finished picture is shown */
const PATIENCE = 3;

/** Video elements that were played inside a tap. An iPhone that saves its battery plays only those, so they are kept and used again. */
const pool: HTMLVideoElement[] = [];
export function element() {
  const v = document.createElement('video'); v.className = 'pic'; v.muted = v.defaultMuted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.disablePictureInPicture = true; v.tabIndex = -1;
  v.setAttribute('disableremoteplayback', ''); v.setAttribute('x-webkit-airplay', 'deny'); return v;
}
/** call it inside a tap */
export function bless() { while (pool.length < 5) pool.push(element()); for (const v of pool) { void v.play().catch(() => {}); v.pause(); } }

/** A film, played once: to its last picture, or to the second `dur` when it is to stop there. */
export class Film {
  readonly video = pool.pop() ?? element(); readonly ready: Promise<unknown>;
  private started = false; private seen = false; private held = false; private done: HTMLImageElement | null = null; private gone = false; private due = -1; private stood = -1; private call = 0; private ears = new AbortController();
  constructor(private name: string, private dur: number, private host: HTMLElement, private end = name, private stop = false) {
    const v = this.video, signal = this.ears.signal; v.style.visibility = 'hidden'; host.append(v);
    let second = !hevc; const load = () => own(file(name, second)).then(u => { if (!this.gone) v.src = u; });
    v.addEventListener('error', () => { if (this.gone || !v.src) return; if (!second) { second = true; const go = this.started; void load().then(() => { if (go) this.play(); }); } else this.finished(); }, { signal });
    this.ready = load();
  }
  /** the last picture instead of the film */
  finished() { if (this.done) return; const im = this.done = new Image(); im.className = 'pic'; im.alt = ''; im.style.visibility = 'hidden'; this.host.insertBefore(im, this.video.nextSibling); void picture(still(this.end), im).then(() => { im.style.visibility = ''; }); }
  private show = () => { if (!this.seen) { this.seen = true; this.video.style.visibility = ''; } };
  private play() { const v = this.video; if ('requestVideoFrameCallback' in v) this.call = v.requestVideoFrameCallback(this.show); else (v as HTMLVideoElement).addEventListener('timeupdate', this.show, { once: true, signal: this.ears.signal }); void v.play().catch(e => { if ((e as Error).name === 'NotAllowedError') this.finished(); }); }
  /** t = seconds since the first picture was due */
  draw(t: number) {
    this.due = t; if (this.done || t < 0) return;
    if (!this.started && this.video.src && !this.held) { this.started = true; this.play(); }
    // the picture stands still for a moment before the stop, so the last hundredths can be skipped: a film that is told to pause runs on for a picture or two
    if (this.stop && this.seen && this.stood < 0 && this.video.currentTime >= this.dur - 0.03) { this.stood = t; this.video.pause(); this.video.currentTime = this.dur; }
    if (!this.seen && t > PATIENCE) this.finished();
  }
  /** a slow line: it should have begun, and it is not here yet */
  get late() { return this.due > 0.3 && !this.seen && !this.done; }
  /** the film's own clock; null while there is no film to go by */
  get time(): number | null { return this.done ? null : this.stood >= 0 ? this.dur + this.due - this.stood : this.seen ? (this.video.ended ? this.dur : this.video.currentTime) : 0; }
  hold(on: boolean) { this.held = on; if (!this.started || this.done || this.stood >= 0) return; if (on) this.video.pause(); else if (!this.video.ended) void this.video.play().catch(() => {}); }
  async seek(t: number) {
    const v = this.video; await this.ready; if (v.readyState < 2) await new Promise(r => { v.addEventListener('loadeddata', r, { once: true }); v.load(); });
    const to = Math.max(0, Math.min(this.dur, t)) + 1 / 240; this.started = true; if (Math.abs(v.currentTime - to) > 1e-4) await new Promise(r => { v.addEventListener('seeked', r, { once: true }); v.currentTime = to; });
    this.seen = true; v.style.visibility = t < 0 ? 'hidden' : '';
  }
  free() { if (this.gone) return; this.gone = true; const v = this.video; this.ears.abort(); if (this.call) v.cancelVideoFrameCallback(this.call); v.pause(); v.removeAttribute('src'); v.load(); v.remove(); v.style.visibility = ''; if (pool.length < 6) pool.push(v); }
}
