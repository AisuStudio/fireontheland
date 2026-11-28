#!/usr/bin/env python3
"""
Baut die Daten für den Prototyp /language-map/ (Wortkarte Fort Simpson).

1. Kartendaten: Gewässer und Straßen rund um Fort Simpson aus OpenStreetMap
   (ODbL), projiziert auf Meter, vereinfacht, als language-map/map-data.js.
2. Schrift: Teilmenge von AS Dehcho (lateinisch + Dene-Zeichen, mit ccmp)
   als language-map/as-dehcho-<schnitt>.woff.

    python3 scripts/build-language-map.py --osm osm.json --font-dir <ordner mit bold.otf, condensed.otf>

Ohne --osm wird die Overpass-API abgefragt. Keine Dene-Wörter in den Daten:
Ortsnamen auf der Karte kommen aus dem Prototyp selbst und sind Platzhalter.
"""
import argparse
import json
import math
import os
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "language-map")

# Ausschnitt: Insel Fort Simpson, Zusammenfluss Liard / Mackenzie
BBOX = (61.815, -121.470, 61.905, -121.225)  # S, W, N, E
LAT0, LON0 = 61.862, -121.355                # Nullpunkt der Projektion
R = 6371000.0
KX = math.radians(1) * R * math.cos(math.radians(LAT0))
KY = math.radians(1) * R

QUERY = """[out:json][timeout:60];
(way["natural"="water"]({s},{w},{n},{e});
 relation["natural"="water"]({s},{w},{n},{e});
 way["highway"~"primary|secondary|tertiary|residential|unclassified"]({s},{w},{n},{e});
 way["aeroway"="runway"]({s},{w},{n},{e}););
out geom;"""


def fetch_osm():
    s, w, n, e = BBOX
    q = QUERY.format(s=s, w=w, n=n, e=e)
    data = urllib.parse.urlencode({"data": q}).encode()
    req = urllib.request.Request("https://overpass-api.de/api/interpreter", data=data,
                                 headers={"User-Agent": "map-prototype/0.1"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def proj(p):
    return ((p["lon"] - LON0) * KX, -(p["lat"] - LAT0) * KY)  # y nach unten


def dp(pts, tol):
    """Douglas-Peucker."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    L = math.hypot(dx, dy) or 1e-9
    imax, dmax = 0, 0.0
    for i in range(1, len(pts) - 1):
        x, y = pts[i]
        d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / L
        if d > dmax:
            imax, dmax = i, d
    if dmax <= tol:
        return [pts[0], pts[-1]]
    return dp(pts[: imax + 1], tol)[:-1] + dp(pts[imax:], tol)


def join_rings(ways):
    """Wege einer Multipolygon-Rolle zu geschlossenen Ringen verbinden."""
    segs = [list(w) for w in ways if len(w) > 1]
    rings = []
    while segs:
        ring = segs.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]:
                    ring += s[1:]
                elif s[-1] == ring[-1]:
                    ring += s[::-1][1:]
                elif s[-1] == ring[0]:
                    ring = s[:-1] + ring
                elif s[0] == ring[0]:
                    ring = s[::-1][:-1] + ring
                else:
                    continue
                segs.pop(i)
                changed = True
                break
        rings.append(ring)
    return rings


def area(r):
    return abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))) / 2


def dp_ring(pts, tol):
    """Geschlossener Ring: am weitesten entfernten Punkt teilen, sonst fällt er auf zwei Punkte zusammen."""
    if len(pts) < 4 or pts[0] != pts[-1]:
        return dp(pts, tol)
    x0, y0 = pts[0]
    k = max(range(len(pts)), key=lambda i: (pts[i][0] - x0) ** 2 + (pts[i][1] - y0) ** 2)
    return dp(pts[: k + 1], tol)[:-1] + dp(pts[k:], tol)


def clamp(pt, m=1500):
    """Auf den Ausschnitt (plus Rand) drücken; Flüsse reichen sonst 80 km weit."""
    s, w, n, e = BBOX
    x0, y0 = proj({"lat": n, "lon": w})
    x1, y1 = proj({"lat": s, "lon": e})
    return (min(max(pt[0], x0 - m), x1 + m), min(max(pt[1], y0 - m), y1 + m))


def pack(r, tol):
    pts = [clamp(proj(p)) for p in r]
    pts = [p for i, p in enumerate(pts) if i == 0 or p != pts[i - 1]]
    pts = dp_ring(pts, tol)
    return [v for x, y in pts for v in (round(x), round(y))]


def build_map(osm):
    water, roads = [], []
    for e in osm["elements"]:
        t = e.get("tags", {})
        if e["type"] == "relation" and t.get("natural") == "water":
            outer = join_rings([[(p["lat"], p["lon"]) for p in m["geometry"]]
                                for m in e["members"] if m.get("role") == "outer" and "geometry" in m])
            inner = join_rings([[(p["lat"], p["lon"]) for p in m["geometry"]]
                                for m in e["members"] if m.get("role") == "inner" and "geometry" in m])
            conv = lambda rs: [[{"lat": a, "lon": b} for a, b in r] for r in rs]
            rings = [pack(r, 6) for r in conv(outer)] + [pack(r, 6) for r in conv(inner)]
            water.append({"river": t.get("water") == "river", "outer": len(outer), "rings": rings})
        elif e["type"] == "way" and t.get("natural") == "water":
            g = e["geometry"]
            pr = [proj(p) for p in g]
            if len(pr) > 3 and area(pr) > 4000:  # kleine Tümpel weglassen
                water.append({"river": False, "outer": 1, "rings": [pack(g, 5)]})
        elif e["type"] == "way" and ("highway" in t or t.get("aeroway") == "runway"):
            kind = "runway" if t.get("aeroway") == "runway" else t["highway"]
            roads.append({"k": kind, "p": pack(e["geometry"], 3)})
    s, w, n, e = BBOX
    x0, y0 = proj({"lat": n, "lon": w})
    x1, y1 = proj({"lat": s, "lon": e})
    return {"bounds": [round(x0), round(y0), round(x1), round(y1)], "water": water, "roads": roads,
            "attribution": "Map data © OpenStreetMap contributors, ODbL"}


def build_fonts(font_dir):
    from fontTools import subset
    from fontTools.ttLib import TTFont
    chars = set(range(0x20, 0x7F))
    chars |= {0xA0, 0xB7, 0x2019, 0x2018, 0x201C, 0x201D, 0x2013, 0x2014, 0x2026, 0xB4, 0x2BC,
              0x131, 0x142, 0x141, 0x294, 0x242, 0x241, 0x300, 0x301, 0x328,
              0x105, 0x104, 0x119, 0x118, 0x12F, 0x12E, 0x1EB, 0x1EA, 0x173, 0x172,
              0xE1, 0xE9, 0xED, 0xF3, 0xFA, 0xC1, 0xC9, 0xCD, 0xD3, 0xDA,
              0xE0, 0xE8, 0xEC, 0xF2, 0xF9, 0x2713, 0x2190, 0x2192, 0x232B}
    for name in ("bold", "condensed"):
        src = os.path.join(font_dir, f"{name}.otf")
        f = TTFont(src)
        opts = subset.Options()
        opts.layout_features = ["*"]
        opts.flavor = "woff"
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        s = subset.Subsetter(opts)
        s.populate(unicodes=[c for c in chars if c in f.getBestCmap()])
        s.subset(f)
        out = os.path.join(OUT, f"as-dehcho-{name}.woff")
        f.flavor = "woff"
        f.save(out)
        print(out, os.path.getsize(out) // 1024, "KB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--osm", help="zwischengespeichertes Overpass-JSON")
    ap.add_argument("--font-dir", help="Ordner mit bold.otf und condensed.otf (AS Dehcho Test 01)")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    osm = json.load(open(a.osm)) if a.osm else fetch_osm()
    data = build_map(osm)
    js = "// Erzeugt von scripts/build-language-map.py. Kartendaten © OpenStreetMap-Mitwirkende, ODbL.\n"
    js += "window.MAP_DATA=" + json.dumps(data, separators=(",", ":")) + ";\n"
    with open(os.path.join(OUT, "map-data.js"), "w") as fh:
        fh.write(js)
    print("map-data.js", len(js) // 1024, "KB,", len(data["water"]), "Gewässer,", len(data["roads"]), "Straßen")
    if a.font_dir:
        build_fonts(a.font_dir)


if __name__ == "__main__":
    main()
