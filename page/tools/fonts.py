"""fonts.py <Rubik.ttf> <GoogleSansFlex.ttf>: makes fonts/rubik.woff2 and fonts/sans.woff2 out of the variable typefaces of github.com/google/fonts (ofl/rubik, ofl/googlesansflex).
Only the weights of the page, and the Latin letters of all European languages. Needs fonttools and brotli."""
import os, subprocess, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
HERE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'fonts')
# Basic Latin, Latin-1, Latin Extended-A, the letters of Romanian, Croatian, Sami, Maltese and Welsh beyond them, marks, currencies, and the blanks that stand in numbers
SIGNS = 'U+0020-007E,U+00A0-017F,U+018F,U+0192,U+01B7,U+01CD-01D4,U+01E4-01EF,U+01F4-01F5,U+01FA-021B,U+021E-021F,U+022A-0233,U+0237,U+0259,U+0292,U+02C6-02C7,U+02D8-02DD,U+0300-0304,U+0306-030C,U+0326-0328,U+1E02-1E03,U+1E0A-1E0B,U+1E1E-1E1F,U+1E40-1E41,U+1E56-1E57,U+1E60-1E61,U+1E6A-1E6B,U+1E80-1E85,U+1E9E,U+1EF2-1EF3,U+2002-200A,U+2010-2015,U+2018-201F,U+2020-2022,U+2026,U+202F,U+2030,U+2032-2033,U+2039-203A,U+2044,U+20A0-20BF,U+2116,U+2122,U+2190-2193,U+2212,U+2260,U+2264-2265,U+221E,U+2248'
def make(src, name, axes, features):
    f = TTFont(src); print(name, [(a.axisTag, a.minValue, a.maxValue) for a in f['fvar'].axes]); f = instancer.instantiateVariableFont(f, axes); t = os.path.join(HERE, name + '.ttf'); f.save(t)
    subprocess.run([sys.executable, '-m', 'fontTools.subset', t, f'--output-file={HERE}/{name}.woff2', '--flavor=woff2', '--unicodes=' + SIGNS, '--layout-features=' + features, '--no-hinting', '--desubroutinize'], check=True); os.remove(t)
    g = TTFont(f'{HERE}/{name}.woff2'); print(name, len(g.getBestCmap()), 'signs', round(os.path.getsize(f'{HERE}/{name}.woff2') / 1024, 1), 'KB')
make(sys.argv[1], 'rubik', {'wght': (700, 900)}, 'kern,mark,mkmk,ccmp,locl')
make(sys.argv[2], 'sans', {'wght': (700, 800), 'opsz': 48, 'wdth': 100, 'slnt': 0, 'ROND': 0}, 'kern,mark,mkmk,ccmp,locl')
