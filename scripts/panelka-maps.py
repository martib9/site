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
from collections import defaultdict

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
            # Some long river reaches start outside the search rectangle.
            # Sample every river node, keeping the fast path for shorter ways.
            if (abs(q.lat - lat) < 0.024 and abs(q.lon - lon) < 0.042) or (
                w.tags.get("waterway") == "river"
                and any(
                    n.location.valid()
                    and abs(n.lat - lat) < 0.024
                    and abs(n.lon - lon) < 0.042
                    for n in w.nodes
                )
            ):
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
    return dict(
        origin=centres[i], names=names, streets=roads, **adapt(i, roads, lots, water)
    )


def line_points(line):
    return [tuple(map(round, point)) for point in line.coords]


def network(i, roads, river, limits):
    # All checks run on the SAME metre grid as the downloaded geometry.
    # A separate elevated edge in City connects only at the two ramp toes.
    top = [-56, -152, -155, -160][i]
    side = 218
    perimeter = box(-side, top, side, 75)
    if i == 1:
        # Keep the new street and both footways clear of the diagonal
        # Kremlin curtain wall and its projecting corner towers.
        perimeter = Polygon(
            [
                (-218, 75),
                (-218, -144),
                (-173, -144),
                (-145, -228),
                (-96, -387),
                (1, -338),
                (90, -258),
                (218, -122),
                (218, 75),
            ]
        )
    cleared = perimeter.union(box(-270, 4, 270, 28))
    if i == 2:
        cleared = cleared.union(box(-350, -63, 350, -43))
    # Avoid two parallel strips of curb occupying the same lane at the
    # edge of the editable area. Intercept incoming roads at a setback,
    # then join the perimeter with an orthogonal approach.
    approach = perimeter.buffer(10, join_style="mitre").union(cleared)
    if i == 2:
        approach = approach.union(box(-357, -63, 357, -43))
    reaches = []
    wet = river.buffer(6, quad_segs=5)

    def add(width, obj):
        for segment in paths(obj):
            if segment.length >= 2:
                reaches.append((width, segment))

    # A road crossing open water must approach from dry land and emerge on
    # the opposite bank. Never keep a fragment that merely ends in a river.
    for w, _, *xy in roads:
        width = [0, 0, 2.6, 3.8, 5.6, 6, 6.5, 7, 8][w]
        route = LineString(list(zip(xy[::2], xy[1::2])))
        if route.intersects(wet):
            dry_ends = all(
                not wet.intersects(Point(pt))
                for pt in (route.coords[0], route.coords[-1])
            )
            if not (
                dry_ends
                and w >= 4
                and route.intersection(wet).length < 82
                and route.intersects(river.buffer(-5))
            ):
                route = route.difference(wet)
        for seg in paths(route.difference(approach)):
            if seg.length < 4:
                continue
            add(width, seg)
            for x, z in (seg.coords[0], seg.coords[-1]):
                if side + 10 <= abs(x) <= 270 and 4 <= z <= 28:
                    add(width, LineString([(x, z), (x, 15)]))
                elif Point(x, z).distance(perimeter) <= 14.2:
                    tie = LineString(
                        [(x, z), nearest_points(Point(x, z), perimeter)[1]]
                    )
                    if tie.disjoint(wet):
                        add(width, tie)

    add(6.6, perimeter.boundary)
    add(7.6, LineString([(-270, 15), (270, 15)]))
    if i == 2:
        # Keep the foot of each elevated ramp in the same component even
        # where surrounding OSM roads are grade-separated or tunnelled.
        for side_sign in [-1, 1]:
            add(
                7.6,
                LineString(
                    [
                        (350 * side_sign, -53),
                        (367 * side_sign, -53),
                        (367 * side_sign, 15),
                        (270 * side_sign, 15),
                    ]
                ),
            )
    # Connect both ends to the nearest mapped road beyond the exit. A turn
    # cannot overlap the envelope of either the street or the raised ramps.
    for sign in (-1, 1):
        for x, z in ([(367, 15)] if i == 2 else [(270, 15)]):
            root = Point(sign * x, z)
            clip = (
                box(x + 27, -610, 610, 610)
                if sign > 0
                else box(-610, -610, -x - 27, 610)
            )
            options = []
            for w, l in reaches:
                if w < 5 or root.distance(l) > 260:
                    continue
                for candidate in paths(l.intersection(clip)):
                    end = nearest_points(root, candidate)[1]
                    bend = (sign * (x + max(8, (sign * end.x - x) * 0.44)), z)
                    path = LineString([root.coords[0], bend, end.coords[0]])
                    cost = path.length + path.intersection(wet).length * 6
                    options.append((cost, path))
            add(7.6, min(options, key=lambda pair: pair[0])[1])
    # Reconnect substantial neighbourhoods isolated by railways or the
    # edge of this extract. These are local adaptations, never source edits.
    if i == 2:
        for a, b in [
            ((-172, 144), (-172, 158)),
            ((129, 79), (133, 92)),
            ((404, 41), (397, 47)),
            ((246, -527), (245, -541)),
        ]:
            add(5.6, LineString([a, b]))
    if i == 3:
        for a, b in [
            ((-264, 150), (-328, 250)),
            ((224, 265), (155, 393)),
            ((117, -485), (161, -514)),
        ]:
            add(6.6, LineString([a, b]))
    # Whenever a source centreline ends just shy of a junction, snap it
    # across the gap. This also fixes rounding between adjacent OSM ways.
    geoms = [l for _, l in reaches]
    index = sh.STRtree(geoms)
    for j, (width, l) in enumerate(reaches.copy()):
        for pt in (l.coords[0], l.coords[-1]):
            p = Point(pt)
            ids = index.query(p, predicate="dwithin", distance=5)
            near = min(
                (k for k in ids if k != j),
                key=lambda k: (p.distance(geoms[k]), k),
                default=None,
            )
            if near is None or p.distance(geoms[near]) < 0.7:
                continue
            tie = LineString([p, nearest_points(p, geoms[near])[1]])
            if tie.disjoint(wet) and tie.disjoint(perimeter.buffer(-1)):
                reaches.append((width, tie))

    # Split at every crossing before pruning. Width belongs to the nearest
    # original centreline, never to the position of an arbitrary graph ID.
    graph = defaultdict(set)
    widths = {}
    merged = sh.union_all([l for _, l in reaches], grid_size=1)
    for line in paths(merged):
        coords = line_points(line)
        for a, b in zip(coords, coords[1:]):
            if a == b:
                continue
            graph[a].add(b)
            graph[b].add(a)
            widths[tuple(sorted((a, b)))] = 0
    keys = list(widths)
    centres = sh.points([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] for a, b in keys])
    for key, k in zip(keys, index.nearest(centres)):
        widths[key] = reaches[k][0]

    def linked(nodes):
        found = set(nodes)
        stack = list(nodes)
        while stack:
            for n in graph[stack.pop()]:
                if n not in found:
                    found.add(n)
                    stack.append(n)
        return found

    # Keep one walkable component rooted at the gameplay street. Isolated
    # access tracks and private alleys remain available in the source atlas.
    reached = linked([(-270, 15)])
    graph = {p: graph[p] for p in reached}

    def chain(start, second):
        pts = [start, second]
        while len(graph[pts[-1]]) == 2 and pts[-1] != pts[0]:
            nxt = next(p for p in graph[pts[-1]] if p != pts[-2])
            pts.append(nxt)
        return pts

    # Access streets may terminate at buildings. Cut off severed riverside
    # and courtyard approaches and all very short orphan ends.
    while True:
        remove = []
        for p in sorted(graph):
            if (
                len(graph[p]) != 1
                or max(map(abs, p)) >= 599
                or (i == 2 and abs(p[0]) == 350 and p[1] == -53)
            ):
                continue
            seq = chain(p, next(iter(graph[p])))
            if (
                LineString(seq).length < 18
                or Point(p).distance(river) < 9
                or cleared.distance(Point(p)) < 4
                or limits.distance(Point(p)) > 41
            ):
                remove.append(seq[:-1])
        if not remove:
            break
        for seq in remove:
            for p in seq:
                for n in graph.get(p, ()):
                    graph[n].discard(p)
                graph.pop(p, None)

    heads = sorted(
        p
        for p in graph
        if len(graph[p]) == 1
        and max(map(abs, p)) < 599
        and not (i == 2 and abs(p[0]) == 350 and p[1] == -53)
    )
    nodes = sorted(p for p in graph if len(graph[p]) >= 3)
    # Merge degree-two vertices of equal width for a compact download. Keep
    # actual junctions explicit so routing can use the shipped coordinates.
    seen = set()
    ground = []
    fixed = {(-270, 15), (270, 15), (-350, -53), (350, -53)}
    for a in sorted(graph, key=lambda pt: (len(graph[pt]) == 2, pt)):
        for b in sorted(graph[a]):
            if (a, b) in seen:
                continue
            path = [a, b]
            seen.update([(a, b), (b, a)])
            width = widths[tuple(sorted((a, b)))]
            while len(graph[path[-1]]) == 2 and path[-1] not in fixed:
                u = path[-1]
                v = next(t for t in graph[u] if t != path[-2])
                if (u, v) in seen or widths[tuple(sorted((u, v)))] != width:
                    break
                seen.update([(u, v), (v, u)])
                path.append(v)
            ground.append((width, LineString(path)))
    assert linked([(-270, 15)]) == set(graph)
    for p in list(fixed) if i == 2 else [(-270, 15), (270, 15)]:
        assert len(graph.get(p, ())) >= 1 and any(
            abs(q[0]) > abs(p[0]) for q in graph[p]
        ), (i, p)
    assert all(
        len(graph[p]) > 1 or p in heads or p in fixed or max(map(abs, p)) >= 599
        for p in graph
    )
    return ground, heads, nodes, cleared


def adapt(i, roads, lots, water):
    # Retain the source river separately. Rejoin BOTH ends of the replaced
    # reach, including the western bend that formerly cut through the towers.
    original = [pack(l.simplify(1.6).coords) for l in water]
    flows = []
    for coords in original:
        points = list(zip(coords[::2], coords[1::2]))
        if i == 2 and min(coords[::2]) >= -220 and max(coords[::2]) <= 202:
            continue
        flows.append(([28, 28, 21, 39][i], LineString(points)))
    if i == 2:
        flows.append(
            (
                15,
                LineString(
                    [
                        (-220, -110),
                        (-178, -79),
                        (-160, -50),
                        (-140, -35.5),
                        (140, -35.5),
                        (164, -61),
                        (202, -90),
                    ]
                ),
            )
        )
    river = unary_union([l.buffer(w * 0.5) for w, l in flows])
    limits = sh.union_all([p for p, h in lots])
    ground, heads, nodes, site = network(i, roads, river, limits)
    bridges = []
    # Only small spans get surface decks. The ring is a separate grade.
    for w, line in ground:
        for seg in paths(line.intersection(river.buffer(4))):
            bridges.append([w, *[round(x, 1) for p in seg.coords for x in p]])
    # Shorelines come from the union of all reaches. Remove the hand-built
    # City embankment and leave a continuous gap through each bridge approach.
    water_area = river.intersection(box(-610, -610, 610, 610))
    banks = (
        LineString()
        if river.is_empty
        else river.boundary.intersection(box(-607, -607, 607, 607))
    )
    if i == 2:
        water_area = water_area.difference(box(-140, -43, 140, -28))
        banks = banks.difference(box(-140, -44, 140, -27))
    for w, *xy in bridges:
        banks = banks.difference(
            LineString(list(zip(xy[::2], xy[1::2]))).buffer(w / 2 + 2)
        )

    def precise(l):
        return [round(v, 2) for pt in l.simplify(0.12).coords for v in pt]

    shores = [precise(l) for l in paths(banks)]
    basins = [
        precise(shape.exterior)[:-2]
        for shape in sh.get_parts(water_area)
        if shape.geom_type == "Polygon" and shape.area > 1
    ]
    corridors = [l.buffer(w / 2 + 1.85, quad_segs=3) for w, l in ground]
    corridors.extend(Point(p).buffer(5.5) for p in heads)
    # Room for the largest editable house, two flanking slabs and amenities.
    corridors.extend([site.buffer(1), river.buffer(2)])
    # The longest plan shifts the street centre by 4.5 m. Protect the
    # transitions at both ends where the active pavement rejoins the map.
    for sign in (-1, 1):
        corridors.append(box(267 * sign, 4, 291 * sign, 28))
    clearance = sh.union_all(corridors)
    sh.prepare(clearance)
    buildings = []
    models = []
    source = []
    # Rounded parcel coordinates and the rectangle of a detailed replacement
    # are checked *after* quantisation, not just against the source polygon.
    for p, h in lots:
        coords = pack(list(p.exterior.coords)[:-1])
        if len(coords) < 6:
            continue
        foot = Polygon(list(zip(coords[::2], coords[1::2])))
        if not foot.is_valid:
            foot = sh.set_precision(foot.buffer(0), 1)
        if foot.is_empty or foot.geom_type != "Polygon":
            continue
        visible = foot
        if not clearance.disjoint(foot):
            free = foot.difference(clearance)
            if not free.is_empty:
                if hasattr(free, "geoms"):
                    free = max(
                        (g for g in free.geoms if g.geom_type == "Polygon"),
                        key=lambda g: g.area,
                        default=Polygon(),
                    )
                free = free.buffer(-0.85).simplify(0.4)
            if free.geom_type == "Polygon" and free.area > max(31, foot.area * 0.54):
                visible = sh.set_precision(free, 1)
            else:
                visible = Polygon()
        used = visible.geom_type == "Polygon" and not visible.is_empty
        if used:
            visible = Polygon(visible.exterior)
            used = visible.is_valid and clearance.disjoint(visible)
        if not used:
            buildings.append([-h, *coords])
            continue
        if coords != pack(list(visible.exterior.coords)[:-1]):
            source.append([len(buildings), *coords])
            coords = pack(list(visible.exterior.coords)[:-1])
        if visible.distance(Point(0, 0)) < 292 and visible.area > 75:
            rect = visible.minimum_rotated_rectangle
            edges = list(rect.exterior.coords)
            vec = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(edges, edges[1:3])]
            vec.sort(key=lambda t: math.hypot(*t), reverse=True)
            length, depth = [math.hypot(*d) for d in vec]
            if (
                visible.area / (length * depth) > 0.72
                and 12 < length < 95
                and depth >= 5
            ):
                x, y = map(round, rect.centroid.coords[0])
                angle = round(math.atan2(vec[0][1], vec[0][0]), 3)
                for inset in [0, 2, 4, 6]:
                    w, d = round(length) - inset, round(depth) - inset
                    if d < 5 or w < 12:
                        break
                    cs, sn = math.cos(angle), math.sin(angle)
                    shape = Polygon(
                        [
                            (x + r * cs - s * sn, y + r * sn + s * cs)
                            for r, s in [
                                (w / 2, d / 2),
                                (-w / 2, d / 2),
                                (-w / 2, -d / 2),
                                (w / 2, -d / 2),
                            ]
                        ]
                    )
                    if clearance.disjoint(shape):
                        models.append([len(buildings), x, y, w, d, angle])
                        break
        buildings.append([h, *coords])
    print(
        i,
        "mapped:",
        sum(r[0] > 0 for r in buildings),
        "models:",
        len(models),
        "streets:",
        len(ground),
        "turns:",
        len(heads),
        "bridges:",
        len(bridges),
        flush=True,
    )
    return dict(
        site=pack(site.exterior.coords),
        models=models,
        ground=[[w, *pack(l.coords)] for w, l in ground],
        buildings=buildings,
        turns=heads,
        shores=shores,
        basins=basins,
        rivers=original,
        source=source,
        water=[[w, *[c for p in l.coords for c in p]] for w, l in flows],
        bridges=bridges,
        nodes=nodes,
    )


def validate(i, data):
    """Check the final export, with all coordinates snapped and packed."""

    def lines(rows):
        for w, *xy in rows:
            yield w, LineString(list(zip(xy[::2], xy[1::2])))

    graph = defaultdict(set)
    streets = list(lines(data["ground"]))
    for w, l in streets:
        for a, b in zip(l.coords, list(l.coords)[1:]):
            assert a != b
            graph[a].add(b)
            graph[b].add(a)
    if i == 2:
        # The elevated deck crosses surface streets without a junction.
        graph[-350, -53].add((350, -53))
        graph[350, -53].add((-350, -53))
    seen = set()
    todo = [(-270, 15)]
    while todo:
        p = todo.pop()
        if p in seen:
            continue
        seen.add(p)
        todo.extend(graph[p])
    assert seen == set(graph), (i, "disconnected street")
    ends = {p for p, adj in graph.items() if len(adj) == 1 and max(map(abs, p)) < 599}
    assert ends == set(map(tuple, data["turns"])), (i, "unmarked end")
    surface = sh.union_all([l.buffer(w / 2 + 1.55, quad_segs=3) for w, l in streets])
    water = sh.union_all([l.buffer(w / 2) for w, l in lines(data["water"])])
    sh.prepare(surface)
    sh.prepare(water)
    spans = sh.union_all([l.buffer(0.4) for w, l in lines(data["bridges"])])
    for w, l in streets:
        if water.intersects(l):
            assert l.intersection(water).difference(spans).length < 0.1, (
                i,
                "unbridged street",
            )
    for levels, *xy in data["buildings"]:
        if levels <= 0:
            continue
        lot = Polygon(list(zip(xy[::2], xy[1::2])))
        assert lot.is_valid and surface.disjoint(lot) and water.disjoint(lot), (
            i,
            "blocked footprint",
        )
    for _, x, z, w, d, a in data["models"]:
        cs, sn = math.cos(a), math.sin(a)
        lot = Polygon(
            [
                (x + r * cs - s * sn, z + r * sn + s * cs)
                for r, s in [
                    (w / 2, d / 2),
                    (-w / 2, d / 2),
                    (-w / 2, -d / 2),
                    (w / 2, -d / 2),
                ]
            ]
        )
        assert surface.disjoint(lot) and water.disjoint(lot), (i, "blocked model")
    print(
        i,
        len(graph),
        "nodes, connected, verified footprints and river spans",
        flush=True,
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
        validate(i, data)
        for name in expected[i]:
            if name not in data["names"]:
                raise ValueError(f"Missing featured street {name}")
        # Both ends of the active street and both ramp toes must connect to
        # subsequent road segments and must never terminate in a turning area.
        for x, z in [(270, 15)] + ([(350, -53)] if i == 2 else []):
            for sign in (-1, 1):
                if not any(
                    (
                        [x * sign, z] in (row[1:3], row[-2:])
                        and max(map(abs, row[1::2])) > x
                    )
                    for row in data["ground"]
                ):
                    raise ValueError(f"Missing continuation at {(x*sign,z)}")
        info = "// © OpenStreetMap contributors · ODbL 1.0 · see map-data.html\nexport default "
        (args.output / f"map{i}.js").write_text(
            info + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
            encoding="utf-8",
        )
