"""Draws the board and piece textures for shogi and xiangqi, as WebP pictures in site/boards/.

    python scripts/make-textures.py

Needs numpy and Pillow. Only needed after changing something here: the pictures are kept in the repo.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "site" / "boards"
rng = np.random.default_rng(7)


def noise(h, w, down, across):
    """Smooth random values from 0 to 1, with spots about `down` by `across` pixels."""
    small = rng.random((max(2, round(h / down) + 2), max(2, round(w / across) + 2))).astype(np.float32)
    big = Image.fromarray(small).resize((w, h), Image.BICUBIC)
    return np.clip(np.asarray(big), 0, 1)


def metal(h, w):
    """Brushed metal with soft patches of colour and a few scratches."""
    brushed = sum(a * (noise(h, w, d, l) - 0.5) for a, d, l in [(30, 1, 260), (18, 2, 120), (10, 1, 30)])
    glow = noise(h, w, h / 2, w / 2)
    tint = noise(h, w, h / 3, w / 2)[..., None]
    base = np.array([150, 150, 128]) * (1 - tint) + np.array([164, 158, 156]) * tint
    img = base * (0.82 + 0.4 * glow)[..., None] + brushed[..., None]
    scratches = Image.new("L", (w, h))
    pen = ImageDraw.Draw(scratches)
    for _ in range(26):
        x, y, turn, far = rng.random() * w, rng.random() * h, rng.normal(0.5, 0.5), 20 + rng.random() * 90
        pen.line([x, y, x + far * np.cos(turn), y + far * np.sin(turn)], fill=int(40 + rng.random() * 70), width=1)
    return img + np.asarray(scratches.filter(ImageFilter.GaussianBlur(0.6)))[..., None] * 0.35


def wood(h, w, light, dark, rings=9.0):
    """Wood with the grain running up and down."""
    x = np.linspace(0, 1, w)[None, :]
    bend = noise(h, w, h * 0.7, w * 0.25) * 0.13 + noise(h, w, h * 0.3, w * 0.12) * 0.03
    wave = (x + bend) * rings
    ring = (wave % 1) ** 1.8  # slow, then a sharp edge, as in real growth rings
    ring = np.asarray(Image.fromarray((ring * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))) / 255
    fibre = noise(h, w, 60, 1.3) * 0.5 + noise(h, w, 160, 3) * 0.5
    pores = (noise(h, w, 22, 1.2) > 0.86) * 0.16
    t = np.clip(0.34 * ring + 0.6 * (fibre - 0.3) + pores, 0, 1)[..., None]
    return np.array(light) * (1 - t) + np.array(dark) * t


def piece(edge, surface, bevel, soft=1.0, groove=None, size=192, lift=3.2):
    """A solid piece. edge(x, y) gives how far inside the outline a point is, in hundredths of the width."""
    n = size * 3
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n * 100
    d = edge(x, y)
    height = bevel * np.sin(np.clip(d / bevel, 0, 1) * np.pi / 2) * soft
    if groove:
        height = height - 1.1 * np.exp(-((d - groove) / 0.9) ** 2)
    gy, gx = np.gradient(height, 100 / n)
    length = np.sqrt(gx**2 + gy**2 + 1)
    light = np.array([-0.45, -0.7, 0.9])
    light /= np.linalg.norm(light)
    shade = (-gx * light[0] - gy * light[1] + light[2]) / length
    shine = np.clip(shade, 0, 1) ** 24
    img = surface(n, n) * (0.25 + 0.95 * np.clip(shade, 0, 1.2))[..., None] + 42 * shine[..., None]
    solid = np.clip(d * n / 100 + 0.5, 0, 1)
    img = np.where((d < 0.9)[..., None], img * 0.55, img)
    under = Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(n * 0.014))
    shadow = np.roll(np.asarray(under) / 255.0, (round(n * lift / 100), round(n * lift / 200)), (0, 1)) * 0.62
    alpha = solid + shadow * (1 - solid)
    colour = np.where(alpha[..., None] > 0, img * solid[..., None] / np.maximum(alpha, 1e-6)[..., None], 0)
    out = np.dstack([np.clip(colour, 0, 255), alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA").resize((size, size), Image.LANCZOS)


def polygon(points):
    """How far inside a convex shape a point is. The points go round clockwise on the screen."""
    def edge(x, y):
        ways = []
        for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
            far = np.hypot(bx - ax, by - ay)
            ways.append(((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / far)
        return np.minimum.reduce(ways)
    return edge


def save(img, name, quality):
    if not isinstance(img, Image.Image):
        img = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    img.save(OUT / name, "WEBP", quality=quality, method=6)
    print(name, (OUT / name).stat().st_size)


SHAPE = [(50, 4), (76, 15), (86, 91), (14, 91), (24, 15)]  # the same as in shogi/art.js
stone = lambda h, w: np.array([226, 224, 213]) + 16 * (noise(h, w, 9, 9) - 0.5)[..., None] + 12 * (noise(h, w, 2, 90) - 0.5)[..., None]
disc = lambda r: lambda x, y: r - np.hypot(x - 50, y - 48)
save(metal(800, 760), "shogi/board.webp", 72)
save(piece(polygon(SHAPE), stone, 7, 0.75), "shogi/piece.webp", 82)
save(piece(polygon([(100 - x, 95 - y) for x, y in SHAPE]), stone, 7, 0.75), "shogi/piece-down.webp", 82)
save(wood(840, 756, (222, 178, 112), (158, 104, 52)), "xiangqi/board.webp", 72)
save(piece(disc(45), lambda h, w: wood(h, w, (246, 222, 172), (206, 160, 98), 5), 8, 0.85), "xiangqi/piece.webp", 82)
save(piece(disc(45), lambda h, w: wood(h, w, (168, 108, 62), (104, 58, 30), 5), 8, 0.85), "xiangqi/back.webp", 82)
