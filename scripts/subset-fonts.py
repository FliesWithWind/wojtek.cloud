#!/usr/bin/env python3
"""Cut the self-hosted web fonts down to what this site uses, into src/assets/fonts/.

    python3 scripts/subset-fonts.py        # needs fonttools + brotli (pip install fonttools brotli)

Source: the OFL fontsource-variable packages in node_modules (latin and latin-ext files of each face).
Kept: Basic Latin, Latin-1, Latin Extended-A (Polish: ą ć ę ł ń ó ś ź ż), general punctuation, a few symbols;
the axes are narrowed to the ranges src/styles/*.css actually sets (Newsreader is pinned to its 18 pt text cut,
which halves it). A character outside the ranges falls back to the next face in the stack, never to a box.
Re-run after adding a face, an axis value or a script.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
NM = ROOT / 'node_modules' / '@fontsource-variable'
OUT = ROOT / 'src' / 'assets' / 'fonts'

# unicode-range values in src/styles/fonts.css must match these.
LATIN = '0000-00FF,0131,0152-0153,02C6,02DA,02DC,2000-206F,20AC,2122,2190-2193,2212,FEFF,FFFD'
LATIN_EXT = '0100-0130,0132-0151,0154-017F'

FACES = [
    # (source file, output name, axis limits, unicode ranges)
    ('tiktok-sans/files/tiktok-sans-latin-wdth-normal.woff2', 'tiktok-sans-latin.woff2', {'wdth': (100, 150), 'wght': (300, 650)}, LATIN),
    ('tiktok-sans/files/tiktok-sans-latin-ext-wdth-normal.woff2', 'tiktok-sans-latin-ext.woff2', {'wdth': (100, 150), 'wght': (300, 650)}, LATIN_EXT),
    ('newsreader/files/newsreader-latin-opsz-normal.woff2', 'newsreader-latin.woff2', {'wght': (300, 650), 'opsz': 18}, LATIN),
    ('newsreader/files/newsreader-latin-ext-opsz-normal.woff2', 'newsreader-latin-ext.woff2', {'wght': (300, 650), 'opsz': 18}, LATIN_EXT),
    ('newsreader/files/newsreader-latin-opsz-italic.woff2', 'newsreader-latin-italic.woff2', {'wght': (300, 650), 'opsz': 18}, LATIN),
    ('newsreader/files/newsreader-latin-ext-opsz-italic.woff2', 'newsreader-latin-ext-italic.woff2', {'wght': (300, 650), 'opsz': 18}, LATIN_EXT),
]


def unicodes(ranges: str):
    out = []
    for r in ranges.split(','):
        a, _, b = r.partition('-')
        out.extend(range(int(a, 16), int(b or a, 16) + 1))
    return out


OUT.mkdir(parents=True, exist_ok=True)
for src, name, axes, ranges in FACES:
    font = TTFont(NM / src, lazy=False)
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'tnum', 'lnum', 'onum', 'pnum', 'case']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    s = subset.Subsetter(opts)
    s.populate(unicodes=unicodes(ranges))
    s.subset(font)
    font = instancer.instantiateVariableFont(font, axes)
    path = OUT / name
    font.flavor = 'woff2'
    font.save(path)
    print(f'{path.relative_to(ROOT)}: {path.stat().st_size // 1024} KB')
