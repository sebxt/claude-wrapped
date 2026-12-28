import { quotes, type Beat, type Story } from '../format';
import type { About } from './moment';
import { BREATH, type Said } from './set';
import { before, wayOf, type Way } from './words';

/** one photo of the person */
export interface Snap { file: File; about: About; /** seconds from the first moment of the story's year to the photo, on the person's own clock */ own?: number }
/** a photo and what the person wrote closest to it, or a moment of the story */
export interface Pair { snap: Snap; said: Said; say: string; /** how good it is, 0 to 1 */ worth: number; text: string; way?: Way; beat?: Beat }

/** the seconds of a clock that stands on somebody's wall: here in this browser, or in the time zone of the story */
function clockOf(tz?: string): (utc: number) => number {
  if (!tz) return utc => { const d = new Date(utc * 1000); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) / 1000; };
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  return utc => { const q: Record<string, number> = {}; for (const p of f.formatToParts(utc * 1000)) q[p.type] = +p.value; return Date.UTC(q.year!, q.month! - 1, q.day, q.hour, q.minute, q.second) / 1000; };
}
/** Puts all photos on the person's own clock, on which `lines` are written too. A photo that does not know its zone takes that of the closest photo of the same two days, and otherwise this one. */
export function clocks(all: Snap[], year: number, tz?: string) {
  const here = clockOf(tz), start = Date.UTC(year, 0, 1) / 1000, sure = all.filter(s => s.about.wall !== undefined && s.about.ahead !== undefined);
  for (const s of all) {
    const { wall } = s.about; if (wall === undefined) continue; let { ahead } = s.about;
    if (ahead === undefined) { let near: Snap | null = null; for (const o of sure) if (Math.abs(o.about.wall! - wall) < 172800 && (!near || Math.abs(o.about.wall! - wall) < Math.abs(near.about.wall! - wall))) near = o; ahead = near?.about.ahead; }
    s.own = (ahead === undefined ? wall : here(wall - ahead * 60)) - start;
  }
}
const YEAR = 366 * 86400;

/** somebody speaks of themself or to Claude; and words with a feeling in them, in the languages of the page */
const ONE = /(?<!\p{L})(i|im|i'm|my|me|you|ur|u|we|yo|mi|t[úu]|te|eres|estoy|je|j'ai|moi|ich|mir|mich|du|dich|bist|eu|voc[êe]|io|sono|sei)(?!\p{L})/iu;
const FELT = /(?<!\p{L})(wtf|fuck\p{L}*|shit|damn|please|pls|sorry|love|hate|thank\p{L}*|lol|bro|dude|god|wait|actually|help|genius|stupid|dumb\p{L}*|beautiful|insane|perfect|amazing|never|always|just|joder|mierda|por favor|perd[óo]n|quiero|odio|gracias|jaja\p{L}*|dios|espera|ayuda|genio|tonto|bonit[oa]|nunca|siempre|putain|merde|aime|d[ée]teste|merci|mdr|attends|aide|jamais|toujours|schei(?:ß|ss)e|bitte|danke|liebe|hasse|warte|hilfe|nie|immer|caralho|porra|desculpa|amo|obrigad[oa]|espere|ajuda|cazzo|scusa|grazie|aspetta|aiuto|mai|sempre)(?!\p{L})/iu;
/** Whoever says thank you says it with one of these. */
const THANKS = /thank|thx|tysm|gracias|merci|danke|obrigad|valeu|grazie|dank je|bedankt|tack|takk/i;
/** How much a line is worth on a screen of its own, 0 to 1: short, with a voice. */
export function voice(s: string): number {
  const n = s.length, words = s.split(/\s+/).length; let v = 0.4; if (words >= 3 && words <= 11) v += 0.2; if (n > 62) v -= 0.2; if (n > 90) v -= 0.5; if (n < 5) v -= 0.12; if (/[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]{18}/u.test(s)) v -= 0.3;
  if (/[!?]{2}|\p{Lu}{4}/u.test(s)) v += 0.18; else if (/[?!]$/.test(s)) v += 0.08; if (ONE.test(s)) v += 0.08; if (FELT.test(s)) v += 0.14;
  if (/[{}<>=;|\\]|\/\w+\/|\w\.\w{2,4}\b|\d{4,}|_/.test(s)) v -= 0.3; return Math.max(0, Math.min(1, v));
}
const near = (gap: number) => { const m = Math.abs(gap) / 60; return m <= 3 ? 1 : m <= 10 ? 0.95 : m <= 30 ? 0.86 : m <= 60 ? 0.76 : m <= 180 ? 0.55 : 0.32; };

/** all pairs of a photo and a line that can be said, the best first */
export function pairs(all: Snap[], story: Story): Pair[] {
  const lines = story.lines ?? [], lang = story.lang ?? 'en', marks = quotes(story), exact = lines.some(l => l[0] % 1 !== 0), inOrder = lines.every((l, i) => !i || l[0] >= lines[i - 1]![0]);
  const sorted = lines.map(([m, text], i) => ({ s: m * 60, text: text.trim(), v: voice(text) * 0.8 + (inOrder ? 0.1 : 0.2 * (1 - i / lines.length)) })).filter(l => l.text && l.text.length <= 96).sort((a, b) => a.s - b.s), out: Pair[] = [];
  for (const snap of all) {
    const { own, about } = snap; if (own === undefined || own < -86400 || own > YEAR || !about.camera) continue; let i = sorted.findIndex(l => l.s > own - 172800); if (i < 0) continue;
    for (; i < sorted.length && sorted[i]!.s < own + 172800; i++) {
      const l = sorted[i]!, way = wayOf(about.wall!, l.s - own, exact); if (!way) continue; const lead = before(way, !!about.selfie, l.text, lang), quote = `${marks[0]}${l.text}${marks[1]}`;
      out.push({ snap, text: l.text, way, said: { lead, quote }, say: `${lead.replace(BREATH, ' ')} ${quote}`, worth: (way.kind === 'span' || way.kind === 'minute' ? near(l.s - own) : 0.3) * 0.62 + l.v * 0.38 });
    }
  }
  return out.sort((a, b) => b.worth - a.worth);
}

/** a moment of the story as type on a photo: “You wrote to Claude” 470 “times after midnight.” */
export function moment(b: Beat, story: Story, snap: Snap): Pair {
  const [l, r] = quotes(story), num = b.n?.toLocaleString(story.lang ?? 'en'), one = !!b.c && !b.u && !/\s/.test(b.c), quote = num === undefined && b.b ? (b.q ? `${l}${b.b}${r}` : b.b) : undefined, tail = b.u ? `${b.u} ${b.c ?? ''}`.trim() : b.c, said: Said = { lead: b.a, num, quote, side: one ? tail : undefined, tail: one ? undefined : tail };
  return { snap, said, text: b.b ?? b.k, beat: b, worth: 0.6, say: [b.a, num ?? quote, tail].filter(Boolean).join(' ') };
}
const day = (s: Snap) => Math.floor((s.about.wall ?? 0) / 86400), hour = (s: Snap) => (((s.about.wall ?? 43200) % 86400) + 86400) % 86400 / 3600;
/** the photos that fit a moment of the story, the best first */
export function fitting(b: Beat, all: Snap[], story: Story): Snap[] {
  const can = all.filter(s => s.about.camera && s.own !== undefined && s.own >= 0 && s.own < YEAR);
  if (b.k === 'night') return can.filter(s => hour(s) < 5).sort((x, y) => Number(!!y.about.selfie) - Number(!!x.about.selfie) || hour(x) - hour(y));
  const w = b.w?.toLowerCase(), at = b.k === 'thanks' || w ? (story.lines ?? []).filter(l => (w ? l[1].toLowerCase().includes(w) : THANKS.test(l[1]))).map(l => l[0] * 60) : b.b ? (story.lines ?? []).filter(l => l[1] === b.b).map(l => l[0] * 60) : [];
  if (!at.length) return can; const far = (s: Snap) => Math.min(...at.map(a => Math.abs(a - s.own!))); return can.sort((x, y) => far(x) - far(y));
}
export const sameDay = (a: Snap, b: Snap) => day(a) === day(b);
