import { text, type Reader } from './moment';

/** One thing in a HEIC file (a tile, the grid of tiles, the block of the camera): its kind, where its bytes lie, and what is said about it. */
interface Item { kind: string; parts: [number, number][]; inside: boolean; say: number[] }
interface Box { kind: string; at: number; end: number }
interface Heif { items: Map<number, Item>; main: number; tiles: Map<number, number[]>; say: Box[]; data: number; v: DataView; base: number }

const boxes = (v: DataView, from: number, to: number): Box[] => {
  const all: Box[] = [];
  for (let p = from; p + 8 <= to;) { let n = v.getUint32(p), at = p + 8; if (n === 1) { n = Number(v.getBigUint64(p + 8)); at += 8; } if (n === 0) n = to - p; if (n < 8) break; all.push({ kind: text(v, p + 4, 4), at, end: Math.min(to, p + n) }); p += n; }
  return all;
};

/** the table of contents of the file */
async function open(r: Reader): Promise<Heif> {
  let p = 0, v: DataView | null = null, base = 0;
  while (!v) { const h = await r.get(p, 16), big = h.getUint32(0) === 1, n = big ? Number(h.getBigUint64(8)) : h.getUint32(0); if (n < 8) throw new Error('no table'); if (text(h, 4, 4) === 'meta') { const o = (big ? 16 : 8) + 4; if (n > 4e6) throw new Error('table too large'); v = await r.get(p + o, n - o); base = p + o; } p += n; }
  // the piece of the file stays, also when the reader goes on
  v = new DataView(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
  const top = boxes(v, 0, v.byteLength), find = (k: string) => top.find(b => b.kind === k), items = new Map<number, Item>(), tiles = new Map<number, number[]>(); let main = 0, say: Box[] = [];
  const pitm = find('pitm'); if (pitm) main = v.getUint8(pitm.at) ? v.getUint32(pitm.at + 4) : v.getUint16(pitm.at + 4);
  const iinf = find('iinf'); if (iinf) for (const b of boxes(v, iinf.at + (v.getUint8(iinf.at) ? 8 : 6), iinf.end)) { const ver = v.getUint8(b.at); if (b.kind !== 'infe' || ver < 2) continue; const q = b.at + 4, id = ver === 2 ? v.getUint16(q) : v.getUint32(q); items.set(id, { kind: text(v, q + (ver === 2 ? 4 : 6), 4), parts: [], inside: false, say: [] }); }
  const iloc = find('iloc');
  if (iloc) {
    const ver = v.getUint8(iloc.at), s = v.getUint16(iloc.at + 4), num = (n: number) => { const x = n === 8 ? Number(v.getBigUint64(q)) : n === 4 ? v.getUint32(q) : n === 2 ? v.getUint16(q) : 0; q += n; return x; }; let q = iloc.at + 6; const count = num(ver < 2 ? 2 : 4);
    for (let i = 0; i < count; i++) { const id = num(ver < 2 ? 2 : 4), how = ver ? num(2) & 15 : 0; num(2); const start = num((s >> 4) & 15), n = num(2), parts: [number, number][] = []; for (let j = 0; j < n; j++) { if (ver) num(s & 15); const o = num((s >> 12) & 15), l = num((s >> 8) & 15); parts.push([start + o, l]); } const it = items.get(id); if (it) { it.parts = parts; it.inside = how === 1; } }
  }
  const iref = find('iref'); if (iref) { const wide = v.getUint8(iref.at) ? 4 : 2, id = (q: number) => (wide === 4 ? v.getUint32(q) : v.getUint16(q)); for (const b of boxes(v, iref.at + 4, iref.end)) if (b.kind === 'dimg') { const n = v.getUint16(b.at + wide); tiles.set(id(b.at), Array.from({ length: n }, (_, i) => id(b.at + wide + 2 + i * wide))); } }
  const iprp = find('iprp');
  if (iprp) for (const b of boxes(v, iprp.at, iprp.end)) {
    if (b.kind === 'ipco') say = boxes(v, b.at, b.end);
    else if (b.kind === 'ipma') { const ver = v.getUint8(b.at), wide = v.getUint8(b.at + 3) & 1; let q = b.at + 8; for (let i = v.getUint32(b.at + 4); i > 0; i--) { const id = ver ? v.getUint32(q) : v.getUint16(q); q += ver ? 4 : 2; const n = v.getUint8(q++); for (let j = 0; j < n; j++) { const k = wide ? v.getUint16(q) & 0x7fff : v.getUint8(q) & 0x7f; q += wide ? 2 : 1; items.get(id)?.say.push(k - 1); } } }
  }
  const idat = find('idat'); return { items, main, tiles, say, data: idat ? idat.at : 0, v, base };
}
async function bytes(r: Reader, f: Heif, it: Item): Promise<Uint8Array<ArrayBuffer>> {
  const all = new Uint8Array(it.parts.reduce((n, p) => n + p[1], 0)); let q = 0;
  for (const [at, n] of it.parts) { const d = it.inside ? new DataView(f.v.buffer, f.data + at, n) : await r.get(at, n); all.set(new Uint8Array(d.buffer, d.byteOffset, n), q); q += n; } return all;
}

/** the block of the camera in a HEIC file */
export async function exifOf(r: Reader): Promise<DataView | null> {
  const f = await open(r), it = [...f.items.values()].find(i => i.kind === 'Exif'); if (!it) return null;
  const b = await bytes(r, f, it), v = new DataView(b.buffer), skip = 4 + v.getUint32(0); return new DataView(b.buffer, skip);
}

/** Draws a HEIC photo where the browser itself cannot (Chrome on a Mac or on Windows): the pieces of the photo are small films of one picture, and those it can read. edge = how long the longer side should at least be. */
export async function draw(r: Reader, edge: number): Promise<HTMLCanvasElement> {
  if (typeof VideoDecoder === 'undefined') throw new Error('no decoder');
  const f = await open(r), whole = f.items.get(f.main); if (!whole) throw new Error('no picture');
  const { v } = f, said = (it: Item, kind: string) => { for (const i of it.say) if (f.say[i]?.kind === kind) return f.say[i]; return undefined; };
  const ids = whole.kind === 'grid' ? f.tiles.get(f.main) ?? [] : [f.main], first = f.items.get(ids[0]!)!, conf = said(first, 'hvcC'), size = said(whole, 'ispe'), one = said(first, 'ispe'); if (!conf || !size || !one || first.kind !== 'hvc1') throw new Error('not HEVC');
  const W = v.getUint32(size.at + 4), H = v.getUint32(size.at + 8), tw = v.getUint32(one.at + 4), th = v.getUint32(one.at + 8); let cols = 1;
  if (whole.kind === 'grid') cols = (await bytes(r, f, whole))[3]! + 1;
  // the pieces are drawn smaller, but always so that they end on whole pixels
  const step = Math.min(tw, Math.ceil((tw * edge) / Math.max(W, H) / 16) * 16), k = step / tw, c = document.createElement('canvas'), turn = said(whole, 'irot'), quarter = turn ? v.getUint8(turn.at) & 3 : 0, flip = said(whole, 'imir'); const w = Math.floor(W * k), h = Math.floor(H * k);
  c.width = quarter & 1 ? h : w; c.height = quarter & 1 ? w : h; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high';
  if (flip) { const x = v.getUint8(flip.at) & 1; g.translate(x ? c.width : 0, x ? 0 : c.height); g.scale(x ? -1 : 1, x ? 1 : -1); }
  g.translate(c.width / 2, c.height / 2); g.rotate((-quarter * Math.PI) / 2); g.translate(-w / 2, -h / 2);
  const d = new Uint8Array(v.buffer.slice(conf.at, conf.end)), at = (i: number) => d[i]!, wide = said(first, 'colr') ?? said(whole, 'colr'), p3 = wide && /P\0?3/.test(text(v, wide.at, wide.end - wide.at));
  let flags = 0; for (let i = 0; i < 32; i++) if (((at(2 + (i >> 3)) << (i & 7)) & 128) !== 0) flags |= 1 << i;
  const codec = `hvc1.${['', 'A', 'B', 'C'][at(1) >> 6]}${at(1) & 31}.${(flags >>> 0).toString(16)}.${at(1) & 32 ? 'H' : 'L'}${at(12)}.${Array.from(d.subarray(6, 12), x => x.toString(16)).join('.').replace(/(\.0)+$/, '')}`;
  let bad: unknown = null; const dec = new VideoDecoder({ output: fr => { const i = fr.timestamp, x = (i % cols) * step, y = Math.floor(i / cols) * th * k; g.drawImage(fr, x, y, step, th * k); fr.close(); }, error: e => { bad = e; } });
  dec.configure({ codec, description: d, codedWidth: tw, codedHeight: th, colorSpace: { primaries: p3 ? 'smpte432' : 'bt709', transfer: 'iec61966-2-1', matrix: 'smpte170m', fullRange: true } } as VideoDecoderConfig);
  for (let i = 0; i < ids.length && !bad; i++) { dec.decode(new EncodedVideoChunk({ type: 'key', timestamp: i, data: await bytes(r, f, f.items.get(ids[i]!)!) })); if (dec.decodeQueueSize > 12) await new Promise(y => setTimeout(y, 4)); }
  if (!bad) await dec.flush(); if (dec.state !== 'closed') dec.close(); if (bad) throw bad; return c;
}
