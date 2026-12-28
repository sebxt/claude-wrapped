import { KINDS, LIMIT, TIMES, type Beat, type Kind, type Story } from './format';

/** The longest texts. A quote has the limit of its scene; everything else is a sentence of the page's own size. What is longer is broken and is left out. */
const NAME = 24, SENTENCE = 110, WORD = 26, LINES = 400, LINE = 200, PACKED = 1 << 18, UNPACKED = 1 << 20;

const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** pictures between the letters: no look draws one */
const EMOJI = /[\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u{1F000}-\u{1FAFF}][\uFE0F\u200D]*/gu;
/** One line of plain text, or nothing. Signs that are not seen, or that turn the direction of what follows, do not belong to it. */
function text(x: unknown, max: number): string | undefined {
  if (typeof x !== 'string' || x.length > max * 8) return undefined;
  const t = x.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').replace(/[\p{Co}\p{Cn}\p{Cs}\u00AD\u061C\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, '').replace(EMOJI, '').replace(/ {2,}/g, ' ').trim();
  // typewriter apostrophes are set as a book sets them
  return t && [...t].length <= max ? t.replace(/(^|[\s([“])'(?!(?:til|cause|em|bout|tis|twas|round|n)\b|\d)/gi, '$1‘').replace(/'/g, '’') : undefined;
}
const whole = (x: unknown, min: number, max: number): number | undefined => (typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max ? x : undefined);
const list = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(0, max) : []);

/** What a moment must have; without it, it is no moment. */
const NEEDS: Record<Kind, (keyof Beat)[]> = {
  open: ['b', 'c'], hello: ['a', 'b'], basic: ['a', 'b'], commands: ['a', 'n', 'c'], months: ['a', 'n', 'c', 'm'], word: ['a', 'n', 'c'], lazy: ['a', 'b'], tiny: ['a', 'b'], many: ['a', 'n', 'c'], mean: ['a', 'b'], long: ['a', 'n', 'u'], late: ['a', 'b'],
  crowd: ['a', 'n', 'c'], praise: ['a', 'b'], flip: ['a', 'b', 'a2', 'b2'], moods: ['a', 'b', 'a2', 'b2'], spell: ['a', 'n', 'c', 's'], thanks: ['a', 'n', 'c'], night: ['a', 'n', 'c'], streak: ['a', 'n', 'c'], undo: ['a', 'b'], three: ['a', 'notes'], words: ['a', 'n', 'c'], right: ['a', 'n', 'c'], end: ['b', 'c'],
};
function beat(x: unknown): Beat | null {
  if (!obj(x) || !KINDS.includes(x.k as Kind)) return null; const k = x.k as Kind, b: Beat = { k }, big = LIMIT[k] ?? NAME;
  const put = <K extends keyof Beat>(name: K, v: Beat[K] | undefined) => { if (v !== undefined) b[name] = v; };
  put('a', text(x.a, SENTENCE)); put('b', text(x.b, big)); put('c', text(x.c, SENTENCE)); put('a2', text(x.a2, SENTENCE)); put('b2', text(x.b2, big)); put('u', text(x.u, WORD)); put('w', text(x.w, WORD));
  if (x.q === 1) b.q = 1; if (x.only === 'blocks' || x.only === 'paper') b.only = x.only; put('n', whole(x.n, 1, 999_999_999)); if (x.mood === 'hot' || x.mood === 'warm') b.mood = x.mood;
  const m = list(x.m, 12).map(v => whole(v, 0, 99_999_999)); if (m.length === 12 && m.every(v => v !== undefined) && m.some(v => v)) b.m = m as number[];
  const f = list(x.f, 12).flatMap((v): [string, number][] => { const t = Array.isArray(v) ? text(v[0], WORD) : undefined, n = Array.isArray(v) ? whole(v[1], 1, 99_999_999) : undefined; return t && n ? [[t, n]] : []; }); if (f.length) b.f = f;
  const s = list(x.s, 18).flatMap(v => text(v, WORD) ?? []); if (s.length > 1) b.s = s;
  const notes = list(x.notes, 3).flatMap((v): [string, string][] => { const a = Array.isArray(v) ? text(v[0], 40) : undefined, t = Array.isArray(v) ? text(v[1], big) : undefined; return a && t ? [[a, t]] : []; }); if (notes.length === 3) b.notes = notes;
  if (Array.isArray(x.book)) { const t = text(x.book[0], 60), n = whole(x.book[1], 1, 99_999_999), c = whole(x.book[2], 1, 9999); if (t && n && c) b.book = [t, n, c]; }
  return NEEDS[k].every(n => b[n] !== undefined) ? b : null;
}
/** Only what is in the format comes through, piece by piece; null when nothing is left to play. */
export function check(x: unknown): Story | null {
  if (!obj(x) || x.v !== 1) return null; const name = text(x.name, NAME) ?? '', year = whole(x.year, 2023, 2100); if (!year) return null;
  // how often a moment stands, in each look for itself
  const seen = new Map<string, number>(), beats = list(x.beats, 60).flatMap(v => { const b = beat(v); if (!b) return []; const at = (b.only ? [b.only] : ['blocks', 'paper']).map(l => l + b.k); if (at.some(l => (seen.get(l) ?? 0) >= (TIMES[b.k] ?? 1))) return []; for (const l of at) seen.set(l, (seen.get(l) ?? 0) + 1); return [b]; });
  const rank = (b: Beat) => (b.k === 'open' ? 0 : b.k === 'end' ? 2 : 1); beats.sort((a, b) => rank(a) - rank(b)); if (beats[0]?.k !== 'open' || beats.at(-1)!.k !== 'end' || beats.length < 3) return null;
  const s: Story = { v: 1, name, year, beats }; if (x.mine === 1) s.mine = 1;
  if (typeof x.lang === 'string' && x.lang.length < 36) try { const l = Intl.getCanonicalLocales(x.lang)[0]; if (l) s.lang = l; } catch { /* no language of this world: the digits are written as in English */ }
  const marks = text(x.marks, 6); if (marks && [...marks].length === 2) s.marks = marks;
  const lines = list(x.lines, LINES).flatMap((v): [number, string][] => { const t = Array.isArray(v) ? whole(v[0], 0, 366 * 1440 - 1) : undefined, l = Array.isArray(v) ? text(v[1], LINE) : undefined; return t !== undefined && l ? [[t, l]] : []; }); if (lines.length) s.lines = lines.sort((a, b) => a[0] - b[0]);
  if (s.lines && typeof x.tz === 'string' && x.tz.length < 64) try { s.tz = new Intl.DateTimeFormat('en', { timeZone: x.tz }).resolvedOptions().timeZone; } catch { /* no zone of this world: the clock of this computer */ }
  return s;
}

const parse = (t: string): unknown => { try { return JSON.parse(t); } catch { return null; } };
/** never more than UNPACKED bytes, whatever the address claims to hold */
async function unpack(code: string): Promise<string> {
  const raw = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), from = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = new TextDecoder('utf-8', { fatal: true }); let t = '', n = 0;
  for (;;) { const { done, value } = await from.read(); if (done) return t + out.decode(); n += value.length; if (n > UNPACKED) { void from.cancel(); throw new Error('too large'); } t += out.decode(value, { stream: true }); }
}
/** The story of an address: "#1" + base64url(deflate(JSON)), or "#" + JSON, percent-encoded or not. */
export async function read(hash: string): Promise<Story | null> {
  const h = hash.replace(/^#/, ''); if (!h) return null;
  try {
    if (/^1[\w-]+=*$/.test(h)) return h.length > PACKED ? null : check(parse(await unpack(h.slice(1).replace(/=+$/, ''))));
    if (h.length > UNPACKED) return null; let t = h; try { t = decodeURIComponent(h); } catch { /* a % that belongs to the text */ } return check(parse(t));
  } catch { return null; }
}
/** the part after "#" for a story */
export async function pack(s: Story): Promise<string> {
  const b = new Uint8Array(await new Response(new Blob([JSON.stringify(s)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); let t = ''; for (const c of b) t += String.fromCharCode(c);
  return '1' + btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
