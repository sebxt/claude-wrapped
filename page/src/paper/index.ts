import { at, soon } from '../files';
import { H, out, p, rem } from '../fit';
import { played, say, type Beat, type Kind, type Story } from '../format';
import { calm, type Look, type Screen, type Shot } from '../screen';
import { able, type Scene } from './scene';
import { seen, type Light } from './sheet';
import { letters } from './type';
import { End } from './end';
import { Flip, Flip2 } from './flip';
import { Hello } from './hello';
import { Moods } from './moods';
import { Night } from './night';
import { Open } from './open';
import { Praise } from './praise';
import { Right } from './right';
import { Spell } from './spell';
import { Streak } from './streak';
import { Thanks } from './thanks';
import { Three, Three2, Three3 } from './three';
import { Undo } from './undo';
import { Word } from './word';
import { Words } from './words';

/** color and light = the bare table, before anything lies on it */
type Made = { new (shot: Shot, beat: Beat, story: Story): Scene; color: string; light: Partial<Light>; link?: number; /** the sheet above the ground */ tone?: { top: string } };
/** which moments have a scene. A new scene is one more name here. A moment that may stand more than once has one for each time. */
const SCENES: Partial<Record<Kind, Made | Made[]>> = { end: End, flip: [Flip, Flip2], hello: Hello, moods: Moods, night: Night, open: Open, praise: Praise, right: Right, spell: Spell, streak: Streak, thanks: Thanks, three: [Three, Three2, Three3], undo: Undo, word: Word, words: Words };
const bright = (c: string) => { const v = parseInt(c.slice(1), 16); return 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255) > 160; };

/** the first screen of a story, cut while the looks are still being chosen; and the one for which somebody has already asked */
let early: { beat: Beat; scene: Scene } | null = null, asked: Beat | null = null;

/** Paper: everything is cut from paper and lies on a table in the sun. The next sheet is pushed over the last one. */
export class Paper implements Look {
  readonly shots: Shot[]; private beats: Beat[]; private made: Made[] = []; private now: Screen | null = null; private from: Screen | null = null; private dir: 1 | -1 = 1; private far = H * 1.03;
  constructor(readonly story: Story) {
    this.beats = able() ? played(story, 'paper').filter(b => SCENES[b.k]).map(b => (b.q && b.c ? { ...b, c: undefined } : b)) : [];   // what came after a quote stands only in Blocks
    // a kind with several colors takes the one that its neighbors do not have
    const nth = this.beats.map((b, i) => this.beats.slice(0, i).filter(o => o.k === b.k).length), hues = (m?: Made) => (m ? [m.color, m.tone?.top] : []), left = new Map<Kind, Made[]>();
    this.beats.forEach((b, i) => {
      const all = [SCENES[b.k]!].flat(), free = left.get(b.k)?.length ? left.get(b.k)! : all, next = this.beats[i + 1], near = [hues(this.made[i - 1]), next && next.k !== b.k ? hues([SCENES[next.k]!].flat()[0]) : []];
      const clash = (m: Made) => near.reduce((n, v) => n + v.filter(c => c && hues(m).includes(c)).length, 0), made = free.reduce((a, m) => (clash(m) < clash(a) ? m : a)); this.made.push(made); left.set(b.k, free.filter(m => m !== made));
    });
    this.shots = this.beats.map((beat, i) => { const { color, light, link } = this.made[i]!, ground = seen(color, light); return { id: beat.k + (nth[i] ? nth[i]! + 1 : ''), say: say(beat, story), dark: bright(ground), ground, beat, link }; });
  }
  make(i: number): Scene { const shot = this.shots[i]!, beat = this.beats[i]!; if (!i) asked = beat; if (early?.beat === beat) { const { scene } = early; early = null; return scene; } return new this.made[i]!(shot, beat, this.story); }
  fetch(i: number) {
    const beat = this.beats[i]; void soon(at('paper/serif.bin'), 'paper', i).then(letters).then(() => { if (i || !beat || early?.beat === beat || asked === beat) return; early?.scene.free(); early = null; const scene = this.make(i); early = { beat, scene }; asked = null; void scene.warm(); });
  }
  begin(now: Screen, from: Screen | null, dir: 1 | -1) {
    this.now = now; this.from = from; this.dir = dir; if (!from) return; this.far = H * (0.53 + (parseFloat(getComputedStyle(now.el).getPropertyValue('--m')) || 1) / 2);
    const over = dir < 0 ? from : now; now.el.style.zIndex = over === now ? '2' : '1'; from.el.style.zIndex = over === from ? '2' : '1'; over.el.classList.add('over'); this.change(0);
  }
  change(t: number): boolean {
    const { now, from, dir, far } = this; if (!from || !now) return true;
    if (!calm.matches) {
      if (dir > 0) { const q = p(t, 0, 0.36); now.el.style.transform = q >= 1 ? '' : `translateY(${rem((1 - out(q, 3.6)) * far)})`; if (q < 1) return false; }
      else { const q = p(t, 0, 0.3); from.el.style.transform = `translateY(${rem(q ** 2.2 * far)})`; if (q < 1) return false; }
    }
    now.el.style.transform = ''; now.el.classList.remove('over'); now.el.style.zIndex = '1'; this.from = null; return true;
  }
}
