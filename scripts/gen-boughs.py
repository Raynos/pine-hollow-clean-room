# Redraws two cells of the foliage atlas (public/assets/tex/boughs.webp) and writes it at 2048:
#   the pine cell (top right): needle tufts on a branching twig, sky between the tufts
#   the birch cell (bottom left): a hanging spray of small leaves on thin twigs, sky between them
# The spruce cell and the two drapes are kept as they are (resampled). Cell layout: CELL in src/world/treegen.ts.
#   python3 -I scripts/gen-boughs.py [in.webp] [out.webp]
import math, random, sys
from PIL import Image, ImageDraw

SRC = sys.argv[1] if len(sys.argv) > 1 else 'public/assets/tex/boughs.webp'
OUT = sys.argv[2] if len(sys.argv) > 2 else SRC
CELL, SS = 1024, 2
W = CELL * SS


def px(x, y):
    return (x * W, (1 - y) * W)


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def poisson(rnd, inside, dmin, tries=6000):
    pts = []
    for _ in range(tries):
        p = (rnd.random(), rnd.random())
        if inside(*p) and all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > dmin * dmin for q in pts):
            pts.append(p)
    return pts


def branch(rnd, root, tips):
    """Joins every tip to the nearest node that is nearer the root: (parent index) per node, nodes[0] = root."""
    nodes, parent = [root], [-1]
    for p in sorted(tips, key=lambda p: (p[0] - root[0]) ** 2 + (p[1] - root[1]) ** 2):
        dp = math.hypot(p[0] - root[0], p[1] - root[1])
        best, bd = 0, 9.0
        for i, q in enumerate(nodes):
            if math.hypot(q[0] - root[0], q[1] - root[1]) > dp - 0.02:
                continue
            d = math.hypot(p[0] - q[0], p[1] - q[1])
            if d < bd:
                best, bd = i, d
        nodes.append(p)
        parent.append(best)
    kids = [0] * len(nodes)
    for i in range(len(nodes) - 1, 0, -1):
        kids[parent[i]] += kids[i] + 1
    return nodes, parent, kids


def pine_cell(seed):
    rnd = random.Random(seed)
    im = Image.new('RGBA', (W, W), (72, 92, 52, 0))
    d = ImageDraw.Draw(im)
    # masses of tufts with sky between the masses: wide at the shoulders, domed on top
    def inside(x, y):
        u, v = (x - 0.5) / 0.34, (y - 0.61) / 0.26
        return u * u + v * v < 1 and y > 0.36 + 0.08 * abs(u)
    clumps = poisson(rnd, inside, 0.15)
    root = (0.5, 0.27)
    nodes, parent, kids = branch(rnd, root, clumps)
    wood = lambda: mix((74, 58, 44), (104, 84, 62), rnd.random())
    d.line([px(0.5, -0.01), px(*root)], fill=wood() + (255,), width=int(10 * SS))
    for i in range(1, len(nodes)):
        p, q = nodes[parent[i]], nodes[i]
        m = ((p[0] + q[0]) / 2 + rnd.uniform(-0.012, 0.012), (p[1] + q[1]) / 2 - 0.014)
        w = max(2, int((2.4 + 1.6 * math.sqrt(kids[i])) * SS))
        d.line([px(*p), px(*m), px(*q)], fill=wood() + (255,), width=w, joint='curve')
    strokes = []
    for i in range(1, len(nodes)):
        cx, cy = nodes[i]
        R = rnd.uniform(0.088, 0.118)
        tufts = poisson(rnd, lambda x, y: (x - cx) ** 2 + ((y - cy) * 1.25) ** 2 < R * R, 0.031, 3000)
        shade = 0.72 + 0.3 * (cy - 0.36) / 0.5 + rnd.uniform(-0.08, 0.08)   # the low masses sit in the shade of the high ones
        for tx, ty in tufts:
            strokes.append((0.0, 'twig', ((cx, cy - 0.01), (tx, ty)), 1.0))
            out = math.atan2(tx - cx, ty - cy + 0.03)
            up = shade * (0.8 + 0.3 * (ty - cy + R) / (2 * R))   # and a mass is lit on its top
            for k in range(64):
                na = out * 0.4 + rnd.uniform(-2.9, 2.9)
                nl = rnd.uniform(0.024, 0.046) * (1.0 - 0.3 * abs(math.sin((na - out * 0.4) / 2)) ** 2)
                lit = (rnd.random() * 0.5 + 0.5 * (0.5 + 0.5 * math.cos(na - 0.4))) * up
                strokes.append((lit, 'needle', ((tx, ty), (tx + math.sin(na) * nl, ty + math.cos(na) * nl)), 1.0))
    strokes.sort(key=lambda s: s[0])
    for lit, kind, (p, q), _ in strokes:
        if kind == 'twig':
            d.line([px(*p), px(*q)], fill=wood() + (255,), width=int(1.6 * SS))
        else:
            col = mix((36, 56, 36), (156, 176, 98), min(1.0, lit) ** 1.2)
            d.line([px(*p), px(*q)], fill=col + (255,), width=max(2, int(round((1.6 + 0.8 * rnd.random()) * SS))))
    return im.resize((CELL, CELL), Image.LANCZOS)


def leaf(d, rnd, x, y, ang, L, c):
    """An ovate leaf with a drawn-out tip, its stalk end at (x, y), pointing along ang."""
    wd = L * rnd.uniform(0.3, 0.4)
    fx, fy = math.sin(ang), math.cos(ang)
    sx, sy = fy, -fx
    prof = [(0.0, 0.0), (0.12, 0.62), (0.3, 1.0), (0.5, 0.86), (0.72, 0.5), (0.9, 0.18), (1.0, 0.0)]
    left = [px(x + fx * L * t + sx * wd * w, y + fy * L * t + sy * wd * w) for t, w in prof]
    right = [px(x + fx * L * t - sx * wd * w, y + fy * L * t - sy * wd * w) for t, w in reversed(prof)]
    mid = [px(x + fx * L * t, y + fy * L * t) for t, _ in prof]
    d.polygon(left + list(reversed(mid)), fill=c + (255,))
    d.polygon(list(mid) + right, fill=mix(c, (30, 50, 16), 0.2) + (255,))
    d.line([px(x, y), px(x + fx * L * 0.95, y + fy * L * 0.95)], fill=mix(c, (210, 220, 150), 0.35) + (255,), width=max(1, SS))


def birch_cell(seed):
    rnd = random.Random(seed)
    im = Image.new('RGBA', (W, W), (104, 132, 52, 0))
    d = ImageDraw.Draw(im)
    wood = (66, 50, 40, 255)
    # bunches of leaves on hanging twigs, sky between the bunches (in the cell the spray hangs upward)
    def inside(x, y):
        u, v = (x - 0.5) / 0.36, (y - 0.55) / 0.36
        return u * u + v * v < 1 and y > 0.2 + 0.25 * abs(u)
    bunches = poisson(rnd, inside, 0.138)
    hub = (0.5, 0.04)
    nodes, parent, kids = branch(rnd, hub, bunches)
    d.line([px(0.5, -0.01), px(*hub)], fill=wood, width=int(5 * SS))
    leaves = []
    for i in range(1, len(nodes)):
        p, q = nodes[parent[i]], nodes[i]
        m = ((p[0] + q[0]) / 2 + (q[1] - p[1]) * rnd.uniform(-0.12, 0.12), (p[1] + q[1]) / 2 + 0.01)
        d.line([px(*p), px(*m), px(*q)], fill=wood, width=max(2, int((1.2 + 0.7 * math.sqrt(kids[i])) * SS)), joint='curve')
        for k in range(3):   # a stray leaf or two on the way
            t = rnd.uniform(0.3, 0.9)
            leaves.append((rnd.random() * 0.6, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, rnd.uniform(-1.2, 1.2), rnd.uniform(0.024, 0.034)))
        cx, cy = q
        R = rnd.uniform(0.08, 0.108)
        shade = 0.7 + 0.3 * rnd.random()
        for k in range(int(78 * (R / 0.08) ** 2)):
            r, an = R * math.sqrt(rnd.random()) , rnd.uniform(0, 6.283)
            lx, ly = cx + math.sin(an) * r, cy + math.cos(an) * r * 1.25
            lit = (0.25 + 0.75 * rnd.random()) * shade * (0.75 + 0.35 * (R - (ly - cy)) / (2 * R))
            leaves.append((lit, lx, ly, rnd.uniform(-0.75, 0.75), rnd.uniform(0.024, 0.036)))
    leaves.sort(key=lambda l: l[0])
    for lit, x, y, la, L in leaves:
        col = mix((50, 82, 28), (156, 182, 70), min(1.0, lit) ** 1.1)
        if rnd.random() < 0.07:
            col = mix(col, (200, 188, 72), 0.6)   # a few gone yellow
        leaf(d, rnd, x, y - L * 0.4, la, L, col)
    return im.resize((CELL, CELL), Image.LANCZOS)


atlas = Image.open(SRC).convert('RGBA')
if atlas.size != (CELL * 2, CELL * 2):
    atlas = atlas.resize((CELL * 2, CELL * 2), Image.LANCZOS)
atlas.paste(pine_cell(11), (CELL, 0))
atlas.paste(birch_cell(5), (0, CELL))
atlas.save(OUT, 'WEBP', quality=90, method=6, exact=True)
a = atlas.getchannel('A')
for name, box in (('pine', (CELL, 0, CELL * 2, CELL)), ('birch', (0, CELL, CELL, CELL * 2))):
    h = a.crop(box).histogram()
    print(name, 'cover %.2f' % (sum(h[128:]) / float(CELL * CELL)))
