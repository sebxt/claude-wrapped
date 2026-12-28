import { at, bytes } from '../files';
import type { Story } from '../format';
import type { Kept, Made } from './make';
import { Wall } from './wall';

/** The small copies stay in this browser, so that the same story plays again after a reload. They are never sent. */
interface Row { key: string; ground: string; n: number; shots: (Omit<Kept, 'pic'> & { data?: ArrayBuffer })[]; strips: ArrayBuffer[] }   // bytes, because a private window of Safari keeps no blobs
const base = () => new Promise<IDBDatabase>((yes, no) => { const q = indexedDB.open('claude-wrapped-photos', 1); q.onupgradeneeded = () => { q.result.createObjectStore('made', { keyPath: 'key' }); }; q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
const store = async <A>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<A>): Promise<A> => { const db = await base(); try { return await new Promise<A>((yes, no) => { const t = db.transaction('made', mode), q = f(t.objectStore('made')); t.oncomplete = () => yes(q.result); t.onabort = t.onerror = () => no(t.error); }); } finally { db.close(); } };
/** the name of a story: other words, other name */
export const keyOf = (s: Story) => { let a = 0x811c9dc5, b = 5381; for (const c of JSON.stringify([s.name, s.year, s.beats, s.lines])) { const v = c.codePointAt(0)!; a = Math.imul(a ^ v, 0x01000193); b = (Math.imul(b, 33) + v) | 0; } return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`; };

export async function keep(story: Story, m: Made) {
  try {
    const shots = await Promise.all(m.shots.map(async ({ pic, ...k }) => ({ ...k, data: await pic?.arrayBuffer() }))), strips = await Promise.all((await m.wall.files()).map(b => b.arrayBuffer())), row: Row = { key: keyOf(story), ground: m.wall.ground, n: m.n, shots, strips }; await store('readwrite', s => { s.clear(); return s.put(row); });
  } catch { /* no room, or a private window: it plays all the same */ }
}
export async function kept(story: Story): Promise<Made | null> {
  try {
    const row = await store<Row | undefined>('readonly', s => s.get(keyOf(story))); return row ? await open(row, 'image/jpeg') : null;
  } catch { return null; }
}
async function open(row: Omit<Row, 'key'>, type: string): Promise<Made> {
  const strips = await Promise.all(row.strips.map(async b => { const im = new Image(), url = URL.createObjectURL(new Blob([b], { type })); im.src = url; await im.decode(); return im; })), shots = row.shots.map(({ data, ...k }) => ({ ...k, pic: data && new Blob([data], { type }) })); return { shots, n: row.n, wall: new Wall(row.n, row.ground, strips) };
}
/** The invented year of the page without a story, with photos that are free to use: made by the same code and kept in one file, so that nobody has to choose photos to see this look. The file: the length of the list, the list, then the pictures one after the other. */
export const SAMPLE = () => at('photos/sample.bin');
export async function sample(): Promise<Made | null> {
  try {
    const a = await (await bytes(SAMPLE())).arrayBuffer(), n = new DataView(a).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))) as { ground: string; n: number; shots: (Omit<Kept, 'pic'> & { size: number })[]; strips: number[] }; let p = 4 + n; const cut = (size: number) => a.slice(p, (p += size));
    return await open({ ground: list.ground, n: list.n, shots: list.shots.map(({ size, ...k }) => ({ ...k, data: size ? cut(size) : undefined })), strips: list.strips.map(cut) }, 'image/webp');
  } catch (e) { console.error(e); return null; }
}
