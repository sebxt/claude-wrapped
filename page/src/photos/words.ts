import { BREATH } from './set';

/** The sentence before a quote. It says how the photo and the message lie in time, and it is always literally right. */

/** how a message lies to a photo */
export type Way = { kind: 'span'; hours: number; minutes: number; seconds: number; after: boolean } | { kind: 'minute' | 'morning' | 'evening' | 'day' | 'before' | 'after' };
type Fixed = Exclude<Way['kind'], 'span'>;
interface Tongue { and: string; span(n: string, after: boolean, photo: string): string; photo: string; selfie: string; at: Record<Fixed, (photo: string) => string>; ask: string; tell: string; join: string }
const T: Record<string, Tongue> = {
  en: { and: ' and ', span: (n, a, p) => `${n} ${a ? 'after' : 'before'} ${p}`, photo: 'this photo', selfie: 'this selfie', ask: 'you asked Claude:', tell: 'you told Claude:', join: ' ', at: { minute: p => `In the same minute as ${p}`, morning: p => `On the morning of ${p}`, evening: p => `On the evening of ${p}`, day: p => `On the day of ${p}`, before: p => `The day before ${p}`, after: p => `The day after ${p}` } },
  de: { and: ' und ', span: (n, a, p) => `${n} ${a ? 'nach' : 'vor'} ${p}`, photo: 'diesem Foto', selfie: 'diesem Selfie', ask: 'hast du Claude gefragt:', tell: 'hast du zu Claude gesagt:', join: ' ', at: { minute: p => `In derselben Minute wie ${p.replace('diesem', 'dieses')}`, morning: p => `Am Morgen ${p.replace('diesem', 'dieses')}s`, evening: p => `Am Abend ${p.replace('diesem', 'dieses')}s`, day: p => `Am Tag ${p.replace('diesem', 'dieses')}s`, before: p => `Am Tag vor ${p}`, after: p => `Am Tag nach ${p}` } },
  es: { and: ' y ', span: (n, a, p) => `${n} ${a ? 'después' : 'antes'} de ${p}`, photo: 'esta foto', selfie: 'este selfi', ask: 'le preguntaste a Claude:', tell: 'le dijiste a Claude:', join: ' ', at: { minute: p => `En el mismo minuto de ${p}`, morning: p => `La mañana de ${p}`, evening: p => `La noche de ${p}`, day: p => `El día de ${p}`, before: p => `El día antes de ${p}`, after: p => `El día después de ${p}` } },
  fr: { and: ' et ', span: (n, a, p) => `${n} ${a ? 'après' : 'avant'} ${p}`, photo: 'cette photo', selfie: 'ce selfie', ask: 'tu as demandé à Claude\u00a0:', tell: 'tu as dit à Claude\u00a0:', join: ', ', at: { minute: p => `Dans la même minute que ${p}`, morning: p => `Le matin de ${p}`, evening: p => `Le soir de ${p}`, day: p => `Le jour de ${p}`, before: p => `La veille de ${p}`, after: p => `Le lendemain de ${p}` } },
  pt: { and: ' e ', span: (n, a, p) => `${n} ${a ? 'depois' : 'antes'} d${p}`, photo: 'esta foto', selfie: 'esta selfie', ask: 'você perguntou ao Claude:', tell: 'você disse ao Claude:', join: ' ', at: { minute: p => `No mesmo minuto d${p}`, morning: p => `Na manhã d${p}`, evening: p => `Na noite d${p}`, day: p => `No dia d${p}`, before: p => `Um dia antes d${p}`, after: p => `Um dia depois d${p}` } },
  it: { and: ' e ', span: (n, a, p) => `${n} ${a ? 'dopo' : 'prima di'} ${p}`, photo: 'questa foto', selfie: 'questo selfie', ask: 'hai chiesto a Claude:', tell: 'hai detto a Claude:', join: ' ', at: { minute: p => `Nello stesso minuto di ${p}`, morning: p => `La mattina di ${p}`, evening: p => `La sera di ${p}`, day: p => `Il giorno di ${p}`, before: p => `Il giorno prima di ${p}`, after: p => `Il giorno dopo ${p}` } },
};
/** English questions without a question mark. What a person asked for may stand after "asked" too, so a doubtful line counts as a question. */
const FIRST = "(?:(?:ok|okay|so|wait|and|but|or|hey|hi|claude|um|uh|well|yo|bro|dude|lol|haha|actually|also|then|now|like|sorry|please|quick question)[,.!:]* +){0,3}";
const ASK = new RegExp(`^${FIRST}(?:` + [
  "(?:what|how|why|who|where|when)['’]?(?:s|d|re)\\b", "(?:what|which|whose|how|why|who|where|when)\\b(?! an? )(?! (?:i|you|we|he|she|they|it) )", "(?:how|why|what|where|who|when) (?:do|does|did|is|are|am|was|were|can|could|will|would|should|have|has)\\b", "how (?:come|about|many|much|long|far|old|big|early|late|often|fast)\\b", "any (?:idea|ideas|chance|way|thoughts|tips)\\b",
  "(?:is|am|are|was|were|does|did|can|could|would|should|will|has)(?! (?:not|be|to|love|like|rather|also|always|never|still|just|only|so|too|very|already|gone|broken|working|done|fine|good|great|ok|okay|wrong|missing|better|perfect|nice)\\b) \\S",
  "(?:have|had) (?:you|u|we|i|they|he|she)\\b", "do (?!(?:it|this|that|these|those|the|an?|not|better|whatever|all|more|less|your|my|everything|something|nothing|another|one|both|exactly|so|now|again|please)\\b)\\S+ \\S",
].join('|') + ')', 'i');
/** the same for the other languages of the page; "que bonito" and "wie schön" are no questions */
const BEGIN = '(?:(?:ok|vale|pero|y|oye|claude|hola|bueno|entonces|mais|et|alors|dis|salut|aber|und|also|hallo|na|mas|e|ei|oi|ent[ãa]o|ma|allora|ciao|scusa)[,.!:]* +){0,2}';
const ASKS: Record<string, RegExp> = Object.fromEntries(Object.entries({
  es: 'qu[ée] (?:es|son|era|significa|hace|hago|haces|pasa|pas[óo]|tal|puedo|puede|puedes|tengo|tienes|hay|hora|has|he|ha|quiere|quieres|opinas|crees|piensas|prefieres|sabes|har[íi]as?|dice|dices|falta|toca)(?!\\p{L})|(?:c[óo]mo|cu[áa]ndo|d[óo]nde) (?:se|es|est[áa]s?|puedo|hago|hac[ée]s|funciona|lo|la|va|vas|s[ée]|era|haces|acaba|empieza)(?!\\p{L})|qui[ée]n(?:es)? |cu[áa]l(?:es)? |cu[áa]nt[oa]s? |por qu[ée](?!\\p{L})|(?:me )?(?:puedes|podr[íi]as|sabes)(?!\\p{L})',
  fr: 'est-ce |c[\'’ ]?est quoi|qu[\'’]est|comment |pourquoi|o[ùu] (?:est|sont|se)(?!\\p{L})|qui (?:est|a|sont)(?!\\p{L})|quel(?:le)?s? |combien|(?:tu peux|peux-tu|pourrais-tu|tu pourrais|tu sais|sais-tu|es-tu)(?!\\p{L})',
  de: 'was(?! f[üu]r)(?!\\p{L})|wie (?!sch[öo]n|geil|cool|gesagt|immer|s[üu][ßs])|warum|wieso|weshalb|we[rnm] |wann |wo(?:her|hin)?(?!\\p{L})|welche|kannst du|k[öo]nntest du|bist du|hast du|willst du|gibt es|ist (?:das|es|der|die) ',
  it: 'che cos|cos[\'’]?[èe]|cosa |come (?:si|faccio|funziona|mai|posso|stai|va|lo|la)(?!\\p{L})|perch[ée]|quando |dove |chi |qual[ei]? |quant[oiae] |(?:mi )?(?:puoi|potresti|riesci|sai)(?!\\p{L})',
  pt: 'o que |que (?:é|são|significa|horas)(?!\\p{L})|como (?:é|fa[çc]o|faz|se|posso|funciona|que|eu (?:fa[çc]o|posso))(?!\\p{L})|por ?qu[êe](?!\\p{L})|quando |onde |quem |qual |quais |quant[oa]s? |(?:voc[êe] )?(?:pode|consegue|sabe)(?!\\p{L})',
}).map(([k, v]) => [k, new RegExp(`^${BEGIN}(?:${v})`, 'iu')]));
const one = (s: string, lang: string) => /[?？؟]\s*["')]*$/.test(s) || /^¿/.test(s) || ((ASKS[lang.slice(0, 2)] ?? ASK).test(s) && !/[.!]$/.test(s));
/** a line asks when it is a question, or when its last sentence is one: "he has two kids. what do i write" */
export const asks = (s: string, lang = 'en') => one(s, lang) || one(s.split(/[.!…]\s+/).pop()!, lang);

export function before(way: Way, selfie: boolean, text: string, lang: string): string {
  const key = lang.slice(0, 2), t = T[key] ?? T.en!, l = T[key] ? lang : 'en', photo = selfie ? t.selfie : t.photo, say = (n: number, unit: string) => new Intl.NumberFormat(l, { style: 'unit', unit, unitDisplay: 'long' }).format(n), you = asks(text, lang) ? t.ask : t.tell;
  if (way.kind !== 'span') return `${t.at[way.kind](photo)}${t.join.trim()}${BREATH}${you}`;
  const parts = way.hours ? [say(way.hours, 'hour'), ...(way.minutes ? [say(way.minutes, 'minute')] : [])] : [way.minutes ? say(way.minutes, 'minute') : say(way.seconds, 'second')]; return `${t.span(parts.join(t.and), way.after, photo)}${t.join.trim()}${BREATH}${you}`;
}

/** wall = the clock at the place of the photo, in seconds; gap = seconds from the photo to the message. exact: the second of the message is known, otherwise only its minute. */
export function wayOf(wall: number, gap: number, exact: boolean): Way | null {
  const then = wall + gap, day = (s: number) => Math.floor(s / 86400), hour = (s: number) => ((s % 86400) + 86400) % 86400 / 3600, d = day(then) - day(wall), after = gap > 0;
  if (exact && Math.abs(gap) < 60) return Math.abs(gap) < 1 ? { kind: 'minute' } : { kind: 'span', hours: 0, minutes: 0, seconds: Math.round(Math.abs(gap)) || 1, after };
  // two clocks that show 2:02 and 2:05 are 3 minutes apart
  const m = exact ? Math.round(Math.abs(gap) / 60) : Math.abs(Math.floor(then / 60) - Math.floor(wall / 60)); if (m === 0) return { kind: 'minute' }; if (m < 60) return { kind: 'span', hours: 0, minutes: m, seconds: 0, after }; if (m <= 180) return { kind: 'span', hours: Math.floor(m / 60), minutes: m % 60, seconds: 0, after };
  if (d === 0) { const a = hour(wall), b = hour(then); return { kind: a >= 18 && b >= 18 ? 'evening' : a >= 5 && a < 12 && b >= 5 && b < 12 ? 'morning' : 'day' }; } return d === 1 ? { kind: 'after' } : d === -1 ? { kind: 'before' } : null;
}
