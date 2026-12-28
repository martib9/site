"""Build the four Panelka districts from the BBBike Moscow OpenStreetMap extract.

Requires osmium 4.4 and shapely 2.0.7. Adapted databases © OpenStreetMap contributors,
ODbL 1.0. See public/panelka-game/map-data.html for attribution and projection notes.
"""

import argparse
from pathlib import Path
import osmium as o
import json, math, re
import shapely as sh
from shapely.ops import linemerge, unary_union, nearest_points
from shapely.geometry import LineString, Polygon, Point, box
from collections import Counter

# Street bearing clockwise from east. Rotating the local axes keeps the
# featured street across the screen while the user changes building size.
centres = [
    (37.4154, 55.74180, 40, 0.64),
    (37.61168, 55.75354, 112, 0.49),
    (37.53998, 55.74390, -23, 0.53),
    (37.36876, 55.81504, -81, 0.62),
]
points = [(55.741, 37.416), (55.7525, 37.616), (55.747, 37.542), (55.815, 37.368)]
out = [[] for i in points]


class Extract(o.SimpleHandler):
    def way(self, w):
        if not any(
            k in w.tags
            for k in [
                "highway",
                "building",
                "natural",
                "waterway",
                "barrier",
                "historic",
                "water",
                "railway",
            ]
        ):
            return
        if len(w.nodes) < 2:
            return
        q = w.nodes[0]
        if not q.location.valid():
            return
        for i, (lat, lon) in enumerate(points):
            if abs(q.lat - lat) < 0.024 and abs(q.lon - lon) < 0.042:
                out[i].append(
                    [
                        w.id,
                        {
                            k: v
                            for k, v in w.tags
                            if k
                            in [
                                "name",
                                "height",
                                "building:levels",
                                "building",
                                "highway",
                                "tunnel",
                                "bridge",
                                "natural",
                                "waterway",
                                "historic",
                                "barrier",
                                "water",
                                "railway",
                                "lanes",
                            ]
                        },
                        [(n.lon, n.lat) for n in w.nodes if n.location.valid()],
                    ]
                )


def paths(g):
    if g.is_empty:
        return
    if g.geom_type == "LineString":
        if g.length > 0.6:
            yield g
    elif hasattr(g, "geoms"):
        for a in g.geoms:
            yield from paths(a)


def pack(points):
    return [round(q) for p in points for q in p]


def city(i, raw):
    lon, lat, ang, scale = centres[i]

    def xy(p):
        x = (p[0] - lon) * 111320 * math.cos(math.radians(lat))
        z = (lat - p[1]) * 111320
        a = math.radians(ang)
        u = scale * (math.cos(a) * x + math.sin(a) * z)
        v = scale * (-math.sin(a) * x + math.cos(a) * z)
        return u, v + 15

    boundary = box(-610, -610, 610, 610)
    lines = {}
    water = []
    lots = []
    names = []
    widths = {
        "motorway": 8,
        "trunk": 8,
        "primary": 7,
        "secondary": 6,
        "tertiary": 5,
        "residential": 4,
        "unclassified": 4,
        "living_street": 3,
        "service": 3,
        "pedestrian": 2,
    }
    for ident, t, points in raw:
        if len(points) < 2:
            continue
        kind = t.get("highway", "")
        w = widths.get(kind, 4 if kind.endswith("_link") else 0)
        if t.get("waterway") == "river" and t.get("name") == "Москва":
            water.extend(
                paths(LineString(list(map(xy, points))).intersection(boundary))
            )
        if w and not t.get("tunnel") and (kind != "pedestrian" or t.get("name")):
            name = t.get("name", "")
            path = LineString(list(map(xy, points))).intersection(boundary)
            if path.is_empty:
                continue
            if name not in names:
                names.append(name)
            lines.setdefault((w, names.index(name)), []).extend(paths(path))
        if (
            t.get("building")
            and len(points) > 3
            and points[0] == points[-1]
            and t["building"]
            not in [
                "garage",
                "garages",
                "roof",
                "shed",
                "greenhouse",
                "kiosk",
                "construction",
            ]
        ):
            p = Polygon(list(map(xy, points))).buffer(0)
            if p.area < 36 or not boundary.contains(p) or p.geom_type != "Polygon":
                continue
            levels = re.match(r"\d+", t.get("building:levels", ""))
            h = int(levels[0]) if levels else [7, 5, 11, 13][i] + ident % 3
            lots.append((p.simplify(1.25), max(1, min(h, 44))))
    roads = []
    for (w, n), ls in lines.items():
        if not ls:
            continue
        for l in paths(linemerge(ls)):
            pts = pack(l.simplify(0.95).coords)
            if len(pts) >= 4:
                roads.append([w, n, *pts])
    # Preserve the source network for inspection. Reserve a local site for
    # editable geometry and bend the approach roads to meet its perimeter.
    top = [-52, -144, -147, -155][i]
    area = box(-146, top, 146, 69).union(box(-275, 6, 275, 24))
    if i == 2:
        area = area.union(box(-351, -62, 351, -26))
    ground = []
    for w, n, *pt in roads:
        l = LineString(list(zip(pt[::2], pt[1::2])))
        for seg in paths(l.difference(area)):
            if seg.length > 2:
                ground.append((w, seg))
    # Connect source segments where the courtyard intercepts a street.
    # A perimeter street connects the junctions around the editable block.
    ground.append((5, box(-146, top, 146, 69).boundary))
    for sign in (-1, 1):
        ground.append((7, LineString([(sign * 146, 15), (sign * 270, 15)])))
        if i == 2:
            ground.append((5, LineString([(sign * 146, -53), (sign * 146, 15)])))
        if i == 2:
            ground.append((9, LineString([(sign * 144, -53), (sign * 350, -53)])))
    # Every intersection on the two straight extensions meets its correct lane.
    for w, line in ground.copy():
        for x, z in (line.coords[0], line.coords[-1]):
            if 146 < abs(x) <= 275 and abs(z - 15) > 0.55 and 6 <= z <= 24:
                ground.append((w, LineString([(x, z), (x, 15)])))
            elif (
                i == 2
                and 146 < abs(x) <= 351
                and -62 <= z <= -26
                and abs(z + 53) > 0.55
            ):
                ground.append((w, LineString([(x, z), (x, -53 if z < -35 else 15)])))
    for sign in (-1, 1):
        for x, z in [(270, 15)] + ([(350, -53)] if i == 2 else []):
            clip = (
                box(x + 22, -610, 610, 610)
                if sign > 0
                else box(-610, -610, -x - 22, 610)
            )
            options = [
                piece
                for w, seg in ground
                if w >= 4
                for piece in paths(seg.intersection(clip))
            ]
            origin = Point(sign * x, z)
            seg = min(
                options,
                key=lambda l: l.distance(origin)
                + max(0, 30 - (nearest_points(origin, l)[1].x * sign - x)),
            )
            end = nearest_points(origin, seg)[1]
            bend = (sign * (x + max(8, (sign * end.x - x) * 0.44)), z)
            ground.append((8, LineString([(x * sign, z), bend, end.coords[0]])))
    # A service drive ending at an entrance gets a turning head. Remove
    # tiny disconnected stubs where the original road bends into the site.
    combined = unary_union([seg for w, seg in ground])
    heads = set()
    endCounts = Counter(p for l in paths(combined) for p in [l.coords[0], l.coords[-1]])
    tree = sh.STRtree([g for w, g in ground])
    for pt, n in endCounts.items():
        if (
            n == 1
            and max(map(abs, pt)) < 591
            and area.distance(Point(pt)) > 2
            and len(tree.query(Point(pt), predicate="dwithin", distance=3.1)) == 1
        ):
            heads.add(tuple(pack([pt])))
    # Project true footprints as contour walls instead of the former grid.
    reserved = area.buffer(3)
    corridors = unary_union(
        [seg.buffer(w * 0.5 + 0.35, quad_segs=1) for w, seg in ground]
    )
    # Footprints in pre-edited space are retained for the source overlay.
    shapes = []
    models = []
    # Select robust rectangles along mapped building axes for the most visible
    # housing plots. Irregular outlines retain their actual rings elsewhere.
    for p, h in lots:
        used = p.disjoint(reserved) and p.intersection(corridors).area < p.area * 0.08
        coords = pack(list(p.exterior.coords)[:-1])
        if len(coords) < 6:
            continue
        if used and p.distance(Point(0, 0)) < 215 and p.area > 88:
            corners = p.minimum_rotated_rectangle.exterior.coords
            v = [
                (corners[j + 1][0] - corners[j][0], corners[j + 1][1] - corners[j][1])
                for j in [0, 1]
            ]
            v.sort(key=lambda t: math.hypot(*t), reverse=True)
            length, depth = map(lambda d: math.hypot(*d), v)
            if (
                p.area / (length * depth) > 0.6
                and length > 13
                and depth >= 5
                and length < 95
            ):
                x, y = p.minimum_rotated_rectangle.centroid.coords[0]
                models.append(
                    [
                        len(shapes),
                        round(x),
                        round(y),
                        round(length),
                        round(depth),
                        round(math.atan2(v[0][1], v[0][0]), 3),
                    ]
                )
        shapes.append([h if used else -h, *coords])
    rivers = [pack(l.simplify(1.6).coords) for l in water]
    print(
        i,
        len(roads),
        len(shapes),
        sum(l[0] > 0 for l in shapes),
        len(ground),
        len(heads),
        [
            s
            for s in names
            if re.search("Моховая|Ярцев|Ельнин|Пресненская набе|Шевченко|Павшинский", s)
        ],
        flush=True,
    )
    return dict(
        models=models,
        origin=centres[i],
        names=names,
        streets=roads,
        ground=[[w, *pack(l.coords)] for w, l in ground],
        buildings=shapes,
        turns=sorted(heads),
        rivers=rivers,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument(
        "output", type=Path, help="Directory to receive map0.js through map3.js"
    )
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    print(
        o.io.Reader(str(args.pbf)).header().get("osmosis_replication_timestamp"),
        flush=True,
    )
    Extract().apply_file(str(args.pbf), locations=True)
    expected = [
        ["Ельнинская улица", "Ярцевская улица"],
        ["Моховая улица"],
        ["Пресненская набережная", "набережная Тараса Шевченко"],
        ["Павшинский бульвар"],
    ]
    for i, raw in enumerate(out):
        data = city(i, raw)
        for name in expected[i]:
            if name not in data["names"]:
                raise ValueError(f"Missing featured street {name}")
        # Both ends of the active street and both ramp toes must connect to
        # subsequent road segments and must never terminate in a turning area.
        for x, z in [(270, 15)] + ([(350, -53)] if i == 2 else []):
            for sign in (-1, 1):
                if not any(
                    row[1:3] == [x * sign, z] and abs(row[-2]) > x
                    for row in data["ground"]
                ):
                    raise ValueError(f"Missing continuation at {(x*sign,z)}")
        info = "// © OpenStreetMap contributors · ODbL 1.0 · see map-data.html\nexport default "
        (args.output / f"map{i}.js").write_text(
            info + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
            encoding="utf-8",
        )
