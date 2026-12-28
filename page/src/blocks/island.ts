import { at, picture } from '../files';
import { played, type Kind, type Story } from '../format';
import { made } from './film';

/** The island of the last screen holds a place for every scene of Blocks. A second film shows the same island with nature in their stead: a lake for the stadium, firs, palms. It lies over the first one wherever a place stands that this story did not have. The stadium is so large that the whole film is there once more without it, for the many who never filled one. */
/** the band of the phone in which the island lies, in points */
export const BAND = { y: 270, h: 380 } as const;
/** a mask in blocks/island.webp: its place there, its size, and where it lies in the band; two pixels are a point */
type Cut = [number, number, number, number, number, number];
/** for each scene: where the picture changes when its place is gone, and where its own things are seen. Written by the tool that makes the pictures. */
const AT: Partial<Record<Kind, [Cut, Cut]>> = {crowd:[[0,0,524,314,132,195],[286,316,308,279,229,198]],months:[[526,0,384,310,297,308],[0,316,284,281,356,311]],hello:[[596,316,285,206,49,35],[247,1138,237,65,62,90]],praise:[[0,599,143,205,631,50],[88,1138,35,73,737,52]],basic:[[145,599,234,201,0,154],[635,599,175,189,49,157]],word:[[381,599,252,192,526,197],[344,806,221,170,554,200]],lazy:[[812,599,205,189,0,508],[0,806,166,176,21,510]],many:[[168,806,174,173,620,380],[749,806,172,163,620,383]],tiny:[[567,806,180,163,128,428],[125,1138,120,72,176,475]],long:[[0,984,195,152,448,135],[0,1138,86,73,514,198]],mean:[[197,984,121,145,649,606],[320,984,111,140,657,609]],commands:[[433,984,178,104,403,595],[767,984,147,96,426,601]],late:[[613,984,152,98,207,98],[916,984,103,74,254,106]]};

/** the first film: with the stadium, or with the lake in its place */
export const base = (s: Story) => (made('end-lake') && !played(s, 'blocks').some(b => b.k === 'crowd') ? 'end-lake' : 'end');
/** the scenes whose place the second film has to cover. A warm word has its cakes there, too: in the first one the heap is of dynamite */
export function gone(s: Story): Kind[] {
  const seen = new Set<Kind>(played(s, 'blocks').filter(b => !(b.k === 'word' && b.mood === 'warm')).map(b => b.k)); if (base(s) === 'end-lake') seen.add('crowd');
  return (Object.keys(AT) as Kind[]).filter(k => !seen.has(k));
}
/** the mask for it: the address of a picture as large as the band */
export async function mask(s: Story): Promise<string> {
  const im = await picture(at('blocks/island.webp')), c = document.createElement('canvas'), g = c.getContext('2d')!, off = new Set(gone(s)); c.width = 804; c.height = BAND.h * 2;
  const put = ([x, y, w, h, X, Y]: Cut) => g.drawImage(im, x, y, w, h, X, Y, w, h);
  for (const k of off) put(AT[k]![0]);
  g.globalCompositeOperation = 'destination-out'; for (const [k, v] of Object.entries(AT)) if (!off.has(k as Kind) && !(k === 'crowd' && base(s) === 'end-lake')) put(v[1]);
  return new Promise((yes, no) => c.toBlob(b => (b ? yes(URL.createObjectURL(b)) : no(new Error('mask'))), 'image/png'));
}
