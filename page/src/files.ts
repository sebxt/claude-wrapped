import type { LookName } from './music';

/** the files of the page: their own name ("blocks/open.mp4") -> the name under which they lie in a/. Written by tools/build.mjs. */
declare const FILES: Record<string, string>;
/** the address of a file: at('paper/letters.webp') for page/media/paper/letters.webp */
export const at = (file: string) => `a/${FILES[file] ?? file}`;
/** a file that may be missing while the films are still being made */
export const has = (file: string) => file in FILES;

/** What the page needs is loaded whole and kept, one request per file, and asked for again until it comes. */
interface File { blob: Promise<Blob>; /** sends for it; null once that was done */ go: ((now: boolean) => void) | null; here: boolean; /** a screen waits for it */ now: boolean; look: LookName | null; /** which screen of its look needs it */ rank: number }
const kept = new Map<string, File>(), urls = new Map<string, Promise<string>>();
const SILENT = 12000;   // ms without a byte: the line is dead, ask again

async function whole(url: string, now: boolean): Promise<Blob> {
  const stop = new AbortController(); let timer = 0; const on = () => { clearTimeout(timer); timer = window.setTimeout(() => stop.abort(), SILENT); };
  try {
    on(); const r = await fetch(url, { signal: stop.signal, priority: now ? 'high' : 'low' }); if (!r.ok) throw new Error(`${r.status} ${url}`);
    const from = r.body!.getReader(), parts: Uint8Array<ArrayBuffer>[] = [];
    for (;;) { on(); const { done, value } = await from.read(); if (done) return new Blob(parts, { type: r.headers.get('content-type') ?? '' }); parts.push(value); }
  } finally { clearTimeout(timer); }
}
/** what waits for its next try; `again` asks for all of it at once (the line is back, the page is seen again) */
const waiting = new Set<() => void>();
export const again = () => { for (const f of [...waiting]) f(); };
function file(url: string): File {
  const old = kept.get(url); if (old) return old;
  let yes!: (b: Blob) => void; const f: File = { blob: new Promise(r => { yes = r; }), here: false, now: false, look: null, rank: 0, go: now => {
    f.go = null; let pause = 700; const one = () => whole(url, now).then(b => { f.here = true; yes(b); }, () => { const go = () => { clearTimeout(t); waiting.delete(go); one(); }, t = window.setTimeout(go, pause); pause = Math.min(15000, pause * 2); waiting.add(go); }); void one();
  } };
  kept.set(url, f); return f;
}

/** how many files a screen waits for, and how many are on their way before anybody needs them */
let needed = 0, early = 0, chosen: LookName | null = null;
/** needed now. url = what `at` gives */
export function bytes(url: string): Promise<Blob> {
  const f = file(url); if (!f.here && !f.now) { f.now = true; needed++; void f.blob.then(() => { needed--; next(); }); }
  f.go?.(true); return f.blob;
}
/** Needed soon: two files at a time, the nearest screen first, and only while no screen waits for anything. */
export function soon(url: string, look: LookName, rank: number): Promise<Blob> { const f = file(url); if (f.go) { f.look = look; f.rank = rank; next(); } return f.blob; }
/** the look that was chosen: what the two others need comes after it */
export function prefer(look: LookName | null) { chosen = look; }
function next() {
  const far = (f: File) => f.rank + (chosen && f.look !== chosen ? 100 : 0);
  while (!needed && early < 2) {
    let n: File | null = null; for (const f of kept.values()) if (f.go && f.look && (!n || far(f) < far(n))) n = f;
    if (!n) return; early++; void n.blob.then(() => { early--; next(); }); n.go!(false);
  }
}

/** the file under an address of the page's own */
export function own(url: string): Promise<string> { let u = urls.get(url); if (!u) urls.set(url, u = bytes(url).then(b => URL.createObjectURL(b))); return u; }
/** a picture, decoded, so that it can be drawn at once */
export async function picture(url: string, im = new Image()): Promise<HTMLImageElement> { im.src = await own(url); await im.decode().catch(() => {}); return im; }
