"""
Builds Jan's boot, a La Sportiva Aequilibrium ST GTX, from numbers alone: boot_shape.py has the shape, boot_paint.py the
colours, and this file puts them together. No photo and no foreign model is used. Then models.mjs makes the site files.

  <Blender 4.5> -b -P art/boot.py -- <folder for aequilibrium-boot.glb>
  node art/models.mjs <that folder> boot
"""
import os
import sys

sys.dont_write_bytecode = True

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import boot_paint as paint  # noqa: E402
import boot_shape as shape  # noqa: E402
from boot_shape import ss, unit  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
TO = ARGS[0]
SIZE = 2048

# Places on the texture: x, y, width, height.
ROOM = {
    'upper': (0, 0, 2048, 1180),
    'outer': (0, 1186, 2048, 300),
    'inner': (0, 1492, 2048, 300),
    'yellow lace': (0, 1798, 2048, 38),
    'black lace': (0, 1842, 2048, 38),
    'collar': (0, 1886, 1200, 156),
    'tongue': (1208, 1886, 400, 156),
}
FLAT = {name: (1620 + 60 * (i % 7), 1890 + 52 * (i // 7), 48, 44) for i, name in enumerate(paint.FLAT)}


class Piece:
    def __init__(self, name, sharp=40):
        self.name, self.sharp = name, sharp
        self.points, self.faces, self.uvs = [], [], []

    def grid(self, p, uv, away=None):
        """A sheet of points. `away` holds directions that it should face, by point."""
        rows, cols = p.shape[:2]
        n = shape.normals(p)
        flip = away is not None and (n * away).sum() < 0
        first = len(self.points)
        self.points += list(p.reshape(-1, 3))
        flat = np.asarray(uv).reshape(-1, 2)
        for r in range(rows - 1):
            for c in range(cols - 1):
                q = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c + 1, (r + 1) * cols + c]
                q = q[::-1] if flip else q
                self.faces.append([first + i for i in q])
                self.uvs.append([flat[i] for i in q])

    def poly(self, points, away, uv):
        points = [np.asarray(q, float) for q in points]
        n = sum(np.cross(points[i] - points[0], points[i + 1] - points[0]) for i in range(1, len(points) - 1))
        first = len(self.points)
        order = list(range(len(points)))
        if np.dot(n, away) < 0:
            order.reverse()
        self.points += points
        self.faces.append([first + i for i in order])
        uv = np.asarray(uv, float)
        self.uvs.append([uv if uv.ndim == 1 else uv[i] for i in order])

    def prism(self, bottom, top, uv):
        """Two outlines of as many points, with walls between them. Only the top is closed."""
        middle = np.mean(np.concatenate([bottom, top]), 0)
        self.poly(top, np.mean(top, 0) - np.mean(bottom, 0), uv)
        for i in range(len(top)):
            j = (i + 1) % len(top)
            q = [bottom[i], bottom[j], top[j], top[i]]
            self.poly(q, np.mean(q, 0) - middle, uv)

    def build(self):
        mesh = bpy.data.meshes.new(self.name)
        # Blender's frame: the exporter turns it into X = -outer, Y = up, Z = toe.
        mesh.from_pydata([(-p[1], -p[0], p[2]) for p in self.points], [], [f[::-1] for f in self.faces])
        layer = mesh.uv_layers.new(name='UVMap')
        flat = np.array([uv for face in self.uvs for uv in face[::-1]], np.float32)
        flat[:, 1] = 1 - flat[:, 1]
        layer.data.foreach_set('uv', flat.ravel())
        thing = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(thing)
        bpy.context.view_layer.objects.active = thing
        thing.select_set(True)
        weld = thing.modifiers.new('weld', 'WELD')
        weld.merge_threshold = 1e-4
        bpy.ops.object.modifier_apply(modifier='weld')
        for f in thing.data.polygons:
            f.use_smooth = True
        thing.data.set_sharp_from_angle(angle=np.radians(self.sharp))
        thing.select_set(False)
        return thing


def spread(room, rows, cols):
    """UV of a sheet that fills a room; rows and cols are places from 0 to 1."""
    x, y, w, h = room
    u, v = np.meshgrid((x + .5 + np.asarray(cols) * (w - 1)) / SIZE, (y + .5 + np.asarray(rows) * (h - 1)) / SIZE)
    return np.stack([u, v], -1)


def spot(name):
    x, y, w, h = FLAT[name]
    return np.array([x + w / 2, y + h / 2]) / SIZE


# ---- The upper with its collar, lining and tongue

whole, slack, way = shape.upper()
face = shape.normals(slack)
if (face[..., 1] * np.sign(way)).sum() < 0:
    face = -face
cloth = slack + face * shape.folds(slack, way)[..., None]
face_out = shape.normals(cloth)
if (face_out * face).sum() < 0:
    face_out = -face_out
skin = shape.Skin(cloth, way, face_out)
rows, cols = cloth.shape[:2]
half = cols // 2

pieces = []
upper = Piece('upper', 80)
# Closer together round the lacing, where the shape turns most.
keep = np.unique(np.round(np.concatenate([half + s * half * np.linspace(0, 1, 50) ** 1.25 for s in (-1, 1)])).astype(int))
high = np.unique(np.round(np.linspace(0, rows - 1, 104)).astype(int))
upper.grid(cloth[np.ix_(high, keep)], spread(ROOM['upper'], high / (rows - 1), keep / (cols - 1)), face_out[np.ix_(high, keep)])
pieces.append(upper)


def collar():
    top, n = cloth[-1], unit(face_out[-1] * [1, 1, .25])
    up = unit(cloth[-1] - cloth[-8])
    n[0] = n[-1] = unit(n[0] + n[-1])
    up[0] = up[-1] = unit(up[0] + up[-1])
    roll, sheet = .11, []
    for a in np.linspace(0, np.pi, 8):
        sheet.append(top + n * (roll * (np.cos(a) - 1)) + up * (roll * np.sin(a)))
    middle = np.array([top[:, 0].mean(), 0, 0])
    for depth, f in ((.25, .02), (.6, .05), (1.1, .1), (1.8, .16), (2.4, .2)):
        q = sheet[7] - [0, 0, depth]
        q[:, :2] += (middle[:2] - q[:, :2]) * f
        sheet.append(q)
    sheet = np.array(sheet)
    span = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(sheet, axis=0), axis=2).mean(1))])
    centre = sheet[7].mean(0)
    at = np.unique(np.round(np.linspace(0, cols - 1, 75)).astype(int))
    away = np.concatenate([np.repeat(up[None], 4, 0), np.repeat((centre - sheet[7])[None], 9, 0)])
    piece = Piece('collar', 80)
    piece.grid(sheet[:, at], spread(ROOM['collar'], span / span[-1], at / (cols - 1)), away[:, at])
    floor = np.stack([sheet[-1][at], np.repeat(sheet[-1].mean(0)[None], len(at), 0)])
    piece.grid(floor, np.tile(spot('dark'), (2, len(at), 1)), np.tile([0, 0, 1.], (2, len(at), 1)))
    return piece, sheet, span


ring, collar_sheet, collar_span = collar()
pieces.append(ring)


def tongue():
    """The flap that stands out above the collar."""
    way_up = np.linspace(0, 1, 15)
    keys = np.array([(4.02, 5.5), (3.72, 6.24), (3.46, 6.72), (3.3, 7.02), (3.2, 7.22)])
    k = np.linspace(0, 1, len(keys))
    x, z = shape.spline(k, keys[:, 0], way_up), shape.spline(k, keys[:, 1], way_up)
    turn = np.linspace(0, 2 * np.pi, 41)
    sheet = []
    for i, f in enumerate(way_up):
        corner = np.sqrt(max(0, 1 - max(0, (f - .84) / .16) ** 2.4))
        wide = .92 * (.86 + .14 * f) * (.72 + .28 * corner)
        thick = .1 * (.15 + .85 * corner)
        c, s = np.cos(turn), np.sin(turn)
        across = np.sign(c) * np.abs(c) ** .7 * wide
        deep = np.sign(s) * np.abs(s) ** .7 * thick
        sheet.append(np.stack([x[i] + deep * .9 - .3 * (across / .92) ** 2, across, z[i] + deep * .35 - .1 * (across / .92) ** 2], -1))
    sheet = np.array(sheet)
    away = sheet - sheet.mean(1, keepdims=True)
    piece = Piece('tongue', 60)
    piece.grid(sheet, spread(ROOM['tongue'], 1 - way_up, np.linspace(0, 1, 41)), away)
    top = sheet[-1]
    piece.poly(top[:-1], [0, 0, 1], spot('dark'))
    return piece, sheet


flap, flap_sheet = tongue()
pieces.append(flap)

# ---- Rubber

places, toe = shape.columns()
body, out = shape.wall(whole, places)
base, around, sides = shape.ring(places)
turned = shape.normals(body)
if (turned[..., :2] * around[None]).sum() < 0:
    turned = -turned
rubber = Piece('rubber', 38)
split = int(np.searchsorted(places, toe))
wall_rows = np.arange(len(body)) / (len(body) - 1)
halves = {}
for side, part in (('outer', slice(0, split + 1)), ('inner', slice(split, None))):
    sheet = body[:, part]
    arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(base[part], axis=0), axis=1))])
    halves[side] = (sheet, arc / arc[-1])
    rubber.grid(sheet, spread(ROOM[side], 1 - wall_rows, arc / arc[-1]), turned[:, part])
pieces.append(rubber)

sole = Piece('sole', 20)
bottom = shape.outsole(places, body)
facing = np.zeros_like(bottom)
facing[:5, :, :2] = around
facing[4:, :, 2] = -1
grid_uv = np.tile(spot('black rubber'), (*bottom.shape[:2], 1))
sole.grid(bottom, grid_uv, facing)
for block in shape.BLOCKS:
    c = np.mean(block, 0)
    low = [(*(c + (np.array(q) - c) * .86), shape.line(shape.LEVEL, q[0])) for q in block]
    top = [(*q, shape.line(shape.PLATE, q[0]) + .1) for q in block]
    sole.prism(np.array(top), np.array(low), spot('black rubber'))
badge = [(3.6 + .42 * np.cos(a), .3 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 9)[:-1] + np.pi / 8]
sole.prism(np.array([(*q, 1.0) for q in badge]), np.array([(*q, .88) for q in badge]), spot('yellow'))
pieces.append(sole)

# ---- The name on the rand

LETTERS = {
    'L': (.92, [[(0, 1), (0, 0), (.92, 0)]]),
    'A': (1.16, [[(0, 0), (.44, 1), (.72, 1), (1.16, 0)]]),
    'S': (1.0, [[(1, 1), (0, 1), (0, .52), (1, .52), (1, 0), (0, 0)]]),
    'P': (1.0, [[(0, 0), (0, 1), (1, 1), (1, .4), (0, .4)]]),
    'O': (1.02, [[(0, 0), (0, 1), (1.02, 1), (1.02, 0), (0, 0)]]),
    'R': (1.0, [[(0, 0), (0, 1), (1, 1), (1, .42), (0, .42)], [(.5, .42), (1.02, 0)]]),
    'T': (1.0, [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]]),
    'I': (0, [[(0, 0), (0, 1)]]),
    'V': (1.1, [[(0, 1), (.55, 0), (1.1, 1)]]),
    ' ': (.16, []),
}


def ribbon(points, wide, height):
    """Left and right edge of a stroke with mitred corners, squared off level with the letter."""
    p = np.array(points, float)
    shut = np.allclose(p[0], p[-1])
    step = unit(np.diff(p, axis=0))
    left = np.stack([-step[:, 1], step[:, 0]], 1)
    edge = []
    for i in range(len(p)):
        a = left[i - 1] if i or shut else left[0]
        b = left[i] if i < len(step) else (left[0] if shut else left[-1])
        m = unit(a + b)
        edge.append(m / max(.5, m @ a) * wide / 2)
    edge = np.array(edge)
    if not shut:
        for i, s in ((0, -1), (-1, 1)):
            d = step[i]
            if abs(d[1]) > .2:
                # Slanted ends stop on the line of the letters.
                edge[i] = np.array([wide / 2 / abs(d[1]), 0]) * (-np.sign(d[1]))
            else:
                p[i] = p[i] + d * s * wide / 2
    return p + edge, p - edge


def on_wall():
    """Turns a way along the outer rand and a height into a place on it."""
    sheet, _ = halves['outer']
    line = np.array([[np.interp(1.4, sheet[4:-3, c, 2], sheet[4:-3, c, j]) for j in range(3)] for c in range(sheet.shape[1])])
    arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line[:, :2], axis=0), axis=1))])
    n = turned[:, :sheet.shape[1]]

    def at(s, z):
        c = np.clip(np.interp(s, arc, np.arange(len(arc))), 0, len(arc) - 1.001)
        i, f = int(c), c - int(c)
        two = [[np.interp(z, sheet[3:-3, k, 2], g[3:-3, k, j]) for j in range(3)] for k in (i, i + 1) for g in (sheet, n)]
        two = np.array(two)
        return two[0] * (1 - f) + two[2] * f, unit(two[1] * (1 - f) + two[3] * f)

    return at, lambda x: np.interp(x, line[:, 0], arc)


def lettering():
    piece = Piece('name', 25)
    at, arc = on_wall()
    left, right = arc(7.0), arc(9.4)
    cap, stroke, space = .25, .3, .56
    total = sum(LETTERS[c][0] + space for c in 'LA SPORTIVA') - space
    size = (right - left) / total
    pen = 0
    for c in 'LA SPORTIVA':
        width, strokes = LETTERS[c]
        for points in strokes:
            fine = [np.array(points[0], float)]
            for q in points[1:]:
                a, q = fine[-1], np.array(q, float)
                n = max(1, int(np.ceil(abs(q[0] - a[0]) / .6)))
                fine += [a + (q - a) * (i + 1) / n for i in range(n)]
            edges = ribbon(fine, stroke, cap)

            def place(q, lift):
                s = left + (pen + q[0]) * size
                f = (s - left) / (right - left)
                # The strokes are drawn on their middle line, so half a stroke is taken off above and below.
                z = 1.2 + .34 * f + .08 * f * f + cap * (stroke / 2 + q[1] * (1 - stroke))
                p, n = at(s, z)
                return p + n * lift

            a, b = edges
            low = [[place(q, -.02) for q in e] for e in (a, b)]
            top = [[place(q, .035) for q in e] for e in (a, b)]
            ink = spot('letters')
            for i in range(len(a) - 1):
                q = [top[0][i], top[0][i + 1], top[1][i + 1], top[1][i]]
                m = np.mean(q, 0)
                _, n = at(left + (pen + a[i][0]) * size, 1.4)
                piece.poly(q, n, ink)
                for k in (0, 1):
                    w = [low[k][i], low[k][i + 1], top[k][i + 1], top[k][i]]
                    piece.poly(w, np.mean(w, 0) - m, ink)
            for i in (0, -1):
                if not np.allclose(points[0], points[-1]):
                    w = [low[0][i], low[1][i], top[1][i], top[0][i]]
                    piece.poly(w, np.mean(w, 0) - np.mean([top[0][1], top[1][1], top[0][-2], top[1][-2]], 0), ink)
        pen += width + space
    return piece


pieces.append(lettering())

# ---- Hooks, loops and laces


class Seat:
    """A small flat place on the cloth: `a` runs along it, `b` across, `n` stands up."""

    def __init__(self, side, x, z, toward=None):
        self.r, self.d = skin.spot(side, x, z)
        self.o, self.n = skin.at(self.r, self.d)
        if toward is None:
            aim = skin.at(self.r, self.d - side * .2)[0]
        else:
            aim = skin.at(*skin.spot(side, *toward))[0]
        a = aim - self.o
        self.a = unit(a - self.n * (a @ self.n))
        self.b = np.cross(self.n, self.a)

    def at(self, a, b, n):
        return self.o + self.a * a + self.b * b + self.n * n


def hook(piece, seat):
    metal, red = spot('metal'), spot('rivet')
    plate = [(-.21 * np.cos(t), .21 * np.sin(t)) for t in np.linspace(-1.25, 1.25, 8)]
    plate = plate + [(.2, .115), (.44, .1), (.44, -.1), (.2, -.115)]
    low, top = [np.array([seat.at(a * f, b * f, h) for a, b in plate]) for f, h in ((1, -.06), (.94, .045))]
    piece.prism(low, top, metal)
    around = np.linspace(0, 2 * np.pi, 13)
    dome = np.array([[seat.at(r * np.cos(t), r * np.sin(t), h) for t in around] for r, h in ((.122, .04), (.115, .075), (.08, .1), (.001, .11))])
    piece.grid(dome, np.tile(red, (4, 13, 1)), dome - seat.at(0, 0, 0))
    # The bent end that holds the lace: thick at its nose, open towards the cloth.
    nose = [(.2, .05), (.27, .15), (.43, .2), (.55, .17), (.57, .06), (.5, .03)]
    for wide in (.125,):
        for s in (-1, 1):
            piece.poly([seat.at(a, s * wide * (.86 if h > .12 else 1), h) for a, h in nose], seat.b * s, metal)
        for (a, h), (c, g) in zip(nose, nose[1:] + nose[:1]):
            q = [seat.at(a, -wide * (.86 if h > .12 else 1), h), seat.at(a, wide * (.86 if h > .12 else 1), h),
                 seat.at(c, wide * (.86 if g > .12 else 1), g), seat.at(c, -wide * (.86 if g > .12 else 1), g)]
            piece.poly(q, np.mean(q, 0) - seat.at(.4, 0, .1), metal)


TABS = {
    1: [((8.38, 2.46), 'red web'), ((7.36, 2.58), 'red web'), ((6.3, 2.93), 'yellow web'), ((5.32, 3.3), 'yellow web')],
    -1: [((8.22, 2.36), 'red web'), ((7.28, 2.57), 'red web'), ((6.38, 2.76), 'yellow web'), ((5.52, 3.02), 'yellow web')],
}


def tab(piece, seat, colour, wide, long):
    """Webbing that comes out of the cloth, goes round the lace and back."""
    way = [(-.14, -.03), (-.1, .03), (0, .05), (.08, .1), (.15, .165), (.22, .16), (.26, .09), (.22, .03), (.1, .0)]
    f = np.linspace(-1, 1, 3)
    sheet = np.array([[seat.at(a * long, wide * k, n - .012 * k * k) for k in f] for a, n in way])
    x, y, w, h = FLAT[colour]
    u, v = np.meshgrid(x + 3 + (f + 1) / 2 * (w - 6), y + 3 + np.linspace(0, 1, len(way)) * (h - 6))
    piece.grid(sheet, np.stack([u, v], -1) / SIZE, sheet - seat.at(.08, 0, 0) + seat.n * .05)


fittings = Piece('fittings', 32)
webs = Piece('webs', 60)
eye = {}
for side in (1, -1):
    for i, (place, colour) in enumerate(TABS[side]):
        seat = Seat(side, *place)
        tab(webs, seat, colour, *((.17, 1) if 'yellow' in colour else (.115, .8)))
        eye[side, i] = seat.at(.17, 0, .085)
    for i, (rivet, loop) in enumerate(shape.RIVETS[side]):
        seat = Seat(side, *rivet, toward=loop)
        hook(fittings, seat)
        eye[side, 4 + i] = seat.at(.36, 0, .09)
pieces += [fittings, webs]


def lace(name, first, over):
    """Runs from side to side through every eye, pulled tight across the tongue."""
    way = [eye[first * (1 if i % 2 == 0 else -1), i] for i in range(7)]
    path = []
    start = way[0] + unit(way[0] - way[1]) * .02
    # It comes out from under the edge of the lacing.
    path.append(start - [0, first * .02, .16])
    for i in range(7):
        here = way[i]
        s = first * (1 if i % 2 == 0 else -1)
        path.append(here)
        if i == 6:
            break
        there = way[i + 1]
        for f in np.linspace(.14, .86, 9):
            chord = here + (there - here) * f
            path.append(raise_over(chord, .085 + (over * .075 * np.exp(-((f - .5) / .2) ** 2))))
        turn = unit(there - here)
        path.append(there + turn * .03 + (way[min(i + 2, 6)] - there) * .02)
    # Over the front once more, then down into the collar.
    here = way[6]
    other = eye[-s, 6]
    for f in np.linspace(.15, .8, 7):
        path.append(raise_over(here + (other - here) * f + [0, 0, .12 * np.sin(f * np.pi) + .1 * over], .1 + .05 * over))
    return np.array(path)


from mathutils.bvhtree import BVHTree  # noqa: E402


def solid(sheets):
    points, quads = [], []
    for p in sheets:
        ny, nx = p.shape[:2]
        o = len(points)
        points += [Vector(v) for v in p.reshape(-1, 3)]
        quads += [(o + r * nx + i, o + r * nx + i + 1, o + (r + 1) * nx + i + 1, o + (r + 1) * nx + i) for r in range(ny - 1) for i in range(nx - 1)]
    return BVHTree.FromPolygons(points, quads)


ground = solid([cloth[::2, ::2], flap_sheet])


def raise_over(p, lift):
    """Moves a point out until it lies at least `lift` over the boot."""
    origin = np.array([p[0] * .5 + 1.2, 0, p[2] - 1.6])
    aim = unit(p - origin)
    hit = ground.ray_cast(Vector(origin + aim * 9), Vector(-aim))
    if hit[0] is None:
        return p
    need = np.linalg.norm(np.array(hit[0]) - origin) + lift
    return origin + aim * max(np.linalg.norm(p - origin), need)


def smooth_path(path, n):
    k = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    q = np.linspace(0, k[-1], 1200)
    fine = np.stack([shape.soften(np.interp(q, k, path[:, j]), 7) for j in range(3)], -1)
    bend = np.linalg.norm(np.gradient(unit(np.gradient(fine, axis=0)), axis=0), axis=1)
    pace = np.concatenate([[0], np.cumsum(.0045 + bend[1:])])
    at = np.interp(np.linspace(0, pace[-1], n), pace, np.arange(1200))
    return np.stack([np.interp(at, np.arange(1200), fine[:, j]) for j in range(3)], -1), at / 1199


def strand(name, path, n=126):
    line, along = smooth_path(path, n)
    t = unit(np.gradient(line, axis=0))
    up = []
    for p in line:
        near = ground.find_nearest(Vector(p))
        up.append(np.array(near[1]) * np.sign(np.dot(np.array(near[1]), p - np.array([p[0] * .5 + 1.2, 0, p[2] - 1.6]))))
    up = np.array(up)
    up = np.stack([shape.soften(up[:, j], 2) for j in range(3)], -1)
    side = unit(np.cross(up, t))
    up = np.cross(t, side)
    turn = np.linspace(0, 2 * np.pi, 8)
    c, s = np.sign(np.cos(turn)) * np.abs(np.cos(turn)) ** .8, np.sign(np.sin(turn)) * np.abs(np.sin(turn)) ** .8
    sheet = line[:, None] + side[:, None] * (c * .098)[None, :, None] + up[:, None] * (s * .05)[None, :, None]
    piece = Piece(name, 80)
    x, y, w, h = ROOM[name]
    uv = np.stack(np.meshgrid(np.linspace(0, 1, 8), along), -1)
    uv = np.stack([(x + 1 + uv[..., 1] * (w - 2)) / SIZE, (y + 1 + uv[..., 0] * (h - 2)) / SIZE], -1)
    piece.grid(sheet, uv, sheet - line[:, None])
    length = np.linalg.norm(np.diff(line, axis=0), axis=1).sum()
    return piece, length


lengths = {}
for name, first, over in (('black lace', 1, 0), ('yellow lace', -1, 1)):
    piece, lengths[name] = strand(name, lace(name, first, over))
    pieces.append(piece)

# ---- Paint, shade, save

print('points', {p.name: len(p.points) for p in pieces})
objects = [p.build() for p in pieces]
maps = paint.Atlas(SIZE, 1 if 'fast' in ARGS else 2)
maps.upper(ROOM['upper'], slack, cloth, way, face_out)
for side in ('outer', 'inner'):
    maps.rubber(ROOM[side], *halves[side], 1 if side == 'outer' else -1)
maps.lace(ROOM['yellow lace'], lengths['yellow lace'], paint.LACE, paint.LACE_FLECK)
maps.lace(ROOM['black lace'], lengths['black lace'], paint.LACE_BLACK, paint.LACE_BLACK_FLECK)
maps.collar(ROOM['collar'], collar_sheet, collar_span, way[-1])
maps.tongue(ROOM['tongue'])
for name, room in FLAT.items():
    maps.flat(room, name)

for o in objects:
    o.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
for o in list(bpy.data.objects):
    if o not in objects:
        bpy.data.objects.remove(o)
bpy.ops.object.join()
boot = bpy.context.view_layer.objects.active
boot.name = 'boot'

material = bpy.data.materials.new('boot')
material.use_nodes = True
boot.data.materials.clear()
boot.data.materials.append(material)
nodes, links = material.node_tree.nodes, material.node_tree.links
shader = nodes['Principled BSDF']


def shade():
    """How much sky each place sees, with the laces and hooks in the way."""
    size = 1024
    image = bpy.data.images.new('shade', size, size, float_buffer=True)
    node = nodes.new('ShaderNodeTexImage')
    node.image = image
    nodes.active = node
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24 if 'fast' in ARGS else 160
    scene.world = scene.world or bpy.data.worlds.new('sky')
    scene.world.light_settings.distance = 1.6
    scene.render.bake.margin = 6
    bpy.ops.object.bake(type='AO')
    data = np.empty(size * size * 4, np.float32)
    image.pixels.foreach_get(data)
    nodes.remove(node)
    return data.reshape(size, size, 4)[::-1, :, 0]


maps.shade(shade(), [r for n, r in ROOM.items() if 'lace' not in n])

os.makedirs(TO, exist_ok=True)
for kind, data in maps.finish().items():
    image = bpy.data.images.new(kind, SIZE, SIZE, alpha=False)
    image.colorspace_settings.name = 'sRGB' if kind == 'color' else 'Non-Color'
    full = np.ones((SIZE, SIZE, 4), np.float32)
    full[..., :3] = data[::-1]
    image.pixels.foreach_set(full.ravel())
    image.filepath_raw = os.path.join(TO, f'{kind}.png')
    image.file_format = 'PNG'
    image.save()
    node = nodes.new('ShaderNodeTexImage')
    node.image = image
    if kind == 'color':
        links.new(node.outputs[0], shader.inputs['Base Color'])
    elif kind == 'orm':
        parts = nodes.new('ShaderNodeSeparateColor')
        links.new(node.outputs[0], parts.inputs[0])
        links.new(parts.outputs[1], shader.inputs['Roughness'])
        links.new(parts.outputs[2], shader.inputs['Metallic'])
    else:
        bump = nodes.new('ShaderNodeNormalMap')
        links.new(node.outputs[0], bump.inputs['Color'])
        links.new(bump.outputs[0], shader.inputs['Normal'])

bpy.ops.export_scene.gltf(filepath=os.path.join(TO, 'aequilibrium-boot.glb'), export_format='GLB', export_apply=True)
where = lambda p: [round(float(v), 3) for v in (-p[1], p[2], p[0])]
print('top hooks', {s: where(eye[s, 6]) for s in (1, -1)}, 'middle hooks', {s: where(eye[s, 5]) for s in (1, -1)})
print('collar', where(collar_sheet[4][0]), where(collar_sheet[4][half]), 'faces', len(boot.data.polygons))
