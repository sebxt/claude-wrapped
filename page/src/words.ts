// how a text in any language is read and where its rows may end
/** Hebrew and Arabic run from right to left; Latin words and numbers in them do not. */
const RIGHT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
export const fromRight = (t: string) => RIGHT.test(t.match(/\p{L}/u)?.[0] ?? '');
/** languages without spaces between the words, and Chinese and Japanese signs alone */
export const SOLID = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/, SIGNS = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uff60]/u;
const HAN = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/, OPENS = /[\p{Ps}\p{Pi}]$/u, CLOSES = /^[\p{Pe}\p{Pf}\p{Po}\u30fc\u3005]/u;
/** small words that belong to the one before them; in Japanese it is everything in the round letters that does not begin anew */
const SMALL = /^[的了吗呢吧啊着过地得]$/;
/** a word of a language without spaces, cut where a row may end */
export function pieces(w: string): string[] {
  if (!SOLID.test(w)) return [w]; let q: string[]; try { q = [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(w)].map(s => s.segment); } catch { q = HAN.test(w) ? [...w] : [w]; }
  const o: string[] = []; for (const s of q) if (o.length && (o.at(-1) === '第' || CLOSES.test(s) || (/[\u3040-\u30ff]/.test(w) ? /^[\u3040-\u309f]/.test(s) && !/^[おご][\u3400-\u9fff]/.test(s) && !(s.length > 1 && /[のにをはがでとて]$/.test(o.at(-1)!)) : SMALL.test(s)) || OPENS.test(o.at(-1)!))) o[o.length - 1] += s; else o.push(s); return o;
}
/** what is counted stays with its number: 21 日 */
export const COUNTED = /^[年月日号號点點時时分秒次天个個回通種种歳岁語语字词詞本冊册页頁人つ名番]/u;
/** a text in the parts between which a row may end, each with the space after it */
export function parts(text: string): string[] {
  const o: string[] = []; for (const w of text.trim().split(/[ \n\t]+/)) { for (const t of pieces(w)) { const e = o.at(-1); if (e !== undefined && ((/\d ?$/.test(e) && COUNTED.test(t)) || (/^[»›%]/.test(t) && e.endsWith(' ')) || /[«‹] $/.test(e))) o[o.length - 1] += t; else o.push(t); } if (o.length) o[o.length - 1] += ' '; } if (o.length) o[o.length - 1] = o.at(-1)!.slice(0, -1); return o.length ? o : [''];
}
/** A very long word in n parts: a real one between two syllables and with a hyphen, as in a book, a scream just so */
export function split(all: string[], n: number): string[] {
  const real = new Set(all.filter(c => /\p{L}/u.test(c)).join('').toLowerCase()).size > 5 && all.every(c => /[\p{L}\p{M}\p{P}]/u.test(c)), vowel = (c = '') => /[aeiouyаеёиоуыэюяіїєαεηιουω]/i.test(c.normalize('NFD')[0] ?? ''), cuts = Array.from({ length: n + 1 }, (_, i) => { const m = Math.round((i * all.length) / n); return !real || i % n === 0 ? m : [0, -1, 1, -2, 2].map(d => m + d).find(k => vowel(all[k - 1]) && !vowel(all[k]) && vowel(all[k + 1])) ?? m; });
  return Array.from({ length: n }, (_, i) => all.slice(cuts[i], cuts[i + 1]).join('') + (real && i < n - 1 ? '-' : ''));
}

/** the marks around a quote, at the beginning of a word and at the end of one */
const OPEN = /^[“”„«»‹›「『"]/, SHUT = /[“”»«›‹」』"][.,;:!?…]*$/, COLON = /[:：]$/;
/** the end of a sentence, but not the point of a date, of a single letter or of a short form: 3. März, a. m., p.m. */
const END = /[.?!…。！？؟।]["”“»«’)\]」』）]*$/u, POINT = /^[^\p{L}\d]*(\d{1,2}|\p{L}|(\p{L}+\.)+\p{L}+)\.$/u;
/** how many letters a word has; a Korean sign is made of two or three */
const long = (t: string) => t.normalize('NFD').match(/[\p{L}\d]/gu)?.length ?? 0;
/** the small words of English that belong to the next one, and those that do so whatever its length; in other languages the length tells it, but for those that always belong to the next one (de, con, mit), and those that belong to the one before them (hast du, heb je) */
const HANG = /^\P{L}*(you|an|the|my|his|her|our|its|to|of|in|on|at|by|for|as|and|or|but|if|so|is|are|was|am|be|do|did|has|had|can|we|he|she|im|ive|id|ill|hes|no|not|all|any|who|why|how|new|old|big|bad|two|six|ten|let)$/iu, JOIN = /^\P{L}*(the|and|but|our|his|her)$/iu, NEXT = /^\P{L}*(de|del|di|du|des|der|die|dem|van|von|con|com|mit|med|en|in|im|el|il|le|la|les|un|una|une|ein|een|ett|et|und|och|ou|por|per|par|sur|sin|nel|dal|do|na|za|od|po|на|за|по|из|от|до|для|без|не)$/iu, BACK = /^\P{L}*(ich|du|er|es|wir|ihr|mir|dir|ist|ik|je|het|jag|jeg|det|vi)\P{L}*$/iu, GERMANIC = /^(de|nl|sv|da|nb|nn|no)/i;
/** What a row loses that holds the words i to j - 1, for both looks. The numbers are parts of the size: for a break that saves 0.24 the type may become about a fifth smaller.
 *  A row ends where a sentence ends (turn). A small word belongs to the next one, a single letter that is no word to the one before it. A quoted phrase stays on one row, and a quote after a colon begins a new one. No short word stands alone at the end; part = how wide the row is beside the middle one. */
export function toll(w: string[], lang = 'en', turn = 0.24): { row(i: number, j: number, part?: number): number; /** for all rows together: a quote of several sentences is best broken only between them. q = the first word of every row */ all(q: number[]): number } {
  const N = w.length, en = /^en/i.test(lang), all = OPEN.test(w[0] ?? '') && SHUT.test(w[N - 1] ?? ''), caps = !/\p{Ll}/u.test(w.join('')), held = new Set<number>(), from: number[] = [], to: number[] = [], near = en ? JOIN : /^(tr|az)/i.test(lang) ? null : NEXT, lone = /^(pl|cs|sk|sl|hr|bs|sr|hu)/i.test(lang) ? null : new RegExp(`^[^\\p{L}\\d]*(${en ? 'u|' : ''}[bcdfghj-np-tv-xz])[^\\p{L}\\d]*$`, 'iu'); let q = -1, a = 0;
  w.forEach((t, k) => { if (q < 0 && OPEN.test(t) && !(all && !k) && !COLON.test(w[k - 1] ?? '')) q = k; if (q >= 0 && SHUT.test(t) && !(all && k === N - 1)) { for (; q < k; q++) held.add(q); q = -1; } });
  w.forEach((t, k) => { from.push(a); if (k === N - 1 || (END.test(t) && !POINT.test(t) && !held.has(k)) || (COLON.test(t) && OPEN.test(w[k + 1]!))) for (; a <= k; a++) to.push(k); });
  const bit = w.map(t => long(t) < (RIGHT.test(t) ? 3 : 4) && /\p{L}$/u.test(t) && !SOLID.test(t) && !/[\u0900-\u0dff]/.test(t)), small = w.map((t, k) => {
    const n = long(t), next = w[k + 1] ?? '', m = long(next), join = near?.test(t); if (!bit[k] || (en && n > 1 && !HANG.test(t.replace(/[’']/g, ''))) || (n >= m && !join) || /^\d+$/.test(next) || (n > 1 && !caps && from[k] !== k && /\p{Lu}/u.test(t))) return 0;
    return GERMANIC.test(lang) && BACK.test(t) ? 0 : en && /^\P{L}*you$/iu.test(t) ? 0.02 : n === 1 || (join && !en) ? 0.15 : m <= 3 && !join && !RIGHT.test(t) ? 0.05 : 0.1;
  });
  return {
    all: q => (all && to[0] !== N - 1 && q.some(i => i && from[i] !== i) ? turn * 0.85 : 0),
    row(i, j, part = 1) {
      let c = j < N ? small[j - 1]! + (j - i === 1 && bit[i] ? 0.15 : 0) + (held.has(j - 1) ? 0.4 : 0) : N > 2 && j - i === 1 && from[i]! < i && part < 0.78 && long(w[i]!) < 9 ? 0.14 : 0; if (i && from[i] !== i) c += lone?.test(w[i]!) ? 0.5 : en && /^not\P{L}*$/iu.test(w[i]!) && /\p{L}$/u.test(w[i - 1]!) ? 0.12 : /^du$/i.test(w[i]!) && /\p{L}st$/u.test(w[i - 1]!) ? 0.1 : 0;
      for (let k = i; k < j - 1; k++) c += COLON.test(w[k]!) && OPEN.test(w[k + 1]!) ? (j - i < N ? 0.5 : 0) : to[k] !== k ? 0 : from[k]! < i || to[k + 1]! >= j ? turn : 0.03; return c;
    },
  };
}
