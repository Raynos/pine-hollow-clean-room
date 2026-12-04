# Draws the grass atlas (public/assets/tex/grass.webp): four tufts, 2 x 2, each rooted on the bottom edge of
# its cell (the card's foot). Blades are tapered curves, dark and crowded at the root, pale at the tip.
#   python3 -I scripts/gen-grass.py [out.webp]
import math, random, sys
from PIL import Image, ImageDraw

OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/assets/tex/grass.webp'
CW, CH, SS = 512, 256, 3


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def tuft(seed, blades, tall, spread, dry, seeds):
    rnd = random.Random(seed)
    W, H = CW * SS, CH * SS
    im = Image.new('RGBA', (W, H), (96, 118, 56, 0))
    d = ImageDraw.Draw(im)
    items = []
    for i in range(blades):
        depth = rnd.random()
        x0 = 0.5 + (rnd.random() + rnd.random() - 1) * spread * 0.5
        h = tall * (0.35 + 0.65 * rnd.random() ** 0.8) * (0.7 + 0.3 * depth)
        lean = (x0 - 0.5) * rnd.uniform(0.4, 1.3) + rnd.uniform(-0.1, 0.1)
        lean = max(0.04 - x0, min(0.96 - x0, lean))   # the tip stays inside the cell
        items.append((depth, x0, h, lean, rnd.uniform(0.0032, 0.0062), rnd.random() < dry, rnd.random()))
    items.sort(key=lambda b: b[0])
    for depth, x0, h, lean, w0, isdry, r in items:
        n = 9
        left, right = [], []
        for k in range(n + 1):
            t = k / n
            # the blade bends over more the higher it goes
            x = x0 + lean * t * t * (0.55 + 0.45 * t)
            y = h * (t - 0.16 * t * t * abs(lean) * 3)
            w = w0 * (1 - t) ** 0.7 + 0.0009
            left.append(((x - w) * W, (1 - y) * H)); right.append(((x + w) * W, (1 - y) * H))
        base = mix((40, 62, 26), (72, 100, 40), depth)
        tip = mix((112, 150, 58), (168, 190, 86), depth * 0.6 + 0.4 * r)
        if isdry:
            base, tip = mix(base, (120, 110, 60), 0.5), mix((170, 160, 96), (206, 190, 120), r)
        for k in range(n):
            t = (k + 0.5) / n
            d.polygon([left[k], left[k + 1], right[k + 1], right[k]], fill=mix(base, tip, t ** 0.8) + (255,))
        if seeds and r > 1 - seeds and h > tall * 0.7:
            # a seed head: a few short strokes off the top
            tx, ty = (left[n][0] + right[n][0]) / 2, left[n][1]
            for j in range(7):
                a = (j / 6 - 0.5) * 1.1 + lean
                L = rnd.uniform(0.02, 0.04) * H
                d.line([(tx, ty + j * 0.012 * H), (tx + math.sin(a + (1 if j % 2 else -1) * 0.5) * L, ty + j * 0.012 * H - math.cos(a) * L * 0.6)], fill=(196, 186, 128, 255), width=SS)
    return im.resize((CW, CH), Image.LANCZOS)


atlas = Image.new('RGBA', (CW * 2, CH * 2), (96, 118, 56, 0))
atlas.paste(tuft(3, 260, 0.82, 0.7, 0.06, 0.0), (0, 0))        # full and even
atlas.paste(tuft(7, 200, 0.95, 0.72, 0.14, 0.2), (CW, 0))        # taller, gone to seed
atlas.paste(tuft(11, 170, 0.66, 0.8, 0.04, 0.0), (0, CH))        # low and spread
atlas.paste(tuft(19, 220, 0.9, 0.62, 0.2, 0.1), (CW, CH))       # a drier clump
atlas.save(OUT, 'WEBP', quality=92, method=6, exact=True)
print('wrote', OUT, atlas.size)
