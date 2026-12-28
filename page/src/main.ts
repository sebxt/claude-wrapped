import { check, pack, read } from './address';
import { Blocks } from './blocks';
import { bless } from './blocks/film';
import example from './example.json';
import { again, prefer } from './files';
import { H, LINK, place, rem, W } from './fit';
import type { Story } from './format';
import { Music, type LookName } from './music';
import { Paper } from './paper';
import { Photos } from './photos';
import { calm, type Look, type Screen } from './screen';
import { copier, Start, type Mode } from './start';
import { Player } from './story';
import { speak, ui } from './ui';

const PRESS = 260, SLOP = 24;   // a longer touch holds the story, a finger that slides further is no tap
const HORN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="horn" d="M4 9.2h3.4L12 5.2v13.6l-4.6-4H4z"/><path class="wave" d="M15.2 9a4.2 4.2 0 0 1 0 6M17.8 6.4a7.9 7.9 0 0 1 0 11.2"/><path class="cross" d="M16 9.6l4.8 4.8M20.8 9.6L16 14.4"/></svg>';
const tool = new URLSearchParams(location.search).has('tool');   // the tools look at single moments

const root = document.getElementById('app')!, area = document.createElement('div'), stage = document.createElement('div'), bar = document.createElement('div'), horn = document.createElement('button');
area.className = 'area'; stage.className = 'stage'; bar.className = 'bar'; bar.setAttribute('aria-hidden', 'true'); horn.className = 'horn'; horn.type = 'button'; horn.innerHTML = HORN; 
stage.setAttribute('role', 'group'); stage.setAttribute('aria-live', 'polite'); root.append(area, stage);
let story: Story, link = '', mode: Mode = 'line'; const share = copier(() => ui.link, () => link), make = document.createElement('button'); make.type = 'button'; make.className = 'copy'; make.addEventListener('click', () => leave());
for (const b of [share, make]) { b.classList.add('link'); b.style.cssText = `left:${rem(LINK.x)};top:${rem(LINK.y)};width:${rem(LINK.w)};height:${rem(LINK.h)}`; }
const chrome = document.createElement('div'); chrome.className = 'chrome'; chrome.append(bar, horn, share, make); stage.append(chrome);

const music = new Music(); let start: Start | null = null, player: Player | null = null, name: LookName | null = null, card = false;
const looks: Record<LookName, () => Look> = { blocks: () => new Blocks(story), paper: () => new Paper(story), photos: () => new Photos(story, mode === 'line') };

function fit() {
  const r = root.getBoundingClientRect(), a = area.getBoundingClientRect(), q = place({ left: a.left - r.left, top: a.top - r.top, width: a.width, height: a.height }, r.width, r.height); card = q.card;
  document.documentElement.style.fontSize = `${q.k * 10}px`; document.documentElement.classList.toggle('card', q.card);
  stage.style.cssText = `left:${q.x}px;top:${q.y}px;width:${rem(W)};height:${rem(H)}`; stage.style.setProperty('--m', String(+q.m.toFixed(4)));
}
/** the color around the picture and of the browser's bars */
function paint(s: Screen) {
  chrome.classList.toggle('dark', s.shot.dark); if (!card) document.documentElement.style.backgroundColor = s.shot.ground; else document.documentElement.style.backgroundColor = '';
  document.querySelector('meta[name="theme-color"]')!.setAttribute('content', card ? '#ECEAE4' : s.shot.ground);
}
function begin(from?: Screen) {
  name = null; const s = start = new Start(mode, choose); stage.classList.add('at-start'); for (const b of [share, make]) b.classList.remove('on'); stage.insertBefore(s.el, chrome); if (s.shot.say) stage.setAttribute('aria-label', s.shot.say); else stage.removeAttribute('aria-label'); fit(); paint(s);
  if (tool) return; s.play(); if (!from) return;
  from.el.style.zIndex = '2'; from.el.classList.add('over'); const t0 = performance.now(), f = (now: number) => { const q = calm.matches ? 1 : Math.min(1, (now - t0) / 280); from.el.style.transform = `translateY(${rem(q * q * H * 1.03)})`; if (q < 1) requestAnimationFrame(f); else { from.free(); tunes(); } }; requestAnimationFrame(f);
}
const names = (): LookName[] => (mode === 'three' || mode === 'line' ? ['blocks', 'paper', 'photos'] : ['blocks', 'paper']);
const tunes = () => { if (!tool) for (const k of names()) music.fetch(k); };
function choose(l: LookName) {
  if (player || !start) return; const look = looks[l](); if (!look.shots.length) return; name = l; prefer(l); music.wake(); music.play(l); if (!calm.matches) bless(); const s = start; start = null; stage.classList.remove('at-start');
  player = new Player(look, stage, bar, music, { paint, over: leave, last: on => { const y = rem(player?.cur?.shot.link ?? LINK.y); if (on) for (const b of [share, make]) b.style.top = y; share.classList.toggle('on', on && (mode === 'three' || mode === 'mine')); make.classList.toggle('on', on && (mode === 'friend' || mode === 'line')); } }, !tool, mode === 'line'); player.open(0, 1, s);
}
/** back to the three bands */
function leave() { const c = player?.end() ?? null; player = null; prefer(null); music.play(null); begin(c ?? undefined); }
function sound(on: boolean) { music.sound(on); horn.classList.toggle('off', !on); horn.setAttribute('aria-label', on ? ui.mute : ui.loud); }
/** whose story it is decides what the page says, and in which language */
function play(s: Story, m: Mode) { story = s; mode = m; document.documentElement.lang = s.lang ?? 'en'; speak(s.lang); share.textContent = ui.link; make.textContent = ui.own; horn.setAttribute('aria-label', music.sounds ? ui.mute : ui.loud); }

// ---------- hands, keys, and a page that is put away
const OWN = 'button, a, input, label, select, textarea';
let down: { x: number; y: number; t: number; id: number; on: Element | null } | null = null;
root.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button || !player) return; down = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, on: (e.target as Element).closest(OWN) }; if (!down.on) player.hold('hand', true); });
const up = (e: PointerEvent, cancel: boolean) => {
  if (!down || e.pointerId !== down.id) return; const d = down, tap = !cancel && e.timeStamp - d.t < PRESS && Math.hypot(e.clientX - d.x, e.clientY - d.y) < SLOP; down = null; player?.hold('hand', false);
  if (!tap || d.on || !player) return; music.wake(); const s = stage.getBoundingClientRect(); player.hold('key', false); player.step(e.clientX < s.left + s.width / 2 ? -1 : 1);
};
window.addEventListener('pointerup', e => up(e, false)); window.addEventListener('pointercancel', e => up(e, true)); root.addEventListener('contextmenu', e => e.preventDefault());
horn.addEventListener('click', () => sound(!music.sounds));
for (const t of ['pointerup', 'touchend', 'click'] as const) window.addEventListener(t, e => { if (player && !(e.target instanceof Node && horn.contains(e.target))) music.wake(); }, { passive: true });
window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || (e.target as Element).closest('input, textarea, select')) return; if (e.key === 'm' || e.key === 'M') { sound(!music.sounds); return; } if (!player) return;
  const go = (by: 1 | -1) => { music.wake(); player!.hold('key', false); music.hold('key', false); player!.step(by); };
  if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'Escape') leave();
  else if (e.key === ' ' && !(e.target as Element).closest(OWN)) { e.preventDefault(); const on = !player.state.stops.includes('key'); player.hold('key', on); music.hold('key', on); }
});
const away = () => { down = null; player?.hold('hand', false); player?.hold('away', true); music.hold('away', true); }, back = () => { if (document.hidden) return; player?.hold('away', false); music.hold('away', false); again(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); else back(); }); window.addEventListener('pagehide', away); window.addEventListener('pageshow', back); window.addEventListener('online', again);
window.addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit); window.addEventListener('hashchange', () => location.reload());

// ---------- for the tools: look, screen, and the seconds after the tap
const frames = () => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
const api = {
  get state() { return { look: name, start: !!start, mode, invented: mode === 'line', link, ...player?.state, sound: music.sounds, beat: music.beat(), audio: music.state }; }, get story() { return story; }, get cur() { return player?.cur; }, get ui() { return ui; },
  shots: (l: LookName) => looks[l]().shots,
  /** another story, as if it stood in the address */
  async tell(x: unknown) { const s = check(x); if (!s) return false; if (player) { player.end()?.free(); player = null; } start?.free(); start = null; play(s, kind(s)); begin(); return true; },
  async show(l: LookName, i: number, prev = true) { if (player) { player.end()?.free(); player = null; } if (!start) begin(); choose(l); const s = player as unknown as Player, go = async (j: number) => { s.open(j, 1); await s.seek(60); }; if (prev && i > 0) await go(i - 1); if (i > 0) s.open(i, 1); return s.state; },
  async at(t: number) { await player!.seek(t); await frames(); return player!.state; },
  async start(t: number) { if (player) { player.end()?.free(); player = null; } if (!start) begin(); await start!.seek(t); await frames(); },
};
if (tool || navigator.webdriver) (window as never as { wrapped: unknown }).wrapped = api;

/** whose story it is, and whether it has enough lines for photos */
const kind = (s: Story): Mode => ((s.lines?.length ?? 0) >= 20 ? 'three' : s.mine ? 'mine' : 'friend');
/** what a friend gets: the screens, without the lines for the photos */
const shared = ({ lines: _, mine: __, tz: ___, ...s }: Story): Story => s;
/** The address for friends stands in the bar, for the person too: whoever copies it from there sends the screens and nothing else. This browser remembers the rest, for the next time that the page is opened with it. */
const memory = { get: async () => { try { return await read(localStorage.getItem('story') ?? ''); } catch { return null; } }, put: (hash: string) => { try { localStorage.setItem('story', hash); history.replaceState(null, '', link); } catch { /* a browser that keeps nothing: the address stays as it is */ } } };
async function main() {
  let s = await read(location.hash); const whole = !!(s?.mine || s?.lines); if (s && !whole) { const own = await memory.get(); if (own && JSON.stringify(shared(own)) === JSON.stringify(s)) s = own; }
  const playable = s && new Blocks(s).shots.length > 2 ? s : null; play(playable ?? check(example)!, playable ? kind(playable) : 'line'); document.title = `Claude Wrapped ${story.year}`;
  link = `${location.origin}${location.pathname}#${await pack(shared(story))}`; if (!tool && playable && whole) memory.put(location.hash);
  fit(); await Promise.race([Promise.all(['900 20px Rubik', '700 20px Rubik', '800 20px Sans', '700 20px Sans'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 3000))]);
  begin(); document.documentElement.dataset.ready = '1'; if (tool) return;
  // the first screens of each look, then the music: whatever is tapped, it is there
  await start!.ready; const all = names().map(k => looks[k]()); for (const l of all) l.fetch(0); tunes(); for (const l of all) l.fetch(1);
}
void main();
