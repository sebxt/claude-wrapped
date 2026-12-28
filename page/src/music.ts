import { at, has, soon } from './files';

export type LookName = 'blocks' | 'paper' | 'photos';
/** media/music/<look>.m4a: the second of the first beat, the part that is played again and again, and the length of a beat. */
const TUNE: Record<LookName, { from: number; loop: [number, number]; beat: number }> = { blocks: { from: 0.5, loop: [0.5, 128.5], beat: 0.5 }, paper: { from: 0.5, loop: [0.5, 96.5], beat: 0.5 }, photos: { from: 0.5, loop: [0.5, 80.5], beat: 0.5 } };
const file = (l: LookName) => `music/${l}.m4a`;

const LEVEL = 0.62;
/** The music: one piece for each look. A phone lets a page play sound only after a tap, so it begins with the tap that chooses the look. */
export class Music {
  private ctx: AudioContext | null = null; private master!: GainNode; private now: { look: LookName; src: AudioBufferSourceNode; gain: GainNode; /** a moment of the clock on which a beat fell */ zero: number } | null = null;
  private want: LookName | null = null; private on = true; private stops = new Set<string>(); private tunes = new Map<LookName, Promise<AudioBuffer>>();
  /** before anybody taps: loaded and unpacked, so that it begins with the tap */
  fetch(look: LookName) { if (has(file(look)) && window.OfflineAudioContext) void this.tune(look).catch(() => { this.tunes.delete(look); }); }
  private tune(look: LookName): Promise<AudioBuffer> {
    let t = this.tunes.get(look); if (!t) this.tunes.set(look, t = soon(at(file(look)), look, 0.5).then(b => { if (this.want && this.want !== look) throw new Error('another look was chosen'); return b.arrayBuffer(); }).then(b => new OfflineAudioContext(2, 1, 44100).decodeAudioData(b)));
    return t;
  }
  /** inside a tap or a key */
  wake() {
    if (!this.on || !window.AudioContext) return;
    if (!this.ctx) { const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) try { s.type = 'playback'; } catch { /* the switch at the side of the phone decides */ } this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.gain.value = LEVEL; this.master.connect(this.ctx.destination); }
    if (!this.stops.size && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    if (this.want && this.want !== this.now?.look) this.play(this.want);
  }
  /** the piece of this look, from its first beat; null = silence */
  play(look: LookName | null) {
    this.want = look; const c = this.ctx; if (!c) return; const fade = (n: NonNullable<Music['now']>, s: number) => { n.gain.gain.setTargetAtTime(0, c.currentTime, s / 3); n.src.stop(c.currentTime + s * 2); };
    if (!look) { if (this.now) fade(this.now, 0.5); this.now = null; return; }
    if (!has(file(look)) || this.now?.look === look) return; void soon(at(file(look)), look, -1);   // right after the first film
    void this.tune(look).then(b => {
      if (this.want !== look || this.now?.look === look) return; if (this.now) fade(this.now, 0.25);
      const m = TUNE[look], src = c.createBufferSource(), gain = c.createGain(), t = c.currentTime + 0.02; src.buffer = b; src.loop = true; src.loopStart = m.loop[0]; src.loopEnd = m.loop[1]; src.connect(gain).connect(this.master); src.start(t, m.from); this.now = { look, src, gain, zero: t };
      for (const k of [...this.tunes.keys()]) if (k !== look) this.tunes.delete(k);   // unpacked music is large
    }).catch(() => { this.tunes.delete(look); });
  }
  get sounds() { return this.on; }
  /** for the tools */
  get state() { return `${this.ctx?.state ?? 'none'} ${this.now?.look ?? '-'} ${(this.ctx?.currentTime ?? 0).toFixed(2)}`; }
  sound(on: boolean) { this.on = on; if (on) this.wake(); const c = this.ctx; if (!c) return; this.master.gain.setTargetAtTime(on ? LEVEL : 0, c.currentTime, 0.04); if (!on) setTimeout(() => { if (!this.on) void c.suspend(); }, 220); }
  hold(why: string, on: boolean) { if (on) this.stops.add(why); else this.stops.delete(why); const c = this.ctx; if (!c) return; if (this.stops.size) void c.suspend(); else if (this.on) void c.resume().catch(() => {}); }
  /** the number of the beat that is heard now; null when nothing plays */
  beat(): number | null { const c = this.ctx, n = this.now; return this.on && c && n && c.state === 'running' ? Math.floor((c.currentTime - (c.outputLatency || 0) - n.zero) / TUNE[n.look].beat) : null; }
}
