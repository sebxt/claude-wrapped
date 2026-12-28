#!/usr/bin/env python3
"""python3 star.py icon.svg ../star.ts
The burst of the cover: the star of an svg (one path) and, around it, five larger ones with round corners, each the hole of a sheet that lies higher. Needs fontTools and shapely."""
import re, sys
from fontTools.pens.recordingPen import RecordingPen
from fontTools.svgLib.path import parse_path
from shapely import affinity
from shapely.geometry import Polygon
HUB, K, OFF = (136.0, 130.7), 1.86, (70, 50, 33, 20, 9.5, 0)      # the middle of the star in the svg, points per unit of it, how much larger each hole is (points)
def bez(p, n):
    o = []
    for i in range(1, n + 1):
        t = i / n; q = list(p)
        while len(q) > 1: q = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(q, q[1:])]
        o.append(q[0])
    return o
pen = RecordingPen(); parse_path(re.search(r' d="([^"]+)"', open(sys.argv[1]).read()).group(1), pen); c = []
for op, a in pen.value:
    if op == 'moveTo': c = [a[0]]
    elif op == 'lineTo': c.append(a[0])
    elif op == 'curveTo': c += bez([c[-1], *a], 14)
star = affinity.translate(affinity.scale(Polygon(c).buffer(0), K, K, origin=HUB), -HUB[0], -HUB[1]); rows = []
for o in OFF:
    p = star.buffer(o, quad_segs=40) if o else star; p = p.simplify(.1); r = [(round(x * 20), round(y * 20)) for x, y in p.exterior.coords[:-1]]; r = [q for i, q in enumerate(r) if q != r[i - 1]]; d = [r[0]] + [(a[0] - b[0], a[1] - b[1]) for a, b in zip(r[1:], r)]; rows.append(' '.join(f'{x} {y}' for x, y in d)); print(o, len(r), [round(v, 1) for v in p.bounds])
open(sys.argv[2], 'w').write("/** Written by make/star.py: the holes of the six sheets of the cover, from the highest to the lowest, around 0, 0. Twentieths of a point, each step from the last corner. */\nexport const STAR = [\n" + ',\n'.join(f"  '{r}'" for r in rows) + "\n].map(s => { let x = 0, y = 0; return s.split(' ').map((v, i) => (i % 2 ? (y += +v) : (x += +v)) / 20); });\n")
