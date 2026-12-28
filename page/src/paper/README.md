# Paper

Cut paper, drawn live with WebGL2. Every piece is a solid with real heights, seen straight from above, in one sun and one sky. A shadow falls on what lies below at the height at which it lies. Nothing is a picture: any word in any alphabet can be cut.

All lengths are points of the page: x to the right, y down, z up from the table. The page is 402 x 714; the phone shows it from y = -62 to y = 812, and a little more at each side.

| file | what it does |
| --- | --- |
| `index.ts` | the look: which moment has which scene (`SCENES`), and the change between two sheets |
| `scene.ts` | `Scene`, what all screens share. A new scene extends it |
| `sheet.ts` | `Sheet` (one screen), `Piece` (one piece of paper), and the ways in which pieces come |
| `type.ts` | letters: `row`, `block`, `fit`, `broken`, `wide`, `digits` |
| `shape.ts` | outlines: `rect`, `oval`, `path` (an SVG path), `moved`, `inset`, `grown`, `gap` |
| `gl.ts`, `shade.ts` | the light. No scene needs to look in here |
| `open.ts`, `word.ts`, `spell.ts`, `streak.ts` | the scenes; `pile.ts` lets slips fall onto each other, `star.ts` is the outline of the star |
| `serif.bin` | Source Serif 4 (`OFL.txt`) as outlines, made by `make/serif.py` |

## A scene

Two functions. `cut` cuts everything and gives back the sheet; it runs once, in small turns, before the screen is needed. `move(t)` lays every piece where it is `t` seconds after the first motion. It knows only `t`: the same `t` is always the same picture. At `t = dur` every piece lies at rest.

```ts
import { out, p } from '../fit';
import { Scene } from './scene';
import { rect } from './shape';
import { DAY, drop, Sheet, type Piece } from './sheet';
import { block, broken, fit, row, type Type } from './type';

/** A slip is rolled out on the table, and the words fall on it. */
export class Tiny extends Scene {
  static color = '#2454D6'; static light = DAY; dur = 1.7;
  private say: Piece[] = []; private slip!: Piece; private big: Piece[] = [];
  protected *cut() {
    const b = this.beat, s = new Sheet(Tiny.color, Tiny.light);
    const small: Omit<Type, 'size'> = { weight: 1, by: 'middle', x: 201 }, a = broken(b.a!, 340, 2, { ...small, size: 36 });
    this.say = s.letters(block(a.rows, { ...small, size: a.size, y: 170 }), { color: '#FFFFFF', z: 0.6, thick: 1.1 }); yield;
    this.slip = s.cut([rect(36, 290, 330, 180)], { color: '#FFC83D', z: 0.5, thick: 0.8, warp: 2, edge: { w: 0.5 } }); yield;
    const size = fit(b.b!, 270, 150);
    this.big = s.letters(row(b.b!, { size, by: 'middle', x: 201, y: 380 + size * 0.23 }), { color: '#1D1A17', z: 4, thick: 2, warp: 2 });
    return s;
  }
  protected move(t: number) {
    this.say.forEach((q, i) => drop(q, t, 0.02 + i * 0.01));
    if (t < 0.45) this.slip.hide(); else this.slip.roll(out(p(t, 0.45, 0.6), 2), { r: 26 });
    this.big.forEach((q, i) => drop(q, t, 1 + i * 0.06, 0.3, 160, { rot: i % 2 ? 8 : -8 }));
  }
}
```

Then one name in `SCENES` in `index.ts`: `tiny: Tiny`.

- `color` and `light` are the bare table. The color of the browser's bars and of the empty first picture is worked out from them.
- `this.beat` is the moment (`a`, `b`, `c`, `n` ... of `format.ts`), `this.story.lang` the language for `digits`.
- `yield` after every few pieces, at the latest after about 5 ms of work.
- Drawing, the clock, waiting, a screen at rest, reduced motion, a lost graphics chip and tidying up are done by `Scene`.

## Paper

`sheet.cut(shape, paper)` cuts one piece, which lies at rest where the shape is on the page. `sheet.letters(row, paper)` cuts every letter as a piece of its own.

| option | meaning | usual |
| --- | --- | --- |
| `color` | the paper, before the light falls on it | |
| `z` | height of its lower side above the table. What lies on something needs a `z` above it: its `z` + `thick` + `warp` | sentence 0.6, on the table 3 |
| `thick` | | sentence 1.1, digits 1.4 to 3 |
| `warp` | up to so many points of a soft wave: large pieces are never quite flat | digits 5, large sheets 2 |
| `edge` | a lighter cut edge: `w` wide, sloping down by `drop` | `{ w: 0.5 }` |
| `lift` | height by place, for folds, curls and a corner that comes up | `lift: (x, y) => ...` |
| `step` | the longest side of its triangles. A flat piece that is going to bend or roll needs one | 9, large sheets 16 |
| `grain`, `var`, `fiber` | rough, uneven, with the short fibers of construction paper | 0.10, 0.05, 0 |
| `print` | what is printed on it (lines, small words): `{ from, at, ink }` = this part of the canvas that was given to `sheet.print(canvas)` before, on this part of the page. One canvas for a sheet, 3 or 4 pixels for a point | |
| `dark` | how much of the sky it takes from what lies around it | 1 |

A table with printed lines is a piece that covers the page: `s.cut([rect(-60, -130, 522, 1000)], { color, z: 0.05, thick: 0, print })`.

`sheet.body(corners, directions, triangles, paper)` takes any other body: the rings of the chain are made so.

## Motion

`piece.set({ x, y, h, rot, tx, ty, axis, scl })` lays a piece somewhere, seen from where it rests; `piece.set()` is at rest, `piece.hide()` not there yet. `h` is height: the shadow walks away and gets soft by itself. `near(h)` is how much larger a piece looks at that height. `piece.set(way, bend)` changes the piece itself: `bend(c, i)` gets every corner at rest as `[x, y, z, nx, ny, nz]` and changes it.

| | |
| --- | --- |
| `drop(piece, t, at, dur, h, { x, y, rot })` | falls and lies still |
| `slide(piece, t, at, dur, { x, y, h, rot })` | is pushed in a little above the table and comes down |
| `piece.roll(q, { ang, r })` | is laid down from one side to the other, `q` from 0 to 1, `r` = how tight the curl is |
| `fall(q)`, `bump(t, at, dur)` | slow start and full speed at the end; up and down once |

A curve that ends: `1 - out(p(t, at, dur), n)`, which is exactly 0 at the end. Every motion must end so, because the picture at rest is the picture that was designed.

## Type

`row(text, { size, x, y, by, weight, track, air })` sets one row by its ink: `x` is its left edge, its middle or its right edge (`by`), `y` the line on which it stands. `weight` 0 is for big words and numbers, 1 for sentences. `air` keeps two letters apart by so many points, because they are pieces of paper. `fit(text, width, most)` is the largest size for a width; `broken(text, width, rows, type)` finds the best line breaks and the size; `block(rows, type, lead)` sets them.

Signs that Source Serif 4 does not have (Chinese, Arabic, Hindi ...) are cut from a typeface of the phone. Emoji are left out.

## What it costs

A frame is one block of triangles, drawn three times: as the sun sees it, as we see it, and the picture. The number of pieces hardly matters (the pile has 1,300), the number of corners that `bend` moves in one frame does: a few thousand. When a phone is too slow, the paper is drawn coarser while it moves; at rest it is always sharp. There is one canvas for all screens; `Scene` moves it to the screen that stands.
