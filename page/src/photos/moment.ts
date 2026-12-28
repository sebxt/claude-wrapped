import { exifOf } from './heif';

/** What a photo file says about itself. Nothing is guessed: a photo that does not say when it was taken has no `wall`. */
export interface About {
  /** the clock at the place where it was taken, in seconds since 1970 as if that place were Greenwich */ wall?: number;
  /** minutes that this clock was ahead of Greenwich */ ahead?: number;
  /** taken with the camera on the side of the screen */ selfie?: boolean;
  /** a camera took it: no picture of a screen, no saved picture */ camera?: boolean;
}

/** reads a file in small pieces: a photo of 5 MB is never held as a whole */
export class Reader {
  private a = new Uint8Array(0); private from = 0; readonly size: number;
  constructor(readonly file: Blob) { this.size = file.size; }
  async get(at: number, n: number): Promise<DataView> {
    if (at < 0 || at + n > this.size) throw new RangeError('beyond the end of the file');
    if (at < this.from || at + n > this.from + this.a.length) { this.a = new Uint8Array(await this.file.slice(at, at + Math.max(n, 65536)).arrayBuffer()); this.from = at; }
    return new DataView(this.a.buffer, at - this.from, n);
  }
}
export const text = (v: DataView, at: number, n: number) => { let s = ''; for (let i = 0; i < n && at + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(at + i)); return s; };

/** the block that a camera writes into its photos (it begins with "II" or "MM") */
async function block(r: Reader): Promise<DataView | null> {
  const h = await r.get(0, 12);
  if (h.getUint16(0) === 0xffd8) {   // JPEG
    for (let p = 2; ;) { const m = await r.get(p, 10), k = m.getUint16(0), n = m.getUint16(2); if (k >> 8 !== 0xff || k === 0xffda) return null; if (k === 0xffff) { p++; continue; } if (k === 0xffe1 && text(m, 4, 6) === 'Exif\0\0') return r.get(p + 10, n - 8); p += 2 + n; }
  }
  if (h.getUint32(0) === 0x89504e47) { for (let p = 8; ;) { const m = await r.get(p, 8), n = m.getUint32(0), k = text(m, 4, 4); if (k === 'eXIf') return r.get(p + 8, n); if (k === 'IEND') return null; p += 12 + n; } }   // PNG
  if (text(h, 0, 4) === 'RIFF' && text(h, 8, 4) === 'WEBP') { for (let p = 12; p + 8 < r.size;) { const m = await r.get(p, 8), n = m.getUint32(4, true); if (text(m, 0, 4) === 'EXIF') { const d = await r.get(p + 8, n), skip = text(d, 0, 6) === 'Exif\0\0' ? 6 : 0; return new DataView(d.buffer, d.byteOffset + skip, n - skip); } p += 8 + n + (n & 1); } return null; }
  if (text(h, 4, 4) === 'ftyp') return exifOf(r);   // HEIC, AVIF
  return null;
}

type Field = { type: number; n: number; at: number };
const SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
/** the fields of one list in the block */
function list(v: DataView, at: number, le: boolean): Map<number, Field> {
  const m = new Map<number, Field>(); if (at + 2 > v.byteLength) return m;
  for (let i = 0, n = v.getUint16(at, le); i < n; i++) { const p = at + 2 + i * 12; if (p + 12 > v.byteLength) break; const type = v.getUint16(p + 2, le), c = v.getUint32(p + 4, le), size = (SIZE[type] ?? 1) * c, q = size <= 4 ? p + 8 : v.getUint32(p + 8, le); if (q + size <= v.byteLength) m.set(v.getUint16(p, le), { type, n: c, at: q }); }
  return m;
}

/** "2026:03:03 14:02:11" -> seconds */
const stamp = (s: string | undefined) => { const m = s?.match(/^(\d{4})\D(\d\d)\D(\d\d)\D(\d\d)\D(\d\d)(?:\D(\d\d))?/); if (!m) return undefined; const [y, mo, d, h, mi, se] = m.slice(1).map(x => +(x ?? 0)) as [number, number, number, number, number, number]; return y < 1990 || !mo || !d ? undefined : Date.UTC(y, mo - 1, d, h, mi, se) / 1000; };

export async function about(file: Blob): Promise<About> {
  let v: DataView | null = null; try { v = await block(new Reader(file)); } catch { /* cut off or damaged: it says nothing */ }
  if (!v || v.byteLength < 8) return {};
  const le = v.getUint16(0) === 0x4949, main = list(v, v.getUint32(4, le), le), sub = (tag: number) => { const f = main.get(tag); return f ? list(v, v.getUint32(f.at, le), le) : new Map<number, Field>(); }, cam = sub(0x8769), gps = sub(0x8825);
  const word = (m: Map<number, Field>, tag: number) => { const f = m.get(tag); return f && text(v, f.at, f.n).replace(/\0.*$/s, '').trim(); };
  const wall = stamp(word(cam, 0x9003)), zone = word(cam, 0x9011)?.match(/^([+-])(\d\d):?(\d\d)/); let ahead = zone ? (zone[1] === '-' ? -1 : 1) * (+zone[2]! * 60 + +zone[3]!) : undefined;
  // an older camera writes no zone, but often the time of the satellites
  const day = word(gps, 0x1d), clock = gps.get(7);
  if (wall !== undefined && ahead === undefined && day && clock?.type === 5 && clock.n === 3) {
    const part = (i: number) => v.getUint32(clock.at + i * 8, le) / (v.getUint32(clock.at + i * 8 + 4, le) || 1), t = stamp(`${day} 00:00:00`), d = t === undefined ? NaN : (wall - (t + part(0) * 3600 + part(1) * 60 + part(2))) / 60, near = Math.round(d / 15) * 15;
    if (Math.abs(d - near) < 4 && Math.abs(near) <= 840) ahead = near;
  }
  const lens = word(cam, 0xa434) ?? '', note = cam.get(0x9286), shot = note !== undefined && /screenshot/i.test(text(v, note.at, note.n).replace(/\0/g, ''));
  return { wall, ahead, selfie: /front/i.test(lens), camera: !shot && !!(word(main, 0x10f) ?? word(main, 0x110)) };
}
