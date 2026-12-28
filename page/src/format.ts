/** The story of one person. It stands in the address after "#", so it never reaches a server. wrapped.py writes it (packed), or Claude itself (plain JSON). */
export interface Story {
  v: 1;
  /** 1: this is the link of the person whose year it is. The link that they send to a friend does not have it, and has no `lines` */ mine?: 1;
  /** first name, as the person writes it */ name: string;
  year: number;
  /** language of the sentences, for the digits and for the screen reader: "en" */ lang?: string;
  /** the quotation marks of that language, "“”" when nothing is said */ marks?: string;
  beats: Beat[];
  /** short things the person wrote, with the minute of the year (0 = January 1, 00:00 on the person's own clock), for the Photos look */ lines?: [number, string][];
  /** the time zone of that clock, when it is not the one of the computer: "Europe/Madrid". Only with `lines` */ tz?: string;
}

/** What a moment is. Every look has scenes for some of them. */
export const KINDS = ['open', 'hello', 'basic', 'commands', 'months', 'word', 'lazy', 'tiny', 'many', 'mean', 'long', 'late', 'crowd', 'praise', 'flip', 'moods', 'spell', 'thanks', 'night', 'streak', 'undo', 'three', 'words', 'right', 'end'] as const;
export type Kind = (typeof KINDS)[number];

/** One moment. On the screen stand, in this order: a, then the big part (n with u, or b), then c, then the second half a2, b2. Every sentence comes from the story; the page adds no words, only line breaks, quotation marks and the separators of numbers. */
export interface Beat {
  k: Kind;
  /** only this look shows it: so hello, word and praise can be other lines in Blocks than in Paper */ only?: 'blocks' | 'paper';
  /** the sentence before the big part: "On January 31 you wrote to Claude:" */ a?: string;
  /** the big part when it is words; for open and end the name with its comma: "Ana," */ b?: string;
  /** 1: b (and b2) are the person's own words, letter by letter, and the page puts quotation marks around them */ q?: 1;
  /** the big part when it is a number: 618 */ n?: number;
  /** what stands beside the number in the same size: "hours" */ u?: string;
  /** the sentence after the big part: "times."; under a quote of Blocks what came right after it: "Eight minutes later: “is it done”" */ c?: string;
  /** the second half: flip, moods, words */ a2?: string; b2?: string;
  /** months: messages in each month, January to December, 0 where there were none */ m?: number[];
  /** word: the word itself, how it was written with the count of each form (most frequent first, at most 12), and its mood */ w?: string; f?: [string, number][]; mood?: 'hot' | 'warm';
  /** spell: the right spelling first, then the wrong ones in the order in which they were typed, at most 18 */ s?: string[];
  /** three: [when, what] of the three messages */ notes?: [string, string][];
  /** words: the book, its words, how many copies of it the person's words fill (1 or more, rounded down) */ book?: [string, number, number];
}

/** the moments that a story may hold more than once, and how often */
export const TIMES: Partial<Record<Kind, number>> = { flip: 2, three: 3 };

/** the longest text that a scene can carry, in signs without quotation marks */
export const LIMIT: Partial<Record<Kind, number>> = { hello: 60, basic: 50, lazy: 60, tiny: 20, mean: 70, late: 70, praise: 60, flip: 45, moods: 40, undo: 90, three: 50 };

/** the moments that one look shows */
export const played = (s: Story, look: 'blocks' | 'paper'): Beat[] => s.beats.filter(b => (b.only ?? look) === look);

/** the two quotation marks of the story. In French « and » stand a little apart from the words. */
export const quotes = (s: { lang?: string; marks?: string }): [string, string] => { const [l = '“', r = l] = [...(s.marks ?? '“”')]; return /^fr/i.test(s.lang ?? '') && l === '«' ? ['«\u202f', '\u202f»'] : [l, r]; };

/** all words of a moment, for a screen reader and for the time it takes to read them */
export const say = (b: Beat, s: Story): string => {
  const [l, r] = quotes(s), quote = (t?: string) => (t === undefined ? undefined : b.q ? `${l}${t}${r}` : t);
  return [b.a, b.n === undefined ? quote(b.b) : `${b.n.toLocaleString(s.lang ?? 'en')}${b.u ? ` ${b.u}` : ''}`, b.c, ...(b.notes ?? []).flatMap(([a, t]) => [a, quote(t)]), b.a2, quote(b.b2)].filter(Boolean).join(' ');
};
