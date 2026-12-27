"""The colours, gloss and weave of Jan's boot, computed for every dot of the texture from its place on the boot. Used by boot.py."""
import numpy as np

from boot_shape import ANKLE, EDGE, PAD, SHIELD, gap, inside, line, ss, to_line, unit

RED, YELLOW = (.875, .15, .115), (.955, .825, .0)
CLOTH, FLECK = (.168, .168, .18), (.56, .57, .58)
LACE, LACE_FLECK = (.955, .8, .04), (.62, .07, .05)
LACE_BLACK, LACE_BLACK_FLECK = (.115, .115, .125), (.95, .78, .1)

# name: colour, roughness, metal
FLAT = {
    'black rubber': ((.105, .105, .11), .62, 0),
    'yellow': (YELLOW, .5, 0),
    'letters': ((.07, .07, .075), .42, 0),
    'metal': ((.6, .62, .65), .36, 1),
    'rivet': ((.86, .1, .08), .34, 0),
    'dark': ((.05, .05, .055), .95, 0),
    'red web': ((.72, .06, .08), .8, 0),
    'yellow web': ((.95, .82, .05), .75, 0),
}

# Strokes of the small lettering, in boxes of 1 x 1.
SMALL = {
    'G': [[(1, .85), (.75, 1), (.25, 1), (0, .75), (0, .25), (.25, 0), (1, 0), (1, .5), (.55, .5)]],
    'O': [[(0, .25), (0, .75), (.25, 1), (.75, 1), (1, .75), (1, .25), (.75, 0), (.25, 0), (0, .25)]],
    'R': [[(0, 0), (0, 1), (.8, 1), (1, .8), (.8, .45), (0, .45)], [(.55, .45), (1, 0)]],
    'E': [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, .5), (.8, .5)]],
    '-': [[(.2, .5), (.8, .5)]],
    'T': [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]],
    'X': [[(0, 0), (1, 1)], [(0, 1), (1, 0)]],
    '3': [[(0, 1), (1, 1), (.45, .58), (1, .35), (.8, 0), (0, 0)]],
    'D': [[(0, 0), (0, 1), (.65, 1), (1, .7), (1, .3), (.65, 0), (0, 0)]],
    'F': [[(1, 1), (0, 1), (0, 0)], [(0, .5), (.8, .5)]],
    'L': [[(0, 1), (0, 0), (1, 0)]],
    '2': [[(0, 1), (1, 1), (1, .55), (0, .45), (0, 0), (1.1, 0)]],
    'A': [[(0, 0), (.5, 1), (1, 1), (1, 0)], [(.3, .4), (1, .4)]],
    ' ': [],
}


def dice(i, j, seed=0):
    f = np.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453
    return f - np.floor(f)


def cloud(x, z, seed=0):
    i, j = np.floor(x), np.floor(z)
    f, g = x - i, z - j
    f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    top = dice(i, j, seed) * (1 - f) + dice(i + 1, j, seed) * f
    low = dice(i, j + 1, seed) * (1 - f) + dice(i + 1, j + 1, seed) * f
    return top * (1 - g) + low * g


def hexes(x, z, size):
    """Distance from the edge of the honeycomb cell a point is in, 0 at the edge and .5 in the middle."""
    x, z = x / size, z / size
    r = np.array([1, 3 ** .5])
    best = None
    for o in (0, .5):
        a = np.mod(x - o * r[0], r[0]) - r[0] / 2
        b = np.mod(z - o * r[1], r[1]) - r[1] / 2
        a, b = np.abs(a), np.abs(b)
        e = .5 - np.maximum(a, a * .5 + b * 3 ** .5 / 2)
        best = e if best is None else np.maximum(best, e)
    return best


def bars(u, v, period, long, row, tall, shift=.5, soft=.12):
    """Rows of dashes: how much a point lies in one, and which one it is."""
    j = np.floor(v / row)
    w = u / period + j * shift
    i = np.floor(w)
    a = np.abs(w - i - .5) * 2
    b = np.abs(v / row - j - .5) * 2
    return ss(long + soft, long - soft, a) * ss(tall + soft * 1.6, tall - soft * 1.6, b), i, j


def mix(a, b, f):
    return a + (np.asarray(b, np.float32) - a) * np.asarray(f, np.float32)[..., None]


def words(x, z, text, start, angle, size, thick, space=.45, wide=.75):
    """Small lettering that starts at a point and climbs at an angle; `size` is its height."""
    c, s = np.cos(angle), np.sin(angle)
    u, v = (x - start[0]) * c + (z - start[1]) * s, -(x - start[0]) * s + (z - start[1]) * c
    near = np.full(x.shape, 9., np.float32)
    box = (u > -size) & (u < len(text) * size * (wide + space) + size) & (np.abs(v) < size * 2)
    if box.any():
        a, b = u[box] / size, v[box] / size + .5
        best = np.full(a.shape, 9., np.float32)
        for i, letter in enumerate(text):
            for stroke in SMALL[letter]:
                best = np.minimum(best, to_line(a, b, [(i * (wide + space) + p * wide, q) for p, q in stroke]))
        near[box] = best
    return ss(thick * 1.35, thick * .65, near)


def stretch(grid, h, w, rows=None, cols=None):
    """The points of a sheet at every dot of its room. rows and cols: which line of the sheet a dot is on."""
    ny, nx = grid.shape[:2]
    r = np.linspace(0, ny - 1, h) if rows is None else rows
    c = np.linspace(0, nx - 1, w) if cols is None else cols
    grid = grid.reshape(ny, nx, -1).astype(np.float32)
    i, j = np.clip(r.astype(int), 0, ny - 2), np.clip(c.astype(int), 0, nx - 2)
    f, g = (r - i)[:, None, None].astype(np.float32), (c - j)[None, :, None].astype(np.float32)
    a = grid[i] * (1 - f) + grid[i + 1] * f
    return (a[:, j] * (1 - g) + a[:, j + 1] * g).squeeze()


class Atlas:
    def __init__(self, size, fine):
        self.size, self.fine = size, fine
        self.color = np.zeros((size, size, 3), np.float32) + .1
        self.orm = np.zeros((size, size, 3), np.float32) + [1, .8, 0]
        self.normal = np.zeros((size, size, 3), np.float32) + [.5, .5, 1]

    def put(self, room, color, rough, height, metric, metal=0):
        """metric: how far a dot reaches on the boot, across and down."""
        x, y, w, h = room
        k = self.fine
        du, dv = metric
        nx = -np.gradient(height, axis=1) / np.maximum(du, 1e-5)
        ny = -np.gradient(height, axis=0) / np.maximum(dv, 1e-5)
        n = unit(np.stack([nx, ny, np.ones_like(nx)], -1))
        less = lambda a: a.reshape(h, k, w, k, -1).mean((1, 3))
        spare = 3
        full = np.broadcast_to
        orm = np.stack([full(1., rough.shape), rough, full(np.float32(metal), rough.shape)], -1)
        for target, a in ((self.color, color), (self.orm, orm), (self.normal, unit(less(n)) * .5 + .5)):
            a = less(a) if a.shape[0] != h or k == 1 else a
            target[max(0, y - spare):y + h + spare, x:x + w] = np.pad(a, ((spare, spare), (0, 0), (0, 0)), 'edge')[max(0, spare - y):h + 2 * spare][:self.size - max(0, y - spare)]

    def reach(self, p):
        return (np.linalg.norm(np.gradient(p, axis=1), axis=2), np.linalg.norm(np.gradient(p, axis=0), axis=2))

    def upper(self, room, slack, cloth, way, face):
        _, _, w, h = room
        w, h = w * self.fine, h * self.fine
        p, n, d = stretch(slack, h, w), stretch(face, h, w), stretch(way, h, w)
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        mid = slack[:, slack.shape[1] // 2, 0]
        g = np.interp(np.linspace(0, len(mid) - 1, h), np.arange(len(mid)), gap(mid))[:, None]
        near = np.abs(d) - g
        outer = d > 0
        flat = np.abs(n[..., 1]) > .5
        lying = ~flat & (n[..., 2] > .62)
        # The weave lies along the side of the boot, and across it where the boot turns to the front.
        u = np.where(flat | lying, x, y)
        v = np.where(lying, y, z)
        v = v + .1 * np.sin(u * .9)

        knit = np.abs(np.sin(u * np.pi / .034 + np.pi / 2 * np.floor(v / .03))) * np.abs(np.sin(v * np.pi / .03))
        color = np.zeros((h, w, 3), np.float32) + np.float32(CLOTH)
        color *= (.95 + .1 * knit)[..., None] * (.93 + .14 * cloud(x * 3, z * 3))[..., None]
        height = .0015 * knit
        rough = np.full((h, w), .78, np.float32)

        slope = v + .32 * u
        fleck, i, j = bars(u, slope, .088, .4, .056, .46)
        lit = fleck * ss(.12, .7, dice(i, j)) * (.6 + .4 * cloud(x * 1.3, z * 1.3, 3))
        dots, i, j = bars(u, v, .078, .4, .058, .5)
        dots = dots * ss(0, .5, dice(i, j, 1))
        # Both sides carry the same weave where they meet at the back.
        lit = np.where(outer, lit, dots + (lit - dots) * ss(1.5, .9, x))
        color = mix(color, FLECK, lit * .72)
        height += .004 * lit

        def panel(area, tone, gloss, soft=.02):
            nonlocal color, height, rough
            f = ss(-soft, soft, area)
            grain = .92 + .16 * cloud(u / .03, v / .03, 5)
            color = color * (1 - f)[..., None] + (np.float32(tone) * grain[..., None]) * f[..., None]
            height = height * (1 - f) + .012 * f + .0012 * grain * f
            rough = rough * (1 - f) + gloss * f

        # ---- The side to the outside
        low = line(EDGE[1], x)
        fade = line([(1, 3.35), (1.9, 3.1), (2.6, 2.95), (3.6, 2.6), (4.6, 2.2), (5.6, 1.8), (6.6, 1.45), (7.4, 1.3)], x)
        seam = x - line([(1.4, 1.95), (1.65, 1.68), (2.98, 1.1), (3.6, .72)], z)
        smooth = np.where(outer, np.minimum(fade - .12 - z, seam), -9)
        panel(smooth, (.105, .105, .11), .58, .05)
        heel = np.where(outer, np.minimum(-seam, 3.72 - .75 * (x - .2) - z), -9)
        panel(heel, (.125, .125, .132), .62)
        height += np.where(outer, -.02 * np.exp(-(seam / .022) ** 2) * (z < 3.2), 0)
        fall = z + np.interp(x, [0, 1, 2.5, 3.2, 5, 7.5], [0, .1, .3, .48, .93, 1.45])
        up = (z - low) / np.maximum(fade - low, .2)
        power = ss(1.02, .1, up) * ss(-.02, .05, seam) * outer
        tall = .1 + .46 * power
        dash, i, j = bars(x - 1.1 * fall, fall, .185, .66 * ss(0, .3, power) + .02, .092, tall, .5, .1)
        dash *= ss(.02, .2, power) * (.82 + .18 * dice(i, j, 7))
        tone = mix(np.zeros((h, w, 3), np.float32) + np.float32((.56, .5, .27)), (.95, .745, .03), ss(.12, .5, power))
        color = color * (1 - dash)[..., None] + tone * dash[..., None]
        height += .006 * dash
        rough = rough * (1 - dash) + .5 * dash

        # Bars at the back of the ankle.
        back = [(.52, 4.5), (.62, 4.5), (1.08, 3.6), (.95, 3.42), (.6, 3.7)]
        front = [(.98, 3.86), (1.72, 3.42), (1.7, 3.24), (1.12, 3.24), (.86, 3.72)]
        ribs = ss(.62, .4, np.abs(np.mod((z + .12 * x) / .088, 1) - .5) * 2)
        for area, tint in ((back, (.93, .7, .1)), (front, (.66, .68, .7))):
            f = ribs * ss(0, .03, inside(x, z, area)) * outer
            color = mix(color, tint, f * .95)
            height += .006 * f
        said = words(x, z, '3D FLEX', (.9, 4.1), -.93, .085, .16) * outer
        color = mix(color, (.62, .64, .66), said)

        # Honeycomb on the ankle, and its bright strip.
        for side, area in ANKLE.items():
            on = np.where(outer == (side > 0), inside(x, z, area), -9)
            panel(on, (.12, .12, .127), .55)
            cell = hexes(x, z + .1 * x, .135)
            f = ss(.04, .12, on) * (ss(3.9, 4.15, z + .12 * x) if side > 0 else 1)
            color += (ss(.05, .14, cell) * .085 * f)[..., None]
            height += .016 * ss(.02, .16, cell) * f
        strip = to_line(x, z, [(2.7, 4.12), (3.42, 4.03), (4.02, 4.27)])
        f = ss(.125, .1, strip) * ss(.06, .12, hexes(x, z, .12)) * outer
        color = mix(color, (.36, .37, .39), f * .75)
        rough = rough * (1 - f) + .5 * f

        # ---- The side to the inside
        band = np.where(outer, -9, line([(.3, 3.55), (.96, 3.06), (2.67, 2.6), (4.7, 2.12), (6.5, 1.52), (7, 1.3)], x) - z)
        panel(band, (.13, .13, .136), .7)
        height += np.where(outer, 0, .0025 * cloud(x * 9 + z * 5, z * 70, 2) * (band > 0))
        shield = np.where(outer, -9, inside(x, z, SHIELD))
        panel(shield, (.27, .28, .3), .3, .015)
        height -= .02 * np.exp(-(shield / .03) ** 2)

        # ---- Collar, lacing and toe
        pad = np.where(near > 0, inside(x, z, PAD), -9)
        f = ss(-.02, .04, pad)
        hole, _, _ = bars(u, v, .075, .5, .055, .62)
        color = color * (1 - f)[..., None] + (np.float32((.135, .135, .145)) * (.65 + .75 * hole)[..., None]) * f[..., None]
        height = height * (1 - f) + .009 * hole * f
        height -= .03 * np.exp(-(pad / .03) ** 2) * (near > .1)
        panel(.15 - near, (.115, .115, .122), .75)
        height -= .015 * np.exp(-((near - .15) / .02) ** 2)
        soft = ss(.03, -.05, near)
        grain = cloud(x * 26 + y * 9, z * 26 + y * 21, 9)
        color = color * (1 - soft)[..., None] + (np.float32((.125, .125, .132)) * (.85 + .3 * grain)[..., None]) * soft[..., None]
        height = height * (1 - soft) + .007 * grain * soft

        # The small tag of the membrane.
        c, s = np.cos(.47), np.sin(.47)
        a, b = (x - 1.68) * c + (z - 5.46) * s, -(x - 1.68) * s + (z - 5.46) * c
        tag = np.minimum(.31 - np.abs(a), .075 - np.abs(b))
        f = ss(-.006, .006, tag) * outer
        color = mix(color, (.05, .05, .05), f)
        rough = rough * (1 - f) + .4 * f
        height = height * (1 - f) + .02 * f
        gold = np.maximum(words(x, z, 'GORE-TEX', (1.68 - .13 * c, 5.46 - .13 * s), .47, .062, .13, .22, .5),
                          ss(.012, .006, np.abs(np.hypot(a + .21, b) - .036)))
        gold = np.maximum(gold, ss(.006, .001, np.abs(tag - .012)) * .7) * outer
        color = mix(color, (.86, .68, .3), gold)
        self.put(room, color, rough, height, self.reach(stretch(cloth, h, w)))

    def rubber(self, room, sheet, arc, side):
        _, _, w, h = room
        w, h = w * self.fine, h * self.fine
        p = stretch(sheet, h, w, np.linspace(len(sheet) - 1, 0, h), np.interp(np.linspace(0, 1, w), arc, np.arange(len(arc))))
        x, z = p[..., 0], p[..., 2]
        cut = x - (5.03 + np.clip(z - .55, -1, .7) * 1.9 if side > 0 else 5.78 + (z - .6) * .12)
        color = np.zeros((h, w, 3), np.float32) + np.float32(RED)
        color = mix(color, YELLOW, ss(-.01, .01, cut))
        rough = np.full((h, w), .5, np.float32) + .06 * cloud(x * 40, z * 40)
        height = -.03 * np.exp(-(cut / .018) ** 2) + .0012 * cloud(x * 60, z * 60)

        # Cells cut into the rubber.
        def cells(area, lean, period, row, deep):
            nonlocal color, height
            cell, i, j = bars(x - lean * z, z + .1 * x, period, .8, row, .72, .5, .14)
            f = ss(0, .06, area)
            height += deep * cell * f
            color *= (1 - .13 * (1 - cell) * f)[..., None]

        top = line(EDGE[side], x)
        keel = line([(0, 1.3), (.84, 1.16), (1.25, 1.4), (1.62, 1.58)], x)
        cells(np.minimum(np.minimum(z - keel - .08, top - .06 - z), 1.75 - x), .6, .19, .085, .016)
        facet = [(1.15, 1.22), (1.62, 1.44), (2.5, 1.32), (2.1, .82), (1.45, 1.0)]
        cells(np.where(inside(x, z, facet) > .04, inside(x, z, facet) - .04, -1), -.5, .17, .075, .013)
        if side > 0:
            mark = words(x, z, '2A', (1.5, 1.14), -.12, .19, .1, .1)
            height += .02 * mark
            color *= (1 + .1 * mark)[..., None]
        under = np.minimum(1.12 + .12 * (x - 6.6) - z, np.minimum(z - .74, x - 6.3))
        cells(np.minimum(under, 9.1 - x), .5, .22, .08, .011)
        if side < 0:
            cells(np.minimum(np.minimum(top - .25 - z, z - 1.2), np.minimum(x - 6.5, 9 - x)), .5, .24, .09, .011)
        rim = top - .1 - z
        height -= .012 * np.exp(-(rim / .02) ** 2) * (x < 9)
        self.put(room, color, rough, height, self.reach(p))

    def lace(self, room, length, color, fleck):
        _, _, w, h = room
        w, h = w * self.fine, h * self.fine
        s, t = np.meshgrid(np.linspace(0, length, w, dtype=np.float32), np.linspace(0, 1, h, dtype=np.float32))
        round_ = .48
        braid = np.abs(np.sin((s + np.abs(np.mod(t * 4, 1) - .5) * .06) * np.pi / .045))
        cloth = np.zeros((h, w, 3), np.float32) + np.float32(color)
        cloth *= (.82 + .2 * braid)[..., None]
        # Two threads of the other colour run along the top, now one, now the other.
        lit = 0
        for at, off in ((.14, 0), (.22, .13), (.3, .26), (.64, .1), (.78, .3)):
            a = np.mod(s / .62 + off + (t - at) * .5, 1)
            lit = np.maximum(lit, ss(.036, .026, np.abs(t - at)) * ss(.0, .02, a) * ss(.27, .25, a) * ss(.2, .5, braid + .3))
        cloth = mix(cloth, fleck, lit)
        self.put(room, cloth, np.full((h, w), .7, np.float32), .006 * braid, (np.float32(length / w), np.float32(round_ / h)))

    def collar(self, room, sheet, span, way):
        _, _, w, h = room
        w, h = w * self.fine, h * self.fine
        s = np.linspace(0, span[-1], h, dtype=np.float32)[:, None]
        d = np.interp(np.linspace(0, len(way) - 1, w), np.arange(len(way)), way).astype(np.float32)[None]
        u = d * np.ones_like(s)
        hole, _, _ = bars(u, s * np.ones_like(d), .075, .5, .055, .62)
        color = np.float32((.135, .135, .145)) * (.65 + .75 * hole)[..., None]
        front = ss(1.15, .95, np.abs(d)) * np.ones_like(s)
        red = ss(.17, .19, s) * ss(1.05, .95, s) * (1 - front)
        color = mix(color, np.float32((.74, .07, .07)) * (.8 + .3 * hole.mean()), red)
        deep = ss(.95, 1.05, s) * np.ones_like(d)
        color = mix(color, (.085, .085, .09), np.maximum(deep, front * ss(.1, .2, s)))
        across = np.linalg.norm(np.diff(sheet[0], axis=0), axis=1).sum() / w
        self.put(room, color, np.full((h, w), .85, np.float32), .008 * hole * (1 - deep), (np.float32(across), np.float32(span[-1] / h)))

    def tongue(self, room):
        _, _, w, h = room
        w, h = w * self.fine, h * self.fine
        u, v = np.meshgrid(np.linspace(0, 4, w, dtype=np.float32), np.linspace(0, 1.8, h, dtype=np.float32))
        grain = cloud(u * 24, v * 24)
        color = np.float32((.12, .12, .127)) * (.8 + .4 * grain)[..., None]
        self.put(room, color, np.full((h, w), .85, np.float32), .008 * grain, (np.float32(4 / w), np.float32(1.8 / h)))

    def flat(self, room, name):
        _, _, w, h = room
        w, h = w * self.fine, h * self.fine
        tone, rough, metal = FLAT[name]
        v, u = np.mgrid[0:h, 0:w].astype(np.float32) / h
        ribs = np.abs(np.sin(u * np.pi * 9)) if 'web' in name else np.ones_like(u)
        color = np.float32(tone) * (.72 + .3 * ribs)[..., None] if 'web' in name else np.zeros((h, w, 3), np.float32) + np.float32(tone)
        self.put(room, color, np.full((h, w), rough, np.float32), .008 * ribs, (np.float32(.4 / w), np.float32(.4 / h)), metal)

    def shade(self, sky, rooms):
        k = self.size // len(sky)
        for x, y, w, h in rooms:
            part = sky[y // k:(y + h + k - 1) // k, x // k:(x + w) // k]
            soft = stretch(part, h, w)
            soft = np.clip(soft, 0, 1)
            self.color[y:y + h, x:x + w] *= (.42 + .58 * soft ** .8)[..., None]

    def finish(self):
        return {k: np.clip(a, 0, 1) for k, a in (('color', self.color), ('orm', self.orm), ('normal', self.normal))}
