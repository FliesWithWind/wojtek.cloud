#!/usr/bin/env python3
"""Draw the Blue School voyage route maps as static nautical-chart SVGs (no tiles, no scripts, no tracking).

    python3 scripts/make-maps.py [OUT_DIR]   # default: src/content/posts/blue-school-voyage
    python3 scripts/make-maps.py --cut ne_50m_land.geojson   # re-cut scripts/data/ne_50m_land_atlantic.geojson

Needs: numpy, Pillow, fonttools, brotli (pip install numpy pillow fonttools brotli) and `npm install` (the TikTok Sans files).

Data and licences
- Coastlines: Natural Earth 1:50m land, public domain (https://www.naturalearthdata.com/about/terms-of-use/), cut to the
  North Atlantic and rounded: scripts/data/ne_50m_land_atlantic.geojson. --cut rebuilds it from the full file
  (https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson).
- Port positions: the place pins of the owner's shared Google Photos album (its own route map).
- Label font: TikTok Sans from @fontsource-variable/tiktok-sans (SIL OFL), cut to the glyphs of each map and embedded in the SVG
  as a data URI, because an SVG shown as an <img> cannot use the page's web fonts.

Look: one chart sheet that works on the light and the dark page (a chart is a sheet, like the site's white-ground diagrams;
an <img> SVG only sees the OS colour scheme, not the site's manual light/dark switch).

Every leg is routed over water (A* on a land mask) and the final line is sampled against the land polygons; the script exits
with an error if any point is on land more than PORT_KM from a port pin. tests/voyage-post.test.mjs repeats that on the SVGs.
"""
import base64, heapq, io, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'scripts' / 'data' / 'ne_50m_land_atlantic.geojson'
BBOX = (-72.0, 16.0, -12.0, 60.0)  # lon0, lon1, lat0, lat1 kept in the data file

# ---------------------------------------------------------------------------------------------------- data
def clip_ring(ring, x0, x1, y0, y1):
    """Sutherland-Hodgman against a rectangle."""
    def run(pts, inside, cross):
        out = []
        for i, c in enumerate(pts):
            prev = pts[i - 1]
            if inside(c):
                if not inside(prev): out.append(cross(prev, c))
                out.append(c)
            elif inside(prev): out.append(cross(prev, c))
        return out
    def ix(v): return lambda a, b: (v, a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]))
    def iy(v): return lambda a, b: (a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]), v)
    for inside, cross in ((lambda c: c[0] >= x0, ix(x0)), (lambda c: c[0] <= x1, ix(x1)), (lambda c: c[1] >= y0, iy(y0)), (lambda c: c[1] <= y1, iy(y1))):
        if not ring: break
        ring = run(ring, inside, cross)
    return ring

if len(sys.argv) > 2 and sys.argv[1] == '--cut':
    src = json.load(open(sys.argv[2]))
    feats = []
    for f in src['features']:
        g = f['geometry']
        for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
            rings = [clip_ring([tuple(p[:2]) for p in r], *BBOX[:2], *BBOX[2:]) for r in poly]
            if len(rings[0]) > 2:  # keep the outline and the holes that survive the cut
                feats.append({'type': 'Feature', 'properties': {}, 'geometry': {'type': 'Polygon', 'coordinates': [[[round(x, 3), round(y, 3)] for x, y in r] for r in rings if len(r) > 2]}})
    DATA.parent.mkdir(parents=True, exist_ok=True)
    DATA.write_text(json.dumps({'type': 'FeatureCollection', 'name': 'ne_50m_land cut to the North Atlantic (Natural Earth, public domain)', 'features': feats}, separators=(',', ':')))
    print(f'{len(feats)} polygons -> {DATA} ({DATA.stat().st_size // 1024} KB)')
    sys.exit(0)

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'src' / 'content' / 'posts' / 'blue-school-voyage'
land = json.load(open(DATA))

P = {  # name: (lat, lon)
    'Ostende': (51.2154, 2.9287), 'A Coruña': (43.3623, -8.4115), 'Cascais': (38.6971, -9.4223),
    'Portimão': (37.1362, -8.5377), 'Alicante': (38.3460, -0.4907), 'Águilas': (37.4119, -1.5826),
    'Gibraltar': (36.1408, -5.3536), 'Málaga': (36.7213, -4.4213), 'Las Palmas': (28.1235, -15.4363),
    'Mindelo': (16.8765, -24.9813), 'Fernando de Noronha': (-3.8576, -32.4297), 'Barbados': (13.1939, -59.5432),
    'St Lucia': (13.9094, -60.9789), 'Sint Maarten': (18.0425, -63.0548), 'Saint Barthélemy': (17.9, -62.8333),
    'Sint Eustatius': (17.4890, -62.9736), 'Saint Kitts': (17.3026, -62.7177), 'Terre-de-Haut': (15.8570, -61.5924),
    'Le Marin': (14.4888, -60.8551), 'Kingstown': (13.1600, -61.2248), 'Mayreau': (12.6407, -61.3913),
    'Fort-de-France': (14.6161, -61.0588), 'Marie-Galante': (15.9235, -61.2572), 'Dominica': (15.4150, -61.3710),
}
# Order of stops as in the album's own route map (Warsaw -> Ostende is the trip to the ship, not drawn).
SEQ = ['Ostende', 'A Coruña', 'Cascais', 'Portimão', 'Alicante', 'Águilas', 'Gibraltar', 'Málaga', 'Las Palmas', 'Mindelo',
       'Fernando de Noronha', 'Barbados', 'St Lucia', 'Sint Maarten', 'Saint Barthélemy', 'Sint Eustatius', 'Saint Kitts',
       'Terre-de-Haut', 'Le Marin', 'Kingstown', 'Mayreau', 'Fort-de-France', 'St Lucia', 'Marie-Galante', 'Dominica', 'Terre-de-Haut']
NUM = {}
for n in SEQ:
    NUM.setdefault(n, len(NUM) + 1)

# ---------------------------------------------------------------------------------------------------- sea routing
POLYS = []  # (rings, (lon0, lon1, lat0, lat1))
for _f in land['features']:
    _poly = _f['geometry']['coordinates']
    _xs = [p[0] for p in _poly[0]]; _ys = [p[1] for p in _poly[0]]
    POLYS.append((_poly, (min(_xs), max(_xs), min(_ys), max(_ys))))

PORT_KM = 5.0  # a leg may touch land only within this distance of a port pin (the 1:50m coast puts some pins a bit inland)

def km(a, b):  # haversine, points are (lat, lon)
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

def merc(lat):
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))

def unmerc(y):
    return math.degrees(2 * math.atan(math.exp(y)) - math.pi / 2)

def land_mask(lon0, lon1, lat0, lat1, res):
    w, h = int((lon1 - lon0) / res) + 2, int((lat1 - lat0) / res) + 2
    im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im)
    for rings, (bx0, bx1, by0, by1) in POLYS:
        if bx1 < lon0 or bx0 > lon1 or by1 < lat0 or by0 > lat1:
            continue
        for k, ring in enumerate(rings):
            pts = [((x - lon0) / res, (lat1 - y) / res) for x, y in ring]
            d.polygon(pts, fill=255 if k == 0 else 0, outline=255 if k == 0 else 0)  # the outline keeps tiny islands
    return np.array(im) > 0

def dilate(m, k):
    o = m.copy()
    for dy in range(-k, k + 1):
        for dx in range(-k, k + 1):
            o |= np.roll(np.roll(m, dy, 0), dx, 1)
    return o

def route_leg(A, B):
    """Sea path from pin A to pin B (lat, lon): A* on a land mask grown by a safety margin, then straightened."""
    pad = 1.5
    lat0, lat1 = min(A[0], B[0]) - pad, max(A[0], B[0]) + pad
    lon0, lon1 = min(A[1], B[1]) - pad, max(A[1], B[1]) + pad
    res = 0.02 if (lat1 - lat0) * (lon1 - lon0) < 400 else 0.05
    free = ~dilate(land_mask(lon0, lon1, lat0, lat1, res), 1)
    h, w = free.shape
    cell = lambda p: (int(round((lat1 - p[0]) / res)), int(round((p[1] - lon0) / res)))
    centre = lambda c: (lat1 - c[0] * res, lon0 + c[1] * res)
    def snap(p):  # nearest free cell to a pin
        r0, c0 = cell(p)
        for rad in range(0, 40):
            best = None
            for r in range(max(0, r0 - rad), min(h, r0 + rad + 1)):
                for c in range(max(0, c0 - rad), min(w, c0 + rad + 1)):
                    if free[r, c] and (best is None or (r - r0) ** 2 + (c - c0) ** 2 < best[0]):
                        best = ((r - r0) ** 2 + (c - c0) ** 2, r, c)
            if best:
                return best[1], best[2]
        raise SystemExit(f'no sea cell near {p}')
    s, g = snap(A), snap(B)
    SQ = math.sqrt(2)
    def hh(r, c):
        dr, dc = abs(r - g[0]), abs(c - g[1])
        return max(dr, dc) + (SQ - 1) * min(dr, dc)
    dist = {s: 0.0}; prev = {}; heap = [(hh(*s), s)]; done = set()
    while heap:
        _, u = heapq.heappop(heap)
        if u in done:
            continue
        if u == g:
            break
        done.add(u)
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if not (dr or dc):
                    continue
                v = (u[0] + dr, u[1] + dc)
                if not (0 <= v[0] < h and 0 <= v[1] < w) or not free[v] or v in done:
                    continue
                nd = dist[u] + (SQ if dr and dc else 1)
                if nd < dist.get(v, 1e18):
                    dist[v] = nd; prev[v] = u; heapq.heappush(heap, (nd + hh(*v), v))
    if g not in prev and s != g:
        raise SystemExit(f'no sea route {A} -> {B}')
    cells = [g]
    while cells[-1] != s:
        cells.append(prev[cells[-1]])
    cells.reverse()
    def clear(c1, c2):
        n = max(abs(c1[0] - c2[0]), abs(c1[1] - c2[1])) * 2 + 1
        return all(free[int(round(c1[0] + (c2[0] - c1[0]) * t / n)), int(round(c1[1] + (c2[1] - c1[1]) * t / n))] for t in range(n + 1))
    keep, i = [cells[0]], 0
    while i < len(cells) - 1:  # string pulling: jump to the farthest cell still in clear sight
        j = len(cells) - 1
        while j > i + 1 and not clear(cells[i], cells[j]):
            j -= 1
        keep.append(cells[j]); i = j
    return [A] + [centre(c) for c in keep] + [B]

def check_on_water(path):
    """Sample every drawn segment (straight in the map's Mercator plane) against the land polygons; return the land hits."""
    res, bad = 0.004, []
    for a, b in zip(path, path[1:]):
        lon0, lon1 = min(a[1], b[1]) - 0.1, max(a[1], b[1]) + 0.1
        lat0, lat1 = min(a[0], b[0]) - 0.1, max(a[0], b[0]) + 0.1
        m = land_mask(lon0, lon1, lat0, lat1, res)
        n = max(2, int(max(abs(a[1] - b[1]), abs(merc(a[0]) - merc(b[0])) * 57.3) / res))
        for t in range(n + 1):
            f = t / n
            lat, lon = unmerc(merc(a[0]) + (merc(b[0]) - merc(a[0])) * f), a[1] + (b[1] - a[1]) * f
            if m[int(round((lat1 - lat) / res)), int(round((lon - lon0) / res))] and min(km((lat, lon), q) for q in P.values()) > PORT_KM:
                bad.append((round(lat, 3), round(lon, 3)))
    return bad

def to_coast(p):
    """A pin more than PORT_KM from the sea (an island centre, not a harbour) is drawn on the nearest coast instead."""
    res = 0.005
    lon0, lat1 = p[1] - 0.4, p[0] + 0.4
    m = land_mask(lon0, p[1] + 0.4, p[0] - 0.4, lat1, res)
    r0, c0 = int(round((lat1 - p[0]) / res)), int(round((p[1] - lon0) / res))
    if not m[r0, c0]:
        return p
    free = np.argwhere(~dilate(m, 2))
    r, c = free[np.argmin((free[:, 0] - r0) ** 2 + (free[:, 1] - c0) ** 2)]
    q = (lat1 - r * res, lon0 + c * res)
    return q if km(p, q) > PORT_KM else p

for _n in list(P):
    _q = to_coast(P[_n])
    if _q != P[_n]:
        print(f'{_n}: pin is {km(P[_n], _q):.1f} km inland, drawn on the nearest coast {_q[0]:.3f},{_q[1]:.3f}')
        P[_n] = _q

PATH = []  # the whole route, ports and sea waypoints, (lat, lon)
for _a, _b in zip(SEQ, SEQ[1:]):
    PATH += route_leg(P[_a], P[_b])[:-1]
PATH.append(P[SEQ[-1]])
_bad = check_on_water(PATH)
if _bad:
    raise SystemExit(f'ROUTE CROSSES LAND at {len(_bad)} sample points, first: {_bad[:5]}')
print(f'route check ok: {len(PATH)} points, no land beyond {PORT_KM} km of a port')

# ---------------------------------------------------------------------------------------------------- chart look
W, M, MB = 800, 38, 70  # sheet width, margin (degree labels), bottom margin (scale and legend)
C = dict(  # one chart sheet for both site modes; text pairs are checked for 4.5:1 in tests/voyage-post.test.mjs
    paper='#efe9d8', sea='#d3dfde', halo2='#dbe6e3', halo1='#e5eeea', land='#e6dcc2', coast='#7d7560',
    grat='#7f9597', ink='#202a2c', ink2='#3b4749', brass='#7a5410', paper_text='#fffdf6',
)
FONT_FILE = ROOT / 'node_modules' / '@fontsource-variable' / 'tiktok-sans' / 'files' / 'tiktok-sans-latin-wdth-normal.woff2'
FONT_AXES = {'wght': 560, 'wdth': 108}

def load_font():
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    f = TTFont(str(FONT_FILE), recalcTimestamp=False)
    return instancer.instantiateVariableFont(f, FONT_AXES, inplace=False)

FONT = load_font()
UPM = FONT['head'].unitsPerEm
CMAP, HMTX = FONT.getBestCmap(), FONT['hmtx']

def text_w(s, size, spacing=0.0):
    return sum(HMTX[CMAP[ord(ch)]][0] for ch in s) * size / UPM + spacing * len(s)

def embed_font(chars):
    """The instanced font cut to the characters of one map, as a base64 woff2."""
    from fontTools import subset
    opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['kern']; opt.name_IDs = [1, 2]; opt.notdef_outline = True
    sub = subset.Subsetter(opt); sub.populate(unicodes=sorted({ord(c) for c in chars} | {32}))
    from fontTools.ttLib import TTFont
    f = TTFont(io.BytesIO(_font_bytes()), recalcTimestamp=False)
    sub.subset(f)
    buf = io.BytesIO(); f.flavor = 'woff2'; f.save(buf)
    return base64.b64encode(buf.getvalue()).decode()

def _font_bytes():
    buf = io.BytesIO(); FONT.flavor = None; FONT.save(buf); return buf.getvalue()

def degs(v, axis):
    if abs(v) < 1e-9: return '0°'
    return f'{abs(v):g}°' + (('N' if v > 0 else 'S') if axis == 'lat' else ('E' if v > 0 else 'W'))

SHIP = '''<symbol id="ship" viewBox="0 0 32 32"><path d="M3 23h26l-4 6H8z" fill="var(--k)"/><path d="M16 3v20M9 6v17M23 8v15M2 22l7-2" stroke="var(--k)" stroke-width="1.1" fill="none"/>
<path d="M5.5 7h7v5h-7zM5.5 13.5h7v5.5h-7zM12.5 4.5h7v5.5h-7zM12.5 11.5h7v6.5h-7zM19.5 9h7v5h-7zM19.5 15.5h7v5h-7z" fill="#fffdf6" stroke="var(--k)" stroke-width=".9"/></symbol>'''

COMPASS = '''<g id="compass"><circle r="42" fill="#efe9d8" fill-opacity=".72" stroke="{k}" stroke-width=".8"/><circle r="35" fill="none" stroke="{k}" stroke-width=".5"/>
<path d="M0-40L5-5 0 0z M0 40L-5 5 0 0z M-40 0L-5-5 0 0z M40 0L5 5 0 0z" fill="{k}"/>
<path d="M0-40L-5-5 0 0z M0 40L5 5 0 0z M-40 0L-5 5 0 0z M40 0L5-5 0 0z" fill="#fffdf6" stroke="{k}" stroke-width=".7"/>
<path d="M0-24L-17-17-24 0-17 17 0 24 17 17 24 0 17-17z" fill="none" stroke="{k}" stroke-width=".5" transform="rotate(45)"/>
<text y="-48" text-anchor="middle" class="t">N</text></g>'''

def make(fname, title, desc, bbox, numbered, labels, grat, nm, compass, ship_at=None, seas=(), marker_r=13, chev=96, caption_lat=None):
    lon0, lon1, lat0, lat1 = bbox
    aw = W - 2 * M
    sx = aw / (lon1 - lon0)
    sy = sx * 180 / math.pi
    y0, y1 = merc(lat0), merc(lat1)
    ah = round((y1 - y0) * sy)
    H = ah + M + MB
    X = lambda lon: (lon - lon0) * sx
    Y = lambda lat: (y1 - merc(lat)) * sy
    f1 = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
    inbox = lambda n: lon0 <= P[n][1] <= lon1 and lat0 <= P[n][0] <= lat1
    pin = {n: (X(P[n][1]), Y(P[n][0])) for n in NUM if inbox(n)}

    # land
    d_all = []
    for rings, (bx0, bx1, by0, by1) in POLYS:
        if bx1 < lon0 - 1 or bx0 > lon1 + 1 or by1 < lat0 - 1 or by0 > lat1 + 1:
            continue
        d = ''
        for r in rings:
            pts = clip_ring([(X(x), Y(max(-84, min(84, y)))) for x, y in r], -10, aw + 10, -10, ah + 10)
            if len(pts) > 2:
                d += 'M' + 'L'.join(f'{x:.0f} {y:.0f}' if abs(x - round(x)) < 0.25 and abs(y - round(y)) < 0.25 else f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z'
        if d: d_all.append(d)

    # graticule
    gl, gx, gy = [], [], []
    gstep_lon, gstep_lat, minor = grat
    v = math.ceil(lon0 / gstep_lon) * gstep_lon
    while v <= lon1 + 1e-9:
        gl.append(f'M{f1(X(v))} 0V{ah}'); gx.append(v); v += gstep_lon
    v = math.ceil(lat0 / gstep_lat) * gstep_lat
    while v <= lat1 + 1e-9:
        gl.append(f'M0 {f1(Y(v))}H{aw}'); gy.append(v); v += gstep_lat

    # route and chevrons
    pl = [(X(p[1]), Y(p[0])) for p in PATH]
    chevs, acc, nxt = [], 0.0, chev * 0.6
    for (ax, ay), (bx, by) in zip(pl, pl[1:]):
        L = math.hypot(bx - ax, by - ay)
        while acc + L >= nxt:
            t = (nxt - acc) / L
            x, y = ax + (bx - ax) * t, ay + (by - ay) * t
            if 8 < x < aw - 8 and 8 < y < ah - 8 and all(math.hypot(x - px, y - py) > marker_r + 14 for px, py in pin.values()):
                chevs.append((x, y, math.degrees(math.atan2(by - ay, bx - ax))))
            nxt += chev
        acc += L

    # obstacles for label placement
    obst = [(px - marker_r - 2, py - marker_r - 2, 2 * marker_r + 4, 2 * marker_r + 4) for px, py in pin.values()]
    cx, cy = (X(compass[1]), Y(compass[0]))
    obst.append((cx - 52, cy - 62, 104, 112))
    def hits_route(r):
        x, y, w, h = r; n = 0
        for (ax, ay), (bx, by) in zip(pl, pl[1:]):
            L = math.hypot(bx - ax, by - ay)
            if max(ax, bx) < x or min(ax, bx) > x + w or max(ay, by) < y or min(ay, by) > y + h:
                continue
            for k in range(int(L / 4) + 1):
                t = k * 4 / L if L else 0
                px, py = ax + (bx - ax) * t, ay + (by - ay) * t
                if x <= px <= x + w and y <= py <= y + h: n += 1
        return n
    def overlap(a, b): return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]
    def penalty(r):
        out = r[0] < 4 or r[1] < 4 or r[0] + r[2] > aw - 4 or r[1] + r[3] > ah - 4
        return 1000 * (sum(overlap(r, o) for o in obst) + out) + 0.5 * hits_route(r)

    ship = None
    if ship_at:
        px, py = pin[ship_at]
        res_l = 0.05
        lm = land_mask(lon0, lon1, lat0, lat1, res_l)
        def on_land(x, y):
            lat, lon = unmerc(y1 - y / sy), lon0 + x / sx
            r, c = int(round((lat1 - lat) / res_l)), int(round((lon - lon0) / res_l))
            return 0 <= r < lm.shape[0] and 0 <= c < lm.shape[1] and bool(lm[r, c])
        cands = [(dx, dy) for dx in range(-110, 80, 10) for dy in range(-110, 80, 10)]
        def ship_pen(dx, dy):
            x, y = px + dx, py + dy
            corners = sum(on_land(x + a, y + b) for a, b in ((0, 0), (32, 0), (0, 32), (32, 32), (16, 16)))
            return penalty((x, y, 32, 32)) + 100 * corners + 0.08 * math.hypot(dx + 16, dy + 16)
        best = min((ship_pen(dx, dy), dx, dy) for dx, dy in cands)
        ship = (px + best[1], py + best[2]); obst.append((ship[0], ship[1], 32, 32))

    size = 17
    texts, label_els, leads = [], [], []
    crowd = {n: sum(math.hypot(pin[n][0] - q[0], pin[n][1] - q[1]) < 80 for q in pin.values()) for n in labels}
    for name in sorted(labels, key=lambda n: (-crowd[n], NUM[n])):
        px, py = pin[name]
        w = text_w(name, size)
        r = marker_r if numbered and name in numbered else 5
        cands = []
        for ring, extra in enumerate((0, 16, 34)):
            e = r + 5 + extra
            cands += [(px + e, py + 5.5, 'start', px + e, py - 11.5), (px - e, py + 5.5, 'end', px - e - w, py - 11.5),
                      (px, py - e - 2, 'middle', px - w / 2, py - e - 15), (px, py + e + 14, 'middle', px - w / 2, py + e + 1),
                      (px + e - 2, py - e + 4, 'start', px + e - 2, py - e - 8), (px - e + 2, py - e + 4, 'end', px - e + 2 - w, py - e - 8),
                      (px + e - 2, py + e + 8, 'start', px + e - 2, py + e - 4), (px - e + 2, py + e + 8, 'end', px - e + 2 - w, py + e - 4)]
        best = min(((penalty((rx, ry, w, 17)) + 0.12 * math.hypot(rx + w / 2 - px, ry + 8.5 - py) + i * 0.3, i) for i, (_, _, _, rx, ry) in enumerate(cands)))
        tx, ty, anchor, rx, ry = cands[best[1]]
        obst.append((rx, ry, w, 17))
        def rect_gap(qx0, qy0):
            return math.hypot(max(rx - qx0, 0, qx0 - (rx + w)), max(ry - qy0, 0, qy0 - (ry + 17)))
        gap = rect_gap(px, py)
        nearest_other = min((rect_gap(*q) for n2, q in pin.items() if n2 != name), default=1e9)
        if gap > r + 12 or nearest_other < gap + 10:  # a label away from its marker, or as close to another one, gets a leader line
            qx, qy = min(max(px, rx), rx + w), min(max(py, ry), ry + 17)
            L = math.hypot(qx - px, qy - py)
            leads.append(f'<path class="lead" d="M{f1(px + (qx - px) / L * r)} {f1(py + (qy - py) / L * r)}L{f1(qx)} {f1(qy)}"/>')
        label_els.append(f'<text class="pl" data-port="{name}" x="{f1(tx)}" y="{f1(ty)}" text-anchor="{anchor}">{name}</text>')
        texts.append(name)

    # markers
    marks = []
    for n, (px, py) in pin.items():
        if numbered and n in numbered:
            marks.append(f'<g class="port"><circle class="pin" cx="{f1(px)}" cy="{f1(py)}" r="{marker_r}"/><text class="num" x="{f1(px)}" y="{f1(py + 4.8)}" text-anchor="middle">{NUM[n]}</text></g>')
            texts.append(str(NUM[n]))
        else:
            marks.append(f'<circle class="dot" cx="{f1(px)}" cy="{f1(py)}" r="3.6"/>')

    # frame, ticks and degree labels
    fr = [f'<rect class="neat" x="0" y="0" width="{aw}" height="{ah}"/><rect class="neat2" x="-4" y="-4" width="{aw + 8}" height="{ah + 8}"/>']
    tk, lb = [], []
    v = math.ceil(lon0 / minor) * minor
    while v <= lon1 + 1e-9:
        major = abs(v / gstep_lon - round(v / gstep_lon)) < 1e-6
        tk.append(f'M{f1(X(v))} -4v-{4 if major else 2}M{f1(X(v))} {ah + 4}v{4 if major else 2}'); v += minor
    v = math.ceil(lat0 / minor) * minor
    while v <= lat1 + 1e-9:
        major = abs(v / gstep_lat - round(v / gstep_lat)) < 1e-6
        tk.append(f'M-4 {f1(Y(v))}h-{4 if major else 2}M{aw + 4} {f1(Y(v))}h{4 if major else 2}'); v += minor
    for v in gx:
        s = degs(v, 'lon'); texts.append(s)
        lb.append(f'<text class="dl" x="{f1(X(v))}" y="-13" text-anchor="middle">{s}</text><text class="dl" x="{f1(X(v))}" y="{ah + 21}" text-anchor="middle">{s}</text>')
    for v in gy:
        s = degs(v, 'lat'); texts.append(s)
        lb.append(f'<text class="dl" x="-11" y="{f1(Y(v))}" text-anchor="middle" transform="rotate(-90 -11 {f1(Y(v))})">{s}</text><text class="dl" x="{aw + 11}" y="{f1(Y(v))}" text-anchor="middle" transform="rotate(90 {aw + 11} {f1(Y(v))})">{s}</text>')

    # sea names, compass
    sea_els = []
    for (txt, lon, lat, rot) in seas:
        x, y = X(lon), Y(lat); texts.append(txt)
        sea_els.append(f'<text class="sea-name" x="{f1(x)}" y="{f1(y)}" text-anchor="middle" transform="rotate({rot} {f1(x)} {f1(y)})">{txt}</text>')
    texts.append('N')

    # scale bar and legend (bottom margin)
    mid = caption_lat if caption_lat is not None else (lat0 + lat1) / 2
    px_nm = sx / (60 * math.cos(math.radians(mid)))
    bar = nm * px_nm
    segs = 4 if nm % 4 == 0 else 2
    sc = [f'<g id="scale" transform="translate({M} {M + ah + 36})">']
    for i in range(segs):
        sc.append(f'<rect x="{f1(i * bar / segs)}" y="0" width="{f1(bar / segs)}" height="7" class="{"s1" if i % 2 == 0 else "s2"}"/>')
    ticks = [(0, '0'), (bar / 2, f'{nm // 2}'), (bar, f'{nm} nm')] if segs == 2 else [(0, '0'), (bar / 2, f'{nm // 2}'), (bar, f'{nm} nm')]
    for tx, tl in ticks:
        sc.append(f'<text class="sm" x="{f1(tx)}" y="21" text-anchor="{"end" if tl.endswith("nm") else "middle"}">{tl}</text>')
        texts.append(tl)
    cap = f'Nautical miles, at {degs(round(mid), "lat")}'; texts.append(cap)
    sc.append(f'<text class="sm" x="0" y="-5">{cap}</text></g>')
    lg_x = M + aw - 250
    lg = [f'<g id="legend" transform="translate({lg_x} {M + ah + 34})">',
          f'<path class="route" d="M0 5H30"/><path class="chev" d="M17 1l5 4-5 4"/><text class="sm" x="40" y="9">Track between ports (schematic)</text>']
    texts.append('Track between ports (schematic)')
    if numbered:
        lg.append(f'<circle class="pin" cx="9" cy="28" r="7"/><text class="num sm-num" x="9" y="31" text-anchor="middle">1</text><text class="sm" x="40" y="32">Port, numbered as in the list</text>')
        texts += ['1', 'Port, numbered as in the list']
    else:
        lg.append(f'<circle class="dot" cx="9" cy="28" r="3.6"/><text class="sm" x="40" y="32">Port</text>')
        texts.append('Port')
    lg.append('</g>')

    css = f'''@font-face{{font-family:"Chart";src:url(data:font/woff2;base64,{embed_font(''.join(texts))}) format("woff2")}}
text{{font-family:Chart,"TikTok Sans Variable",ui-sans-serif,system-ui,sans-serif;font-weight:560;fill:{C['ink']}}}
.paper{{fill:{C['paper']}}} .sea{{fill:{C['sea']}}} .halo2{{fill:none;stroke:{C['halo2']};stroke-width:18;stroke-linejoin:round}} .halo1{{fill:none;stroke:{C['halo1']};stroke-width:8;stroke-linejoin:round}}
.land{{fill:{C['land']};stroke:{C['coast']};stroke-width:.8;stroke-linejoin:round}} .grat{{fill:none;stroke:{C['grat']};stroke-width:.6;opacity:.6}}
.route{{fill:none;stroke:{C['brass']};stroke-width:2.2;stroke-dasharray:8 5;stroke-linejoin:round}} .chev{{fill:none;stroke:{C['brass']};stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}}
.pin{{fill:{C['brass']};stroke:{C['paper']};stroke-width:2.4}} .dot{{fill:{C['brass']};stroke:{C['paper']};stroke-width:1.6}}
.num{{fill:{C['paper_text']};font-size:{marker_r + 1}px}} .sm-num{{font-size:10px}} .pl{{font-size:{size}px;paint-order:stroke;stroke:{C['paper']};stroke-width:4;stroke-linejoin:round}}
.lead{{fill:none;stroke:{C['ink2']};stroke-width:.8}} .dl{{font-size:12px;fill:{C['ink2']}}} .sm{{font-size:12.5px;fill:{C['ink2']}}} .t{{font-size:15px}}
.sea-name{{font-size:13px;letter-spacing:3px;fill:{C['ink2']}}} .neat{{fill:none;stroke:{C['ink']};stroke-width:1.4}} .neat2{{fill:none;stroke:{C['ink']};stroke-width:.5}} .tick{{fill:none;stroke:{C['ink']};stroke-width:.8}}
.s1{{fill:{C['ink']};stroke:{C['ink']};stroke-width:.7}} .s2{{fill:{C['paper_text']};stroke:{C['ink']};stroke-width:.7}}'''
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d">
<title id="t">{title}</title><desc id="d">{desc}</desc>
<style>{css}</style>
<defs><clipPath id="clip"><rect width="{aw}" height="{ah}"/></clipPath>{SHIP.replace('var(--k)', C['ink'])}<path id="chevron" class="chev" d="M-5-4.5L2 0-5 4.5"/></defs>
<rect class="paper" width="{W}" height="{H}"/>
<g transform="translate({M} {M})">
<g clip-path="url(#clip)"><rect class="sea" width="{aw}" height="{ah}"/><use href="#land" class="halo2"/><use href="#land" class="halo1"/>
<path id="land" class="land" d="{''.join(d_all)}"/>
<path class="grat" d="{''.join(gl)}"/>
{chr(10).join(sea_els)}
<polyline class="route" data-port-px="{5 * sx / (111.32 * math.cos(math.radians(max(abs(lat0), abs(lat1))))):.2f}" points="{' '.join(f'{f1(x)},{f1(y)}' for x, y in pl)}"/>
{''.join(f'<use href="#chevron" transform="translate({f1(x)} {f1(y)}) rotate({a:.0f})"/>' for x, y, a in chevs)}
</g>
{chr(10).join(leads)}
{chr(10).join(marks)}
{chr(10).join(label_els)}
{f'<use href="#ship" x="{f1(ship[0])}" y="{f1(ship[1])}" width="32" height="32"/>' if ship else ''}
<g transform="translate({f1(cx)} {f1(cy)})">{COMPASS.format(k=C['ink'])}</g>
{''.join(fr)}<path class="tick" d="{''.join(tk)}"/>
{chr(10).join(lb)}
</g>
{chr(10).join(sc)}
{chr(10).join(lg)}
</svg>
'''
    (OUT / fname).write_text(svg)
    print(fname, len(svg) // 1024, 'KB', f'{W}x{H}')

LONG = ['Ostende', 'Gibraltar', 'Las Palmas', 'Mindelo', 'Fernando de Noronha', 'Barbados']
make('route-overview.svg', 'Route of the Blue School voyage, overview',
     'Nautical chart of the North Atlantic. A dashed track runs from Ostende in Belgium down the coasts of Spain and Portugal to Gibraltar, then to the Canary Islands and Cape Verde, across the Atlantic to Fernando de Noronha off Brazil and on to Barbados and the Caribbean. A small ship marks the start.',
     (-68, 8, -8, 54), None, LONG, (10, 10, 5), 1000, (38, -50), ship_at='Ostende', marker_r=4,
     seas=[('NORTH ATLANTIC OCEAN', -40, 27, 0)], chev=120)
make('route-europe.svg', 'Route from Ostende to Mindelo',
     'Nautical chart with numbered stops 1 to 10: Ostende, A Coruña, Cascais, Portimão, Alicante, Águilas, Gibraltar, Málaga, Las Palmas and Mindelo, joined by a dashed track along the Spanish and Portuguese coast, through the Strait of Gibraltar and into the Mediterranean as far as Alicante, then out to the Canary Islands and Cape Verde. A small ship marks the start.',
     (-27, 5, 14, 53), set(SEQ[:10]), SEQ[:10], (5, 5, 1), 400, (30.5, -21.5), ship_at='Ostende', marker_r=11,
     seas=[('ATLANTIC OCEAN', -20, 41, 0), ('BAY OF BISCAY', -6.2, 46.7, 0)], chev=90, caption_lat=33)
make('route-atlantic.svg', 'Route across the Atlantic',
     'Nautical chart with numbered stops 10 Mindelo in Cape Verde, 11 Fernando de Noronha off the Brazilian coast and 12 Barbados, joined by a dashed track. The Caribbean stops at the left edge are shown as small dots; they are numbered on the next map.',
     (-67, -21, -7, 21), {'Mindelo', 'Fernando de Noronha', 'Barbados'}, ['Mindelo', 'Fernando de Noronha', 'Barbados'], (5, 5, 1), 1000, (12, -45), marker_r=13,
     seas=[('ATLANTIC OCEAN', -43, 19, 0)], chev=120)
CAR = [n for n in NUM if NUM[n] >= 12]
make('route-caribbean.svg', 'Route among the Caribbean islands',
     'Nautical chart with numbered stops 12 to 24 among the Lesser Antilles: Barbados, St Lucia, Sint Maarten, Saint Barthélemy, Sint Eustatius, Saint Kitts, Terre-de-Haut, Le Marin, Kingstown, Mayreau, Fort-de-France, Marie-Galante and Dominica, joined by a dashed track from Barbados north to Sint Maarten, back south to Mayreau and Kingstown, and finally to Dominica and Terre-de-Haut.',
     (-64.4, -58.8, 12.0, 18.9), set(CAR), CAR, (1, 1, 0.5), 100, (13.2, -63.0), marker_r=13,
     seas=[('CARIBBEAN SEA', -63.3, 16.0, -80), ('ATLANTIC OCEAN', -59.6, 16.4, 80)], chev=70, caption_lat=15.5)
