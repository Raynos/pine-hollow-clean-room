# Draws one bracken frond (public/assets/tex/fern.webp), 512 x 1024: the stalk enters at the bottom centre, the
# tip is at the top. Pinnae in pairs, each a row of small lobes, longest a third of the way up.
#   python3 -I scripts/gen-fern.py [out.webp]
import math, random, sys
from PIL import Image, ImageDraw

OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/assets/tex/fern.webp'
CW, CH, SS = 512, 1024, 2
W, H = CW * SS, CH * SS
rnd = random.Random(23)


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def px(x, y):   # x across 0..1 (0.5 the stalk), y up 0..1
    return (x * W, (1 - y) * H)


im = Image.new('RGBA', (W, H), (84, 118, 50, 0))
d = ImageDraw.Draw(im)
ASPECT = CH / CW   # one unit of y is this many units of x on the sheet


def lobe(x, y, ang, L, wd, col):
    """A small blunt leaflet from (x, y) along ang (0 = up the sheet), sizes in x units."""
    fx, fy = math.sin(ang), math.cos(ang) / ASPECT
    sx, sy = math.cos(ang), -math.sin(ang) / ASPECT
    prof = [(0.0, 0.35), (0.3, 1.0), (0.65, 0.85), (0.9, 0.45), (1.0, 0.0)]
    pts = [px(x + fx * L * t + sx * wd * w, y + fy * L * t + sy * wd * w) for t, w in prof]
    pts += [px(x + fx * L * t - sx * wd * w, y + fy * L * t - sy * wd * w) for t, w in reversed(prof)]
    d.polygon(pts, fill=col + (255,))


stalk = (70, 78, 40)
pairs = 30
for i in range(pairs):
    t = 0.13 + 0.85 * i / (pairs - 1)
    # the frond's outline: a long triangle, widest low down
    u = (t - 0.13) / 0.85
    reach = 0.47 * (1 - u) ** 0.85 * min(1.0, 0.45 + u * 4.5)
    if reach < 0.012:
        continue
    for sgn in (-1, 1):
        ang = sgn * (1.18 - 0.25 * u + rnd.uniform(-0.05, 0.05))   # pinnae lean toward the tip
        y0 = t + rnd.uniform(-0.004, 0.004)
        L = reach * rnd.uniform(0.9, 1.04)
        shade = rnd.uniform(0.0, 1.0)
        base, tip = mix((46, 84, 30), (70, 112, 40), shade), mix((104, 150, 58), (140, 176, 74), shade)
        n = max(3, int(L / 0.022))
        fx, fy = math.sin(ang), math.cos(ang) / ASPECT
        for k in range(n):
            s = (k + 0.5) / n
            cx, cy = 0.5 + fx * L * s, y0 + fy * L * s
            size = (0.034 * (1 - s) ** 0.6 + 0.008) * (0.6 + 0.4 * min(1.0, L / 0.2))
            col = mix(base, tip, s * 0.7 + 0.3 * rnd.random())
            for side in (-1, 1):
                lobe(cx, cy, ang + side * 1.05, size, size * 0.34, col)
        # the pinna's own rib, and its pointed end
        d.line([px(0.5, y0), px(0.5 + fx * L, y0 + fy * L)], fill=mix(stalk, tip, 0.5) + (255,), width=max(2, int(1.6 * SS)))
        lobe(0.5 + fx * L * 0.94, y0 + fy * L * 0.94, ang, 0.03, 0.008, tip)
# the stalk, thick at the foot
for k in range(40):
    a, b = k / 40, (k + 1) / 40
    d.line([px(0.5, a * 0.985), px(0.5, b * 0.985)], fill=mix(stalk, (96, 124, 52), a) + (255,), width=max(2, int((7 - 5.5 * a) * SS)))
lobe(0.5, 0.975, 0, 0.024, 0.008, (140, 176, 74))
out = im.resize((CW, CH), Image.LANCZOS)
out.save(OUT, 'WEBP', quality=92, method=6, exact=True)
h = out.getchannel('A').histogram()
print('wrote', OUT, out.size, 'cover %.2f' % (sum(h[128:]) / float(CW * CH)))
