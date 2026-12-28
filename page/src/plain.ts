import { H, p, rem } from './fit';
import { say, type Story } from './format';
import { layer, type Look, type Screen, type Shot } from './screen';

/** A look with nothing but the words on a color. It stands for Paper and Photos until they are there. */
class Plain implements Look {
  readonly shots: Shot[]; private now: Screen | null = null; private from: Screen | null = null;
  constructor(story: Story, colors: string[], kinds: string[]) { this.shots = story.beats.filter(b => kinds.includes(b.k)).map((b, i) => ({ id: b.k, say: say(b, story), dark: false, ground: colors[i % colors.length]!, beat: b })); }
  make(i: number): Screen { const shot = this.shots[i]!, el = layer('plain'); el.style.backgroundColor = shot.ground; const t = document.createElement('p'); t.textContent = shot.say; el.append(t); return { shot, el, end: 0.4, ready: Promise.resolve(), draw() {}, hold() {}, async seek() {}, free() { el.remove(); } }; }
  fetch() { /* nothing */ }
  begin(now: Screen, from: Screen | null) { this.now = now; this.from = from; if (from) { now.el.style.zIndex = '2'; from.el.style.zIndex = '1'; } this.change(0); }
  change(t: number) { if (!this.from || !this.now) return true; const q = p(t, 0, 0.3); this.now.el.style.transform = q >= 1 ? '' : `translateY(${rem((1 - q) ** 3 * H)})`; if (q < 1) return false; this.from = null; return true; }
}
export class Paper extends Plain { constructor(s: Story) { super(s, ['#E75824', '#1450D8', '#157F4B', '#C2321F'], ['open', 'hello', 'word', 'praise', 'flip', 'moods', 'spell', 'thanks', 'night', 'streak', 'undo', 'three', 'words', 'right', 'end']); } }
export class Photos extends Plain { constructor(s: Story) { super(s, ['#5783C6', '#2F6BB5'], ['open', 'end']); } }
