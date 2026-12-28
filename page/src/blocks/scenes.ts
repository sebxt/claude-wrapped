import type { Beat, Kind } from '../format';
import type { Plan3 } from '../lines';

/** A curve through points: [seconds of the film, share of the number that is shown then, 0 to 1]. */
export type Curve = [number, number][];
/** One scene of Blocks. Everything of the picture is in the film; the type lies over it and is laid out live. Places are points of the phone (402 x 874), sizes are those of the approved screens. */
export interface Scene extends Plan3 {
  /** the film: media/blocks/<film>.mp4 (H.265), <film>_h264.mp4, and its last picture <film>.webp */ film: string | ((b: Beat) => string);
  /** its length in seconds */ dur: number;
  /** the color of its first picture: the plain sky */ ground: string; /** the type and the story bar are dark */ dark?: boolean;
  /** When the lines land, in seconds of the film: the sentence before, the big part (and how much later each of its lines may begin), the sentence after. The words of a quote always come one after the other.
   *  rest: when the second sentence lands, of the big part or, where there is one, of the sentence after it */
  land: { a?: number; b: number; step?: number; c?: number; rest?: number };
  /** the number counts with something in the film. hits: the first few, one by one. last: the second at which the last one comes, alone */ count?: Curve | ((b: Beat) => Curve); hits?: [number, number][]; last?: number;
  /** [second, how many there are from then on]: the film stops where there are as many as the number says */ steps?: [number, number][];
  /** the big part is short and stays on one line */ one?: true;
  /** the size of the big part where it is a quote instead of that */ said?: Plan3['b'];
  /** the number stops for a moment at the number that the sentence after it names */ stop?: number;
}

/** how many of the blocks of a heap have come down */
const HEAP: Curve = [[1.75, 0], [1.85, 0.018], [1.95, 0.053], [2.05, 0.101], [2.15, 0.163], [2.25, 0.235], [2.35, 0.318], [2.45, 0.41], [2.55, 0.513], [2.65, 0.623], [2.75, 0.745], [2.85, 0.885], [2.95, 0.959], [3.05, 1]];
const PILE: Curve = [[1.75, 0], [1.85, 0.06], [1.95, 0.108], [2.05, 0.157], [2.15, 0.217], [2.25, 0.289], [2.35, 0.349], [2.45, 0.422], [2.55, 0.494], [2.65, 0.566], [2.75, 0.675], [2.85, 0.831], [2.95, 0.916], [3.05, 1]];
const FEW = 150;

const WHITE = '#FFFFFF', INK = '#1D1A17';
/** the whole width between the margins of the page */
const WIDE = 362.6;
/** the lead lines of most scenes */
const LEAD = { fs: 27, lh: 1.16 };
/** the largest size of a quote */
const QUOTE = 66;
/** what came right after a quote, where the moment has it: the answer of Claude, or the next message */
const AFTER = { fs: 27, lh: 1.16, gap: 23, less: true } as const;

/** The scenes of Blocks. The numbers of `zone` leave every figure free: `bottom` is the last point over the highest thing that stands under the type. */
export const SCENES: Partial<Record<Kind, Scene>> = {
  open: {
    film: 'open', dur: 3.3, ground: '#2F86F0', ink: WHITE, zone: { top: 133.1, bottom: 293, width: WIDE, edge: { y: 236, width: 236 } },   // the clouds at both sides
    b: { fs: 67, lh: 0.94, gap: 0 }, c: { fs: 32, lh: 1.1, gap: 26.6 }, land: { b: 0.05, c: 0.24 },
  },
  hello: { film: 'hello', dur: 3.4, ground: '#6F66E8', ink: WHITE, zone: { top: 125.3, bottom: 350, width: WIDE }, a: LEAD, b: { fs: QUOTE, lh: 0.94, gap: 21.8 }, c: AFTER, land: { a: 0.05, b: 0.24, step: 0.08 } },
  basic: { film: 'basic', dur: 3.5, ground: '#12A18F', ink: WHITE, zone: { top: 125.3, bottom: 282, width: WIDE }, a: LEAD, b: { fs: QUOTE, lh: 0.94, gap: 22.9 }, land: { a: 0.05, b: 0.25, step: 0.08 } },
  commands: {
    film: 'commands', dur: 3.1, ground: '#2347D6', ink: WHITE, zone: { top: 125.2, bottom: 348, width: WIDE }, a: { fs: 26, lh: 1.16 }, b: { fs: 72, lh: 1, gap: 25.4 }, c: { fs: 39, lh: 1.1, gap: 29 }, land: { a: 0.05, b: 0.17, c: 0.23 },
    // it counts with the hops of Claude, each about three times as far as the one before
    count: [[0.58, 0], [0.64, 6.5e-6], [0.78, 6.5e-6], [0.84, 2.2e-5], [0.93, 2.2e-5], [0.99, 7.1e-5], [1.09, 7.1e-5], [1.15, 2.35e-4], [1.26, 2.35e-4], [1.32, 7.8e-4], [1.44, 7.8e-4], [1.5, 2.55e-3], [1.63, 2.55e-3], [1.69, 8.42e-3], [1.83, 8.42e-3], [1.89, 0.0278], [2.04, 0.0278], [2.1, 0.0918], [2.26, 0.0918], [2.32, 0.303], [2.5, 0.303], [2.56, 1]],
  },
  // its towers are drawn by the page: months.ts gives the zone, the count and the picture
  months: { film: 'months', dur: 4.3, ground: '#EE5F3B', ink: WHITE, zone: { top: 127.2, bottom: 289, left: 22, width: 272 }, a: { fs: 34.6, lh: 1.1 }, b: { fs: 73.5, lh: 1, gap: 18.9 }, c: { fs: 52, lh: 1.05, gap: 16.7 }, land: { a: 0.04, b: 0.1, c: 0.16 } },
  word: {
    // few: with less than 150 the heap is a small one, so that nobody sees a thousand and reads 40
    film: b => (b.mood === 'warm' ? 'word-warm' : 'word-hot') + (b.n! < FEW ? '-few' : ''), dur: 4.75, ground: '#FFC42E', dark: true, ink: INK, zone: { top: 125.6, bottom: 326, width: WIDE }, a: { fs: 29, lh: 1.1 }, b: { fs: 126, lh: 1, ls: -0.02, gap: 22 }, c: { fs: 44, lh: 1.05, gap: 22.1 }, land: { a: 0.05, b: 0.75, c: 0.8 },
    // three fall one by one, then all the others, and the last one alone on the top
    hits: [[0.75, 1], [1.25, 2], [1.75, 3]], last: 3.8, count: b => (b.n! < FEW ? PILE : HEAP),
  },
  lazy: { film: 'lazy', dur: 3.2, ground: '#0F93CC', ink: WHITE, zone: { top: 121.6, bottom: 326, width: WIDE }, a: { fs: 29, lh: 1.12 }, b: { fs: QUOTE, lh: 0.985, gap: 19.9 }, c: AFTER, land: { a: 0.05, b: 0.22, step: 0.08 } },
  tiny: { film: 'tiny', dur: 3.3, ground: '#3B7BF0', ink: WHITE, zone: { top: 121.5, bottom: 349, width: 365 }, a: { fs: 28, lh: 1.14 }, b: { fs: 91, lh: 0.94, gap: 15.7, even: true }, c: { fs: 26, lh: 1.2, gap: 38.2 }, land: { a: 0.05, b: 1, c: 1.72, rest: 2 } },
  many: {
    film: 'many', dur: 4.6, ground: '#16235C', ink: WHITE, zone: { top: 123.2, bottom: 340, width: WIDE }, a: { fs: 26, lh: 1.16 }, b: { fs: 112, lh: 1, gap: 22.1 }, c: { fs: 27, lh: 1.16, gap: 24.5 }, land: { a: 0.05, b: 0.75, c: 0.83 },
    // lamp after lamp goes on, and in the light of each one stands one more Claude; from the twelfth on it is a group
    steps: [[0.75, 2], [1, 3], [1.125, 4], [1.25, 5], [1.375, 6], [1.5, 7], [1.625, 8], [1.75, 9], [1.875, 10], [2, 11], [2.125, 12], [2.25, 14], [2.375, 16], [2.5, 19], [2.625, 23], [2.75, 28], [2.875, 34], [3, 42], [3.125, 52], [3.25, 64], [3.375, 80], [3.5, 102], [3.625, 126], [3.75, 160], [3.875, 206], [4, 279]],
  },
  mean: { film: 'mean', dur: 3.6, ground: '#D9622B', ink: WHITE, zone: { top: 123.3, bottom: 433.7, width: WIDE }, a: LEAD, b: { fs: QUOTE, lh: 0.945, gap: 16.8 }, c: AFTER, land: { a: 0.05, b: 0.3, step: 0.08, rest: 2 } },
  long: {
    film: 'long', dur: 3.62, ground: '#675589', ink: WHITE, zone: { top: 123.6, bottom: 366, width: WIDE }, a: { fs: 29, lh: 1.16 }, b: { fs: 71, lh: 1, gap: 20.4 }, c: { fs: 29, lh: 1.16, gap: 26.7 }, land: { a: 0.05, b: 0.25, c: 2.25 },
    // with every pair of torches that lights up
    count: [[0.75, 0], [1.07, 0.04], [1.25, 0.04], [1.57, 0.12], [1.75, 0.12], [2.07, 0.25], [2.25, 0.25], [2.57, 0.44], [2.75, 0.44], [3.07, 0.69], [3.25, 0.69], [3.57, 1]],
  },
  late: { film: 'late', dur: 3.6, ground: '#0F4C5C', ink: WHITE, zone: { top: 117.5, bottom: 358, width: WIDE }, a: { fs: 28, lh: 1.14 }, b: { fs: 79, lh: 0.88, gap: 16.6 }, c: AFTER, land: { a: 0.05, b: 0.28, step: 0.2 }, one: true, said: { fs: QUOTE, lh: 0.94, gap: 19.4 } },
  crowd: {
    film: 'crowd', dur: 4.5, ground: '#2F86F0', ink: WHITE, zone: { top: 119.3, bottom: 358, width: 367.5 }, a: LEAD, b: { fs: 101, lh: 1, gap: 18.1 }, c: { fs: 25.8, lh: 1.16, gap: 24.7 }, land: { a: 0.05, b: 0.75, c: 0.84, rest: 2.25 }, stop: 0.84,
    count: [[0.75, 0], [0.85, 0.0001], [0.95, 0.05], [1.05, 0.16], [1.15, 0.25], [1.35, 0.34], [1.55, 0.43], [1.75, 0.55], [1.95, 0.68], [2.15, 0.82], [2.22, 0.84], [2.62, 0.84], [2.75, 0.91], [2.85, 0.96], [2.95, 0.98], [3.15, 0.99], [3.22, 1]],
  },
  praise: { film: 'praise', dur: 3.4, ground: '#E86A12', ink: WHITE, zone: { top: 113.3, bottom: 407.4, width: WIDE }, a: LEAD, b: { fs: QUOTE, lh: 0.92, gap: 20.4 }, c: AFTER, land: { a: 0.05, b: 0.56, step: 0.24 } },
  end: { film: 'end', dur: 4.4, ground: '#2C7BE5', ink: WHITE, zone: { top: 133.1, bottom: 288, width: WIDE }, b: { fs: 67, lh: 0.94, gap: 0 }, c: { fs: 32, lh: 1.1, gap: 26.6 }, land: { b: 0.05, c: 0.24 } },
};
/** the film of a beat, the picture it ends on, and how long it runs. A film with steps stops a moment after its last step, when everything stands still again */
export function reel(s: Scene, b: Beat): { name: string; end: string; dur: number; stop: boolean } {
  const name = typeof s.film === 'string' ? s.film : s.film(b), k = s.steps ? s.steps.findLastIndex(q => q[1] <= b.n!) : -1; if (!s.steps || k === s.steps.length - 1) return { name, end: name, dur: s.dur, stop: false };
  const [at, n] = s.steps[Math.max(0, k)]!; return { name, end: `${name}-${n}`, dur: at + 0.1, stop: true };
}
/** a curve at a moment */
export function along(c: Curve, t: number): number {
  if (t <= c[0]![0]) return c[0]![1];
  for (let i = 1; i < c.length; i++) { const [a, v] = c[i - 1]!, [b, w] = c[i]!; if (t < b) return v + ((w - v) * (t - a)) / (b - a); }
  return c.at(-1)![1];
}
