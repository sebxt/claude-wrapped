import type { Beat } from './format';

/** What the player knows about a screen. */
export interface Shot {
  /** the kind of moment ("hello"), or a name of the look's own ("p3") */ id: string;
  /** all words of the screen, for a screen reader and for the time it takes to read them */ say: string;
  /** the story bar on it is dark */ dark: boolean;
  /** color of the empty first picture, and of what lies around the picture */ ground: string;
  beat?: Beat;
  /** where the one button stands on it when it is the last screen and its usual place (`LINK`) is taken: points from the top of the phone */ link?: number;
}
/** One screen of the story, as one layer of the size of the phone. Everything on it is a function of `t`, the seconds since the tap that opened it. */
export interface Screen {
  readonly shot: Shot; readonly el: HTMLElement;
  /** the seconds after which everything has landed */ readonly end: number;
  /** its files are there */ readonly ready: Promise<unknown>;
  /** it asks for something: the story does not go on by itself, and a tap on it belongs to the screen as long as it says so */ readonly waits?: boolean;
  draw(t: number): void;
  /** its film is still on the way: the story stays that much longer */ readonly coming?: boolean;
  /** a finger holds the story */ hold(on: boolean): void;
  /** for the tools: the picture of exactly this moment */ seek(t: number): Promise<void>;
  free(): void;
}
/** A look: its screens, and how one of them turns into the next. */
export interface Look {
  /** one entry for each screen, in the order of the story. When the list changes (the person has picked photos), the look puts a new list here and calls `changed`. */ readonly shots: Shot[];
  /** set by the player. go = the screen to open now, or nothing when the screen that stands stays */ changed?: (go?: number) => void;
  make(i: number): Screen;
  /** sends for the files of a screen before it is needed */ fetch(i: number): void;
  /** Called once when a screen opens, before its first picture. from = what stands there now (the screen before, or nothing). */
  begin(now: Screen, from: Screen | null, dir: 1 | -1): void;
  /** the change at the moment t; true when it is over */
  change(t: number): boolean;
  /** the story is left, or another look is chosen */ free?(): void;
}
export const layer = (name: string) => { const d = document.createElement('div'); d.className = `layer ${name}`; return d; };
/** the phone asks for less motion */
export const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
