"""
The shape of Jan's boot, a right La Sportiva Aequilibrium ST GTX, modelled from measurements taken off side, top, front
and sole views. Used by boot.py. X runs from heel to toe, Y to the outer side, Z up; one unit is about 3 cm.
"""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def line(points, x):
    p = np.asarray(points, float)
    return np.interp(x, p[:, 0], p[:, 1])


def spline(x, y, q):
    """Runs smoothly through the points and never overshoots them."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    h, d = np.diff(x), np.diff(y) / np.diff(x)
    m = np.zeros_like(y)
    same = d[:-1] * d[1:] > 0
    w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
    m[1:-1][same] = ((w1 + w2)[same]) / (w1[same] / d[:-1][same] + w2[same] / d[1:][same])
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(x, q) - 1, 0, len(h) - 1)
    t = (q - x[i]) / h[i]
    return (y[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h[i] * t * (1 - t) ** 2
            + y[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h[i] * t * t * (t - 1))


def soften(a, sigma, wrap=False):
    r = int(sigma * 3) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    return np.convolve(np.pad(a, r, mode='wrap' if wrap else 'edge'), k, 'valid')


def to_line(x, z, points):
    """Distance to a chain of straight lines."""
    best = np.full(np.shape(x), 1e9, np.float32)
    for (ax, az), (bx, bz) in zip(points[:-1], points[1:]):
        dx, dz = bx - ax, bz - az
        t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-12), 0, 1)
        best = np.minimum(best, np.hypot(x - ax - t * dx, z - az - t * dz))
    return best


def inside(x, z, points):
    """Distance to the edge of an area, positive inside it."""
    odd = np.zeros(np.shape(x), bool)
    ring = list(points) + [points[0]]
    for (ax, az), (bx, bz) in zip(ring[:-1], ring[1:]):
        if az != bz:
            odd ^= ((az > z) != (bz > z)) & (x < (bx - ax) * (z - az) / (bz - az) + ax)
    d = to_line(x, z, ring)
    return np.where(odd, d, -d)


def unit(a):
    return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-12)


def normals(p, flip=1):
    return unit(np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))) * flip


# ---- Measured lines, all (X, Z) unless said otherwise

OUTER = [(0, .1), (.08, .58), (.39, 1.09), (.9, 1.29), (1.4, 1.34), (2.44, 1.37), (3.47, 1.37), (4.5, 1.42), (5, 1.49),
         (5.5, 1.6), (6, 1.7), (6.55, 1.76), (7.07, 1.75), (7.58, 1.67), (8.1, 1.56), (8.6, 1.43), (9.1, 1.26), (9.5, 1.06),
         (9.8, .8), (10, .5), (10.1, .25), (10.13, 0)]
INNER = [(0, .1), (.08, -.34), (.39, -.94), (.9, -1.24), (1.4, -1.36), (2.44, -1.37), (3.47, -1.22), (4.2, -1.13),
         (5, -1.21), (5.5, -1.34), (6, -1.52), (6.55, -1.68), (7.07, -1.75), (7.58, -1.77), (8.1, -1.74), (8.6, -1.64),
         (9.1, -1.47), (9.5, -1.24), (9.8, -.95), (10, -.61), (10.1, -.31), (10.13, 0)]
# Upper edge of the rubber, outer and inner side.
EDGE = {
    1: [(0, 2.3), (.16, 2.47), (.42, 2.5), (.84, 2.13), (1.28, 1.76), (1.65, 1.62), (2.4, 1.47), (3.15, 1.27), (3.65, 1.12),
        (4.4, .95), (5.6, .84), (6.2, 1.1), (6.47, 1.32), (6.88, 1.66), (7.25, 1.93), (7.75, 2.02), (8.4, 2.11), (8.8, 2.2),
        (9.05, 2.36), (9.14, 2.6), (9.2, 9)],
    -1: [(0, 2.3), (.16, 2.47), (.32, 2.53), (.7, 2.32), (1.44, 1.82), (2.2, 1.5), (2.94, 1.32), (3.7, 1.24), (5, 1),
         (5.8, .86), (6.05, 1.1), (6.3, 1.44), (6.55, 1.75), (6.9, 1.93), (8.05, 2), (8.7, 2.08), (9, 2.3), (9.14, 2.6), (9.2, 9)],
}
# Where the colour ends and the black sole begins.
COLOUR = {
    1: [(0, 1.02), (.28, .92), (.49, .53), (.65, .5), (.94, .58), (1.09, .9), (1.46, .9), (1.78, .63), (2.03, .51),
        (2.28, .63), (2.53, .95), (2.9, 1), (3.3, 1.0), (3.78, .95), (4.15, .8), (4.65, .57), (4.96, .53), (5.34, .56),
        (5.84, .64), (6.1, .64), (6.34, .53), (6.6, .38), (6.9, .41), (7.06, .57), (7.4, .63), (7.56, .45), (7.75, .5),
        (7.94, .66), (8.2, .63), (8.4, .53), (8.56, .76), (8.8, .78), (8.94, .95), (9.1, 1), (9.6, 1.08), (10.13, 1.2)],
    -1: [(0, 1.02), (.2, .85), (.4, .52), (.57, .5), (.85, .54), (1, .82), (1.56, .88), (1.8, .63), (2.1, .5), (2.6, .57),
         (2.9, .88), (3.2, 1.02), (3.8, .98), (4.3, .7), (4.55, .66), (4.9, .74), (5.1, .7), (5.4, .5), (5.8, .58), (6.2, .5),
         (6.35, .33), (7, .33), (7.3, .5), (7.75, .48), (8, .32), (8.25, .6), (8.5, .6), (8.7, .6), (8.94, .85), (9.4, 1),
         (10.13, 1.2)],
}
# The lower edge of the black sole, with its lugs.
GROUND = {
    1: [(0, .74), (.1, .5), (.21, .16), (.46, 0), (.96, 0), (1.09, .25), (1.2, .42), (1.46, .42), (1.6, .25), (1.9, 0), (2.9, 0),
        (3.03, .33), (3.2, .6), (3.34, .74), (3.78, .78), (4.15, .58), (4.46, .36), (4.7, .22), (4.96, .22), (5.2, .4),
        (5.36, .4), (5.6, .14), (5.84, .14), (6.05, .3), (6.2, .3), (6.4, .02), (6.95, 0), (7.05, .24), (7.2, .24), (7.3, .02),
        (7.6, .04), (7.72, .27), (7.86, .27), (7.97, .1), (8.25, .16), (8.36, .38), (8.5, .4), (8.6, .27), (8.95, .42),
        (9.02, .56), (9.12, .57), (9.2, .5), (9.6, .69), (10, .86), (10.13, .93)],
    -1: [(0, .74), (.1, .5), (.25, .2), (.5, .02), (1.1, .02), (1.22, .38), (1.6, .38), (1.75, .3), (2, .02), (2.95, .02), (3.05, .6),
         (3.2, .82), (3.8, .82), (4.1, .56), (4.4, .4), (4.75, .3), (5, .32), (5.15, .45), (5.35, .4), (5.5, .16), (5.9, .1), (6.05, .3),
         (6.2, .3), (6.35, 0), (6.9, 0), (7, .24), (7.15, .24), (7.3, 0), (7.65, .02), (7.75, .25), (7.9, .25), (8, .1), (8.3, .18),
         (8.4, .38), (8.55, .4), (8.65, .27), (9, .43), (9.08, .57), (9.16, .57), (9.24, .5), (9.6, .69), (10, .86), (10.13, .93)],
}
PLATE = [(0, .85), (.4, .72), (3, .75), (3.4, .95), (3.9, .95), (4.6, .62), (6, .45), (7.6, .42), (8.4, .52), (9.2, .74), (10.13, 1.05)]
LEVEL = [(0, 0), (7.4, .02), (8.1, .13), (9, .43), (9.6, .69), (10.13, .93)]
TOP = [(9.0, 2.4), (9.3, 2.33), (9.6, 2.17), (9.8, 1.97), (9.92, 1.7), (9.98, 1.35)]

PAD = [(2.44, 7.4), (2.52, 6.44), (1.97, 5.9), (1.06, 5.2), (.5, 4.72), (-.5, 4.7), (-.5, 7.6)]
ANKLE = {
    1: [(1.02, 4.04), (1.5, 4.47), (2.23, 4.91), (2.88, 5.06), (3.2, 4.92), (3.6, 4.7), (4.1, 4.72), (4.6, 4.75), (4.6, 4.1),
        (4.05, 3.92), (3.6, 3.7), (2.6, 3.45), (1.64, 3.3), (1.3, 3.55)],
    -1: [(1.28, 3.45), (1.33, 4.0), (1.86, 4.74), (3.4, 5.1), (4.0, 5.05), (4.6, 4.9), (4.6, 4.1), (3.95, 3.7), (3.5, 3.42)],
}
SHIELD = [(1.5, 3.66), (1.55, 3.97), (2.0, 4.56), (3.44, 4.9), (3.86, 4.82), (3.42, 4.36), (4.3, 4.16), (4.18, 3.95), (3.42, 3.62)]
RIVETS = {1: [((3.98, 3.45), (4.27, 3.71)), ((3.47, 5.12), (3.83, 5.19)), ((3.09, 6.2), (3.4, 6.3))],
          -1: [((4.2, 3.35), (4.45, 3.62)), ((3.88, 4.98), (4.2, 5.12)), ((3.46, 6.1), (3.74, 6.24))]}


# ---- The upper: slices that turn from upright at the toe to level at the collar

def upper(rows=520, half=300):
    plan = lambda x: (line(OUTER, x), line(INNER, x))
    keys = []
    for i, x in enumerate([9.93, 9.86, 9.72, 9.5, 9.2, 8.8, 8.3, 7.7]):
        out, inn = plan(x)
        z = spline([p[0] for p in TOP], [p[1] for p in TOP], np.array([x]))[0] if x >= 9 else line([(7.1, 2.95), (8, 2.62), (9, 2.4)], x)
        keys.append((x, z, x - .05 * i, .72, (out + inn) / 2, (out - inn) / 2 - .1, 2.25, 4, .74))
    # front X Z, back X Z, middle Y, half width, roundness front and back, place of the greatest width
    keys += [(7.1, 2.95, 6.6, .6, 0, 1.6, 2.2, 3.8, .72), (6.34, 3.34, 5.2, .55, .06, 1.42, 2.1, 3.4, .68),
             (5.65, 3.72, 3.6, .55, .07, 1.3, 2.05, 3, .62), (5.12, 4.12, 1.8, .7, .03, 1.3, 2.05, 2.7, .58),
             (4.8, 4.52, .5, 1.1, 0, 1.28, 2.1, 2.4, .55), (4.62, 4.9, .18, 1.9, 0, 1.27, 2.15, 2.25, .54),
             (4.46, 5.24, .28, 2.75, 0, 1.25, 2.2, 2.2, .52), (4.3, 5.6, .5, 3.55, 0, 1.26, 2.25, 2.2, .5),
             (4.14, 5.92, .58, 4.4, 0, 1.3, 2.3, 2.25, .5), (3.95, 6.22, .66, 5.2, 0, 1.35, 2.35, 2.3, .5),
             (3.62, 6.62, 1.02, 6.2, 0, 1.36, 2.35, 2.35, .5)]
    keys = np.array(keys)
    k = np.arange(len(keys), dtype=float)
    t = np.linspace(0, k[-1], 420)
    fx, fz, bx, bz, my, hw, nf, nb, qm = [soften(spline(k, c, t), 5) if j > 0 else spline(k, c, t) for j, c in enumerate(keys.T)]
    a = np.linspace(0, np.pi, 500)
    c, s = np.abs(np.cos(a)), np.sin(a).clip(0)
    front = a < np.pi / 2
    parts = {}
    for side in (1, -1):
        p = np.zeros((len(t), len(a), 3))
        for r in range(len(t)):
            n = np.where(front, nf[r], nb[r])
            q = np.where(front, qm[r] * (1 - c ** (2 / n)), qm[r] + (1 - qm[r]) * c ** (2 / n))
            arch = .34 * ss(k[-1] - 2.6, k[-1], t[r]) * np.sin(np.pi * q ** .85)
            p[r] = np.stack([fx[r] + (bx[r] - fx[r]) * q, my[r] + side * hw[r] * s ** (2 / n), fz[r] + (bz[r] - fz[r]) * q + arch], -1)
        parts[side] = p
    whole = np.concatenate([parts[-1][:, :0:-1], parts[1]], 1)

    # The part under the rubber is left out, so no texture is spent on it.
    cut = {}
    for side in (1, -1):
        p = parts[side]
        arc = np.concatenate([np.zeros((len(t), 1)), np.cumsum(np.linalg.norm(np.diff(p, axis=1), axis=2), 1)], 1)
        under = p[..., 2] < line(EDGE[side], p[..., 0]) - .2
        first = np.where(under.any(1), under.argmax(1), len(a) - 1)
        reach = np.maximum.accumulate(arc[np.arange(len(t)), first] * (t < 9.5)) * (t < 9.5) + arc[np.arange(len(t)), first] * (t >= 9.5)
        cut[side] = (p, arc, np.minimum(soften(reach, 3), arc[:, -1]))
    start = int(np.argmax(np.minimum(cut[1][2], cut[-1][2]) > .12))
    grid, way = [], []
    for r in range(start, len(t)):
        row, d = [], []
        for side in (-1, 1):
            p, arc, reach = cut[side]
            at = np.linspace(0, reach[r], half + 1)
            q = np.stack([np.interp(at, arc[r], p[r, :, j]) for j in range(3)], -1)
            row.append(q[::-1] if side < 0 else q[1:])
            d.append(-at[::-1] if side < 0 else at[1:])
        grid.append(np.concatenate(row))
        way.append(np.concatenate(d))
    grid, way = np.array(grid), np.array(way)
    step = np.linalg.norm(np.diff(grid, axis=0), axis=2).mean(1)
    along = np.concatenate([[0], np.cumsum(step)])
    at = np.linspace(0, along[-1], rows)
    pick = lambda g: np.stack([[np.interp(at, along, g[:, i, j]) for j in range(g.shape[2])] for i in range(g.shape[1])]).transpose(2, 0, 1)
    p, d = pick(grid), pick(way[..., None])[..., 0]
    return whole, p, d


def gap(x):
    """Half the width of the opening the laces close, by the X of its middle line."""
    return line([(3.5, .78), (4.5, .74), (5.6, .7), (7, .6), (7.8, .5), (8.2, .42), (8.4, .32), (8.5, .2), (8.54, 0), (12, -.3)], x)


def folds(p, d):
    """How far the cloth stands out from the slices."""
    x, z = p[..., 0], p[..., 2]
    mid = p[:, p.shape[1] // 2]
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))])[:, None]
    g = gap(mid[:, 0])[:, None]
    near = np.abs(d) - g
    h = .075 * ss(-.05, .06, near) + .03 * np.exp(-((near - .11) / .09) ** 2) * (g > .1)
    soft = ss(.02, .3, -near)
    h += soft * (.03 + .055 * np.abs(np.sin(along * np.pi / .92)) ** .8)
    for side in (1, -1):
        on = (d * side > 0) & (near > 0)
        pad = inside(x, z, PAD)
        foam = inside(x, z, ANKLE[side])
        h += on * (.085 * ss(0, .28, pad) - .035 * np.exp(-(pad / .05) ** 2))
        if side > 0:
            crease = [(1.75, 3.95), (2.35, 4.12), (2.9, 4.42), (3.5, 4.62), (4.3, 4.6)]
            bulge = .1 * ss(0, .35, foam) - .075 * np.exp(-(to_line(x, z, crease) / .1) ** 2) * ss(0, .2, foam)
        else:
            bulge = .1 * ss(0, .2, foam) - .05 * ss(-.04, .06, inside(x, z, SHIELD))
        h += on * (bulge - .03 * np.exp(-(foam / .05) ** 2))
    # Worn cloth is never quite even.
    h += .014 * np.sin(x * 2.1 + z * 1.3 + 1) * np.sin(z * 2.9 - x * .8) * ss(0, .4, np.abs(d))
    bend = to_line(x, z, [(5.6, 2.5), (4.6, 2.9), (3.4, 2.95)])
    h += .02 * np.sin((x * .75 + z * .66) * 5.2) * np.exp(-(bend / .7) ** 2) * ss(0, .3, near)
    # The cloth goes in under the rubber.
    low = np.where(d > 0, line(EDGE[1], x), line(EDGE[-1], x))
    return h * ss(-.02, .4, np.where(x < 9.1, z - low, 0))


# ---- The rubber round the foot

def outline(n=1600):
    p = np.array(OUTER[1:] + INNER[::-1][1:-1], float)
    p = np.concatenate([p[-3:], p, p[:3]])
    k = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** .5)])
    q = np.linspace(0, k[-1], n * 2)
    m = np.gradient(p, k, axis=0)
    i = np.clip(np.searchsorted(k, q) - 1, 0, len(k) - 2)
    h = (k[i + 1] - k[i])[:, None]
    f = ((q - k[i]) / h[:, 0])[:, None]
    c = (p[i] * (1 + 2 * f) * (1 - f) ** 2 + m[i] * h * f * (1 - f) ** 2 + p[i + 1] * f * f * (3 - 2 * f) + m[i + 1] * h * f * f * (f - 1))
    # Once round, from the middle of the heel.
    turn = np.unwrap(np.arctan2(c[:, 1], c[:, 0] - 5))
    first = int(np.argmin(np.where(np.arange(len(c)) < n, c[:, 0], 99)))
    last = first + int(np.argmin(np.abs(np.abs(turn[first:] - turn[first]) - 2 * np.pi)))
    c = c[first:last + 1]
    c[-1] = c[0]
    arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    q = np.linspace(0, arc[-1], n + 1)
    c = np.stack([soften(np.interp(q, arc, c[:, j])[:-1], 14, True) for j in range(2)], -1)
    c = np.concatenate([c, c[:1]])
    way = np.gradient(np.concatenate([c[-2:-1], c, c[1:2]]), axis=0)[1:-1]
    out = unit(np.stack([way[:, 1], -way[:, 0]], -1))
    if (out[:, 0] * (c[:, 0] - 5)).sum() < 0:
        out = -out
    return c, out


def columns():
    """Places round the foot: even ones, and one at every corner of the lugs."""
    c, _ = outline()
    n = len(c) - 1
    toe = int(np.argmax(c[:, 0]))
    marks = set(np.linspace(0, n, 150))
    for side, (a, b) in ((1, (0, toe)), (-1, (toe, n))):
        xs = c[a:b + 1, 0]
        order = np.argsort(xs, kind='stable')
        for x in {q[0] for q in COLOUR[side] + GROUND[side] if .15 < q[0] < 9.9}:
            marks.add(a + float(np.interp(x, xs[order], order)))
    kept = []
    for m in sorted(marks):
        if not kept or m - kept[-1] > 2.2:
            kept.append(m)
    kept[-1] = float(n)
    return np.array(kept), toe


def ring(cols):
    c, out = outline()
    i = np.arange(len(c))
    at = lambda v: np.stack([np.interp(cols, i, v[:, j]) for j in range(2)], -1)
    toe = int(np.argmax(c[:, 0]))
    return at(c), unit(at(out)), np.where(cols <= toe, 1, -1)


def ridges(x, z, side):
    """The facets of the red heel and the shelf along the yellow rand."""
    keel = [(-.2, 1.3), (.2, 1.26), (.84, 1.13), (1.2, 1.33), (1.45, 1.46)]
    low = line([(0, 1.28), (.84, 1.13), (1.25, 1.36), (1.62, 1.56), (2.6, 1.3)], x)
    h = .045 * np.exp(-(to_line(x, z, keel) / .09) ** 2) * ss(1.6, 1.1, x)
    h += .05 * ss(.1, -.12, z - low) * ss(1.9, .5, x)
    h -= .045 * np.exp(-(to_line(x, z, [(1.5, 1.42), (2.1, .78)]) / .1) ** 2)
    # The scallops swell towards each lug.
    h += .05 * ss(.95, .55, z) * (x < 9)
    shelf = line([(5, .8), (6.5, .92), (8, 1.05), (9.2, 1.25), (10.2, 1.42)], x)
    h += .035 * ss(.05, -.05, z - shelf) * ss(6, 6.8, x)
    return h


def wall(whole, cols, rows=26):
    """Hugs the upper above and the sole below. The last rows roll in to the cloth."""
    # The tip is closed, or the rays would leave through it.
    tip = whole[0].mean(0)
    whole = np.concatenate([[tip + (whole[0] - tip) * f + [.05 * (1 - f * f), 0, 0] for f in (0, .4, .75)], whole])
    ny, nx = whole.shape[:2]
    quads = [(r * nx + i, r * nx + i + 1, (r + 1) * nx + i + 1, (r + 1) * nx + i) for r in range(ny - 1) for i in range(nx - 1)]
    tree = BVHTree.FromPolygons([Vector(v) for v in whole.reshape(-1, 3)], quads)
    base, out, sides = ring(cols)
    waist, grid = 1.25, []
    for o, n, side in zip(base, out, sides):
        x = o[0]
        top, low = line(EDGE[side], x), line(COLOUR[side], x)
        n3 = np.array([n[0], n[1], 0])

        def hit(z, lift=0.0):
            # From farther back at the toe, so that the rays also reach the top of its cap.
            start = np.array([o[0], o[1], z]) - n3 * (.75 + 1.25 * ss(.35, .9, n[0]))
            way = n3 * np.cos(lift) + np.array([0, 0, np.sin(lift)])
            found = tree.ray_cast(Vector(start), Vector(way))
            return np.array(found[0]) if found[0] is not None else None

        path = []
        for z in np.linspace(low, min(waist, max(top, low + .1)), 14):
            p = hit(max(z, .8))
            foot = np.array([o[0], o[1], z])
            p = foot if p is None else p + n3 * .07
            p[2] = z
            span = min(waist, top) - .02
            path.append(p + (foot - p) * ss(span, span - .32, z))
        if top > waist:
            for lift in np.radians(np.arange(1.5, 89, 1.5)):
                p = hit(waist, lift)
                if p is None:
                    break
                n_up = n3 * np.cos(lift) + np.array([0, 0, np.sin(lift)])
                q = p + n_up * .07
                if q[2] > line(EDGE[side], q[0]):
                    a = path[-1]
                    over = lambda f: (a + (q - a) * f)[2] - line(EDGE[side], (a + (q - a) * f)[0])
                    f = next((f for f in np.linspace(0, 1, 41) if over(f) > 0), 1)
                    path.append(a + (q - a) * f)
                    break
                path.append(q)
        path = np.array(path)
        arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        at = np.linspace(0, arc[-1], rows)
        grid.append(np.stack([np.interp(at, arc, path[:, j]) for j in range(3)], -1))
    grid = np.array(grid).transpose(1, 0, 2)
    for j in (0, 1, 2):
        upper_rows = grid[..., j]
        for r in range(rows):
            smooth = soften(upper_rows[r, :-1], 1.2, True)
            f = ss(0, 8, r)
            upper_rows[r, :-1] += (smooth - upper_rows[r, :-1]) * f
            upper_rows[r, -1] = upper_rows[r, 0]
    n = normals(grid)
    if (n[..., :2] * out[None]).sum() < 0:
        n = -n
    sides = np.broadcast_to(sides, grid.shape[:2])
    lift = ridges(grid[..., 0], grid[..., 2], sides) * ss(rows - 1, rows - 5, np.arange(rows))[:, None]
    grid = grid + n * lift[..., None]
    inner = grid[-1] - n[-1] * .11 + (grid[-1] - grid[-3]) * .25
    rolled = grid[-1] - n[-1] * .035 + (grid[-1] - grid[-3]) * .3
    return np.concatenate([grid, rolled[None], inner[None]]), out


def outsole(cols, body):
    """Black rubber: a lip under the colour, the lugs along the edge, and the hollow between them."""
    base, out, sides = ring(cols)
    low = np.array([line(COLOUR[s], o[0]) for o, s in zip(base, sides)])
    ground = np.array([min(line(GROUND[s], o[0]), l - .12) for o, s, l in zip(base, sides, low)])
    plate = np.maximum(line(PLATE, base[:, 0]), ground)
    edge = body[0, :, :2]
    rows = []
    for off, z in ((-.05, low + .05), (.012, low - .012), (.03, low - .05), (.045, ground + .03), (.02, ground), (-.55, ground), (-.85, ground + .02), (-.98, plate)):
        rows.append(np.column_stack([edge + out * off, z]))
    middle = rows[-1].copy()
    middle[:, 1] = 0
    middle[:, 0] = np.clip(middle[:, 0], 1.1, 8.9)
    middle[:, 2] = line(PLATE, middle[:, 0])
    rows.append(middle)
    return np.array(rows)


# Blocks under the middle of the foot, as (X, Y) outlines.
BLOCKS = [
    [(.75, -.3), (1.5, -.45), (1.35, .5), (.7, .35)], [(2.05, -.5), (2.85, -.2), (2.75, .15), (2, .1)],
    [(5.0, -.35), (5.45, -.5), (5.7, -.1), (5.2, .1)], [(5.1, .3), (5.6, .2), (5.8, .65), (5.35, .75)],
    [(5.95, -.75), (6.4, -.85), (6.75, -.35), (6.2, -.3)], [(6.1, 0), (6.6, -.1), (6.85, .4), (6.3, .5)],
    [(6.95, -.75), (7.4, -.8), (7.6, -.3), (7.15, -.25)], [(7.05, .1), (7.5, 0), (7.6, .5), (7.2, .6)],
    [(7.85, -.6), (8.3, -.65), (8.4, -.1), (7.95, -.1)], [(7.9, .15), (8.3, .1), (8.3, .5), (7.95, .55)],
    [(8.65, -.5), (9.05, -.45), (9.1, .2), (8.7, .3)],
]


class Skin:
    """Finds places on the finished upper."""

    def __init__(self, p, d, n):
        self.p, self.d, self.n = p, d, n
        self.mid = p[:, p.shape[1] // 2]

    def spot(self, side, x, z):
        """Row and way from the middle line of the point at X, Z on one side."""
        far = np.hypot(self.p[..., 0] - x, self.p[..., 2] - z) + 9 * (self.d * side < .15)
        r, c = np.unravel_index(np.argmin(far), far.shape)
        return r, self.d[r, c]

    def at(self, r, d):
        r = float(np.clip(r, 0, len(self.p) - 1.001))
        i, f = int(r), r - int(r)
        out = []
        for g in (self.p, self.n):
            rows = [[np.interp(d, self.d[k], g[k, :, j]) for j in range(3)] for k in (i, i + 1)]
            out.append(np.array(rows[0]) * (1 - f) + np.array(rows[1]) * f)
        return out[0], unit(out[1])
