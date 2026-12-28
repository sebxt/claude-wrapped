#!/usr/bin/env python3
"""python3 serif.py SourceSerif4.ttf ../serif.bin
The letters of the Paper look as cut outlines: Source Serif 4 (SIL Open Font License 1.1, see ../OFL.txt), at one or more weights, optical size 30.
The parts of a letter overlap in the typeface; here every letter becomes one clean outline, because it is cut from one piece of paper. Needs fontTools, numpy and shapely.
serif.bin = deflate (raw) of numbers, each a varint, signed ones as zigzag: cuts; per cut: units of an em, signs; per sign: code (as step from the last), advance, rings, per ring: points, per point dx, dy;
then the kerning: how many left classes, right classes, the class of each sign on both sides, pairs, per pair: left, right, value. y down, base line 0; advances and kerning in 1000 to an em."""
import sys, zlib
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import LineString, Polygon
from shapely.ops import polygonize, unary_union
CUTS = [(dict(wght=900, opsz=30), 4000, .1), (dict(wght=760, opsz=30), 1500, .2)]          # big words and numbers; sentences: how the typeface is set, units of an em, how far the outline may be from the drawn one (1000 = an em)
SKIP = lambda c: 0x2070 <= c <= 0x209f or 0xbc <= c <= 0xbe or 0x2150 <= c <= 0x215f or 0xfb00 <= c <= 0xfb06 or 0x2b0 <= c <= 0x36f or 0x1d00 <= c <= 0x1dbf or c >= 0x10000 or c in (0xb2, 0xb3, 0xb9, 0xa0, 0xad)
def points(pen, tol):
    out = []; c = []
    def curve(a, q, e):
        d = max(abs(a[0] - 2 * q[0] + e[0]), abs(a[1] - 2 * q[1] + e[1])); n = max(1, int(np.ceil(np.sqrt(d / (4 * tol)))))
        for k in range(1, n + 1): t = k / n; c.append(((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * q[0] + t * t * e[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * q[1] + t * t * e[1]))
    for op, a in pen.value:
        if op == 'moveTo': c = [a[0]]
        elif op == 'lineTo': c.append(a[0])
        elif op == 'qCurveTo':
            pts = list(a)
            if pts[-1] is None: pts.pop(); m = tuple((u + v) / 2 for u, v in zip(pts[-1], pts[0])); c = [m]; pts.append(m)
            for i in range(len(pts) - 1): curve(c[-1], pts[i], pts[i + 1] if i == len(pts) - 2 else tuple((u + v) / 2 for u, v in zip(pts[i], pts[i + 1])))
        elif op == 'closePath' and len(c) > 2: out.append(c)
    return out
def clean(cs):
    """everything the contours go around, as one outline"""
    if not cs: return Polygon()
    lines = unary_union([LineString(c + [c[0]]) for c in cs]); keep = []
    for f in polygonize(lines):
        p = f.representative_point(); w = 0
        for c in cs:
            for (ax, ay), (bx, by) in zip(c, c[1:] + c[:1]):
                if (ay <= p.y) != (by <= p.y) and ((bx - ax) * (p.y - ay) - (p.x - ax) * (by - ay) > 0) == (by > ay): w += 1 if by > ay else -1
        if w: keep.append(f)
    return unary_union(keep).buffer(.4, join_style=2).buffer(-.4, join_style=2)
def kern(f, names):
    """how much closer the second sign stands, for every pair: the first table that knows the pair decides"""
    G = f['GPOS'].table; idx = sorted({i for r in G.FeatureList.FeatureRecord if r.FeatureTag == 'kern' for i in r.Feature.LookupListIndex}); n = len(names); K = np.zeros((n, n), int); done = np.zeros((n, n), bool); at = {}
    for i, g in enumerate(names): at.setdefault(g, []).append(i)
    for i in idx:
        for s in G.LookupList.Lookup[i].SubTable:
            s = getattr(s, 'ExtSubTable', s)
            if s.LookupType != 2: continue
            L = [(g, k) for k, g in enumerate(s.Coverage.glyphs) if g in at]
            if s.Format == 1:
                for g, k in L:
                    for r in s.PairSet[k].PairValueRecord:
                        for b in at.get(r.SecondGlyph, []):
                            for a in at[g]:
                                if not done[a, b]: K[a, b] = getattr(r.Value1, 'XAdvance', 0) or 0; done[a, b] = True
            else:
                c2 = np.array([s.ClassDef2.classDefs.get(g, 0) for g in names])
                for g, _ in L:
                    row = np.array([getattr(r.Value1, 'XAdvance', 0) or 0 for r in s.Class1Record[s.ClassDef1.classDefs.get(g, 0)].Class2Record])[c2]
                    for a in at[g]: new = ~done[a] & (c2 > 0); K[a, new] = row[new]; done[a] |= new
    return K
def main(src, dst):
    out = bytearray()
    def u(v):
        while v > 127: out.append(v & 127 | 128); v >>= 7
        out.append(v)
    z = lambda v: u(v * 2 if v >= 0 else -v * 2 - 1)
    u(len(CUTS))
    for cut, em, tol in CUTS:
        u(em)
        f = instancer.instantiateVariableFont(TTFont(src), cut); gs = f.getGlyphSet(); cm = f.getBestCmap(); num = {}
        for r in f['GSUB'].table.FeatureList.FeatureRecord:      # digits as wide as they are
            if r.FeatureTag == 'pnum':
                for i in r.Feature.LookupListIndex:
                    for s in f['GSUB'].table.LookupList.Lookup[i].SubTable: num.update(getattr(s, 'ExtSubTable', s).mapping)
        codes = sorted(c for c in cm if not SKIP(c)); names = [num.get(cm[c], cm[c]) if 48 <= c <= 57 else cm[c] for c in codes]; u(len(codes)); last = 0; total = 0
        for c, g in zip(codes, names):
            pen = DecomposingRecordingPen(gs); gs[g].draw(pen); p = clean(points(pen, tol)).simplify(tol); ps = [q for q in getattr(p, 'geoms', [p]) if not q.is_empty and q.area > 40]
            R = [r for q in ps for r in [q.exterior, *[h for h in q.interiors if Polygon(h).area > 12]]]; u(c - last); last = c; u(round(gs[g].width)); u(len(R))
            for r in R:
                P = [(round(x * em / 1000), round(-y * em / 1000)) for x, y in r.coords[:-1]]; P = [q for i, q in enumerate(P) if q != P[i - 1]]; u(len(P)); x = y = 0; total += len(P)
                for a, b in P: z(a - x); z(b - y); x, y = a, b
        K = kern(f, names); A, a = np.unique(K, axis=0, return_inverse=True); B, b = np.unique(A, axis=1, return_inverse=True); a, b = a.ravel(), b.ravel(); u(B.shape[0]); u(B.shape[1])
        for v in a: u(int(v))
        for v in b: u(int(v))
        N = np.argwhere(B); u(len(N))
        for i, j in N: u(int(i)); u(int(j)); z(int(B[i, j]))
        print(cut, len(codes), 'signs,', total, 'points,', len(N), 'pairs of', B.shape, 'classes')
    c = zlib.compressobj(9, zlib.DEFLATED, -15, 9); d = c.compress(bytes(out)) + c.flush(); open(dst, 'wb').write(d); print(dst, len(out), '->', len(d), 'bytes')
main(*sys.argv[1:3])
