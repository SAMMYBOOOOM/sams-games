"""Draws the pictures for The 2 A.M. Ghost from a plan (plan.py).

A plan is a list of steps, each a dictionary with "do" and what it needs. Sizes are in parts of the picture's
width, so x goes from 0 to 1 and y from 0 to 1.5 (1.25 on the cards), and the same plan can be drawn small, as a quick draft, or
large. Colours are blue, green, red from 0 to 1, as OpenCV keeps them.
"""
import colorsys
import os
from functools import lru_cache

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
F = np.float32
cv2.setNumThreads(1)  # the server has other things to do


def load(path):
    return cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_UNCHANGED)


def smaller(im, most):
    s = most / max(im.shape[:2])
    return im if s >= 1 else cv2.resize(im, (max(2, round(im.shape[1] * s)), max(2, round(im.shape[0] * s))), interpolation=cv2.INTER_AREA)


# Every picture the server makes starts as a tiny sketch, so small copies of everything stay in memory (about
# 70 MB), and only a few large ones. Without that, it needs more memory than the server can spare.
@lru_cache(maxsize=1000)
def small_scene(name):
    return smaller(load(os.path.join(HERE, "scenes", name + ".webp"))[..., :3], 280)


@lru_cache(maxsize=1500)
def small_part(name):
    return smaller(load(os.path.join(HERE, "parts", name + ".webp")), 210)[..., (1, 3)]


@lru_cache(maxsize=3)
def large_scene(name):
    return load(os.path.join(HERE, "scenes", name + ".webp"))[..., :3]


@lru_cache(maxsize=12)
def large_part(name):
    return load(os.path.join(HERE, "parts", name + ".webp"))[..., (1, 3)]


def scene(name, small):
    return (small_scene if small else large_scene)(name)


def face(name):
    return load(os.path.join(HERE, "faces", name + ".webp"))[..., :3].astype(F) / 255


def part(name, small=True):  # the ink, where 0 is black, and the shape
    im = (small_part if small else large_part)(name).astype(F) / 255
    return im[..., 0], im[..., 1]


def shape(name):  # width for a height of 1
    im = small_part(name)
    return im.shape[1] / im.shape[0]


def across(name, q):  # where a part is at one height, 0 to 1: its middle and its width
    m = part(name)[1]
    at = np.flatnonzero(m[min(len(m) - 1, int(q * len(m)))] > 0.5)
    return (0.5, 0.0) if len(at) < 2 else ((at[0] + at[-1] + 1) / 2 / m.shape[1], (at[-1] - at[0] + 1) / m.shape[0])


def hsv(h, s, v):
    r, g, b = colorsys.hsv_to_rgb(h % 1, s, v)
    return np.array([b, g, r], F)


def grey(im):
    return cv2.cvtColor(np.clip(im, 0, 1).astype(F), cv2.COLOR_BGR2GRAY)


def blur(im, s):
    return cv2.GaussianBlur(im, (0, 0), s) if s > 0.25 else im


def ramp(g, a, b, c):
    g = g[..., None]
    return np.where(g < 0.5, a + (b - a) * g * 2, b + (c - b) * (g * 2 - 1)).astype(F)


class Canvas:
    def __init__(self, width, pal, seed, tall=1.5):
        self.w, self.h, self.pal, self.seed, self.n, self.tall = width, round(width * tall), [np.array(c, F) for c in pal], seed, 0, tall
        self.im = np.zeros((self.h, self.w, 3), F) + self.pal[0]
        self.y, self.x = np.mgrid[: self.h, : self.w].astype(F) / width
        self.small = width <= 200  # a sketch
        self.marks = []  # what stands out, for judging the picture

    # Chance that is the same at every size
    def rng(self):
        self.n += 1
        return np.random.default_rng([self.seed & 0x7FFFFFFF, self.n])

    def noise(self, octaves=5, wide=2):
        r, t, a = self.rng(), np.zeros((self.h, self.w), F), 1.0
        for i in range(octaves):
            t += a * cv2.resize(r.random((3 * 2**i + 1, wide * 2**i + 1)).astype(F), (self.w, self.h), interpolation=cv2.INTER_CUBIC)
            a *= 0.5
        lo, hi = float(t.min()), float(t.max())
        return (t - lo) / (hi - lo + 1e-6)

    def over(self, colour, a):
        a = a[..., None] if a.ndim == 2 else a
        self.im = (self.im * (1 - a) + colour * a).astype(F)

    def light(self, colour, a):
        a = a[..., None] if a.ndim == 2 else a
        self.im = (1 - (1 - np.clip(self.im, 0, 1)) * (1 - np.clip(a * colour, 0, 1))).astype(F)

    # --- Backgrounds ------------------------------------------------------------------------------------
    def crop(self, name, box, flip, w, h):
        im = scene(name, self.small)
        H, W = im.shape[:2]
        cw = min(W, H * w / h)
        ch = cw * h / w
        cw, ch = cw * box[2], ch * box[2]
        x, y = int((W - cw) * box[0]), int((H - ch) * box[1])
        im = cv2.resize(im[y : y + max(2, int(ch)), x : x + max(2, int(cw))], (w, h), interpolation=cv2.INTER_AREA if cw > w else cv2.INTER_CUBIC).astype(F) / 255
        return im[:, ::-1] if flip else im

    def grade(self, im, keep, pal=None, most=0.88):
        k, a, b = (pal or self.pal)[:3]
        g = grey(im)
        lo, hi = np.percentile(g[::3, ::3], (1.5, 98.5))
        g = np.clip((g - lo) / (hi - lo + 1e-3), 0, 1)
        toned = ramp(g * most, k, a, b)
        if keep <= 0:
            return toned
        own = np.clip((im - lo) / (hi - lo + 1e-3), 0, 1) * 0.92
        return (toned * (1 - keep) + own * keep).astype(F)

    def scene(self, name, box=(0.5, 0.5, 1), flip=False, keep=0.5, soft=0.0, dim=1.0, **_):
        im = self.crop(name, box, flip, self.w, self.h)
        if soft:
            im = blur(im, soft * self.w)
        self.im = self.grade(im, keep) * dim

    def sky(self, low=0.55, clouds=0.5, **_):
        k, a, b, c = self.pal
        t = np.clip(self.y / self.tall, 0, 1)
        top, mid, base = k * 0.7 + a * 0.3, a, b * low + a * (1 - low)
        im = np.where(t[..., None] < 0.6, top + (mid - top) * (t / 0.6)[..., None], mid + (base - mid) * ((t - 0.6) / 0.4)[..., None])
        n = self.noise(6, 3)
        self.im = im.astype(F)
        self.over(b * 0.6 + a * 0.4, np.clip(n - 0.52, 0, 1) * 1.6 * clouds * (0.3 + 0.7 * t))

    def deep(self, **_):  # under water
        k, a, b, c = self.pal
        t = np.clip(self.y / self.tall, 0, 1) ** 0.8
        self.im = ((a * 0.75 + b * 0.25) * (1 - t[..., None]) + (k * 0.85 + a * 0.15) * t[..., None]).astype(F)
        bend = self.x + 0.25 * self.y * (self.x - 0.5) + 0.03 * self.noise(3)
        rays = np.clip(np.sin(bend * 23) * np.sin(bend * 9 + 1.3), 0, 1) * np.clip(1 - t * 1.25, 0, 1)
        self.light(b, rays * 0.4)
        r = self.rng()
        for _ in range(46):
            x, y, s = r.random(), r.random() * 1.5, 0.002 + 0.008 * r.random() ** 3
            self.ring(x, y, s, 0.0018, b, 0.5)

    def paper(self, dark=False, **_):
        k, a, b, c = self.pal
        n, m = self.noise(7), self.noise(3)
        base = (k * 0.75 + a * 0.25) if dark else (b * 0.86 + hsv(0.11, 0.3, 0.85) * 0.14)
        self.im = (base * (0.86 + 0.2 * n[..., None]) * (1 - 0.22 * np.clip(m - 0.55, 0, 1)[..., None])).astype(F)

    def room(self, wall="stripes", motif=None, floor="checks", at=1.02, **_):
        k, a, b, c = self.pal
        t = self.noise(5)[..., None]
        wc, wd = a * 0.62 + k * 0.38, a * 0.45 + k * 0.55
        if wall == "motif" and motif:
            self.im = np.broadcast_to(wc, self.im.shape).astype(F).copy()
            g, m = part(motif, self.small)
            size = 0.15
            s = size * self.w / max(g.shape)
            m = cv2.resize(m * (0.35 + 0.65 * g), None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
            tile = np.zeros((int(size * 2.3 * self.w), int(size * 2.1 * self.w)), F)
            H, W = tile.shape
            mh, mw = m.shape
            y, x = (H // 2 - mh) // 2, (W // 2 - mw) // 2
            for ty, tx in ((0, 0), (H // 2, W // 2)):
                tile[ty + y : ty + y + mh, tx + x : tx + x + mw] = m[: H - ty - y, : W - tx - x]
            full = np.tile(tile, (self.h // H + 1, self.w // W + 1))[: self.h, : self.w]
            self.over(a * 0.6 + b * 0.4, full * 0.5)
        elif wall == "panels":
            gx, gy = (self.x * 3.4 + 0.2) % 1, (self.y * 1.7 + 0.1) % 1
            edge = np.minimum(np.minimum(gx, 1 - gx), np.minimum(gy, 1 - gy) * 2)
            v = 0.8 + 0.25 * np.clip((edge - 0.09) * 30, 0, 1) - 0.35 * np.clip(1 - np.abs(edge - 0.085) * 40, 0, 1)
            self.im = (wc * v[..., None]).astype(F)
        else:
            s = (np.sin(self.x * 75) > 0).astype(F)
            self.im = (wc * (1 - s[..., None]) + wd * s[..., None]).astype(F)
        f = self.y > at
        d = np.clip(self.y - at, 1e-3, None)
        z, u = 0.16 / d, (self.x - 0.5) * 0.16 / d
        if floor == "checks":
            tone = ((np.floor(u * 9) + np.floor(z * 9)) % 2)[..., None]
            fl = (b * 0.72) * tone + (k * 0.9 + a * 0.1) * (1 - tone)
        else:
            fl = (a * 0.5 + c * 0.2 + k * 0.2) * (0.75 + 0.25 * (np.sin(u * 60 + np.floor(z * 5) * 2) > 0)[..., None])
        far = np.clip(d * 3.2, 0.25, 1)[..., None]
        self.im = np.where(f[..., None], fl * far, self.im).astype(F)
        self.over(b * 0.5 + k * 0.5, np.exp(-(((self.y - at) / 0.012) ** 2)))
        self.im *= (0.8 + 0.3 * t) * np.clip(1.15 - 0.75 * np.abs(self.x - 0.5)[..., None], 0, 1)

    def kaleido(self, name, n=8, box=(0.5, 0.5, 0.6), turn=0.0, keep=0.5, **_):
        im = self.grade(self.crop(name, box, False, self.w, self.h), keep)
        dx, dy = self.x - 0.5, self.y - self.tall / 2
        r, a = np.hypot(dx, dy), np.arctan2(dy, dx) + turn
        seg = np.pi / n
        a = np.abs((a % (2 * seg)) - seg)
        self.im = cv2.remap(im, ((0.08 + r * np.cos(a)) * self.w).astype(F), ((0.1 + r * np.sin(a) * 1.9 + 0.35 * r) * self.w).astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        self.im *= (0.55 + 0.6 * np.clip(1 - r, 0, 1))[..., None]

    def marble(self, bands=5.0, warm=0.3, **_):  # marbled paper, as in the covers of old books
        k, a, b, c = self.pal
        n, m = self.noise(4, 2), self.noise(5, 2)
        t = (self.x * 0.7 + self.y * 0.5 + 0.9 * n) * bands + 1.2 * m
        g = np.abs((t % 1) * 2 - 1)
        calm = a * 0.6 + float(a.mean()) * 0.4
        self.im = ramp(0.22 + 0.33 * g, k * 0.7 + calm * 0.3, calm, b * 0.6 + calm * 0.4)
        self.over(c * 0.4 + calm * 0.6, np.exp(-(((t * 0.5) % 1 - 0.5) ** 2) / 0.003) * (0.15 + 0.5 * warm))
        self.over(b, np.exp(-((g / 0.035) ** 2)) * 0.22)

    def strata(self, strips, **_):  # torn strips of other pictures, one over another
        for i, s in enumerate(strips):
            full = self.grade(self.crop(s["name"], s["box"], s["flip"], self.w, self.h), s["keep"])
            if i == 0:
                self.im = full
                continue
            edge = self.y - s["y"] - 0.07 * (self.noise(7, 3) - 0.5) - s["slope"] * (self.x - 0.5)
            A, white = np.clip(edge * self.w + 0.5, 0, 1), np.clip((edge + 0.012 + 0.012 * self.noise(6, 4)) * self.w + 0.5, 0, 1)
            self.im *= 1 - 0.5 * blur(white, 0.02 * self.w)[..., None] * (1 - white[..., None])
            self.over(self.pal[2] * 0.9 + 0.08, white)
            self.over(full, A)

    def stained(self, n=150, **_):  # turns what is there into stained glass
        r = self.rng()
        spot = np.ones((self.h, self.w), np.uint8)
        at = r.random((n, 2))
        spot[(at[:, 1] * (self.h - 1)).astype(int), (at[:, 0] * (self.w - 1)).astype(int)] = 0
        _, lab = cv2.distanceTransformWithLabels(spot, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        flat, count = lab.ravel(), np.bincount(lab.ravel())
        mean = np.stack([np.bincount(flat, self.im[..., i].ravel()) for i in range(3)], 1) / np.maximum(1, count)[:, None]
        grey_ = mean.mean(1, keepdims=True)
        glass = np.clip(grey_ + (mean - grey_) * 1.7, 0, 1)[lab].astype(F) * 1.15
        lines = (cv2.morphologyEx(lab.astype(F), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0).astype(F)
        lines = np.clip(blur(lines, self.w / 420) * 2.2, 0, 1)
        self.im = glass * (0.8 + 0.35 * self.noise(6)[..., None])
        self.over(self.pal[0] * 0.5, lines)

    def chart(self, land=0.56, x=0.72, y=0.3, **_):  # an old sea chart
        k, a, b, c = self.pal
        self.paper()
        n = self.noise(7, 2)
        d = (n - land) * 6
        self.over(a * 0.35 + b * 0.5, np.clip(d * 3, 0, 1) * 0.55)
        for i, p in enumerate((0.95, 0.4, 0.28, 0.18)):
            self.over(k, np.exp(-(((d + i * 0.11) / (0.018 + 0.004 * i)) ** 2)) * p)
        net = np.minimum(np.abs((self.x * 5 + 0.5) % 1 - 0.5), np.abs((self.y * 5 + 0.25) % 1 - 0.5))
        self.over(k, np.exp(-((net * self.w / 5 / 0.8) ** 2)) * 0.35)
        an = np.arctan2(self.y - y, self.x - x) / (2 * np.pi) * 16
        self.over(k, np.exp(-(((np.abs(an - np.round(an))) * np.hypot(self.x - x, self.y - y) * self.w * 0.39 / 0.8) ** 2)) * 0.22)
        self.rings(x, y, 0.13, 3, 32, 0, 0.75, 8)

    def other(self, name, slope=0.2, box=(0.5, 0.5, 0.8), flip=False, keep=0.5, **_):  # another scene on the right half
        full = self.grade(self.crop(name, box, flip, self.w, self.h), keep)
        edge = self.x - 0.5 - slope * (self.y - self.tall / 2) - 0.02 * (self.noise(7, 2) - 0.5)
        self.half = np.clip(edge * self.w + 0.5, 0, 1)
        self.over(full, self.half)
        self.over(self.pal[2], np.exp(-((edge * self.w / 1.8) ** 2)) * 0.85)

    def island(self, x, y, w, name, box=(0.5, 0.5, 0.5), keep=0.5, **_):  # ground that floats
        dx = np.abs(self.x - x) / (w / 2)
        dy = self.y - y - 0.025 * (self.noise(5, 4) - 0.5)
        low = 0.62 * w * np.clip(1 - dx**1.6, 0, 1) * (0.55 + 0.9 * self.noise(6, 5))
        A = np.clip(np.minimum(dy, low - dy) * self.w / 1.2 + 0.5, 0, 1) * (dx < 1)
        full = self.grade(self.crop(name, box, False, self.w, self.h), keep)
        t = np.clip(dy / (0.5 * w), 0, 1)
        self.im *= 1 - 0.35 * np.clip(self.shift(blur(A, 0.03 * self.w), 0.0, 0.05), 0, 1)[..., None]
        self.over(full * (1.15 - 0.85 * t[..., None]), A)
        self.over(self.pal[2] * 0.6 + self.pal[3] * 0.4, A * np.exp(-((dy / 0.012) ** 2)) * 0.6)

    def curtains(self, wide=0.2, **_):  # the sides and top of a stage
        k, a, b, c = self.pal
        for side in (0, 1):
            d = self.x if side == 0 else 1 - self.x
            edge = wide * (0.72 + 0.5 * np.abs(self.y / self.tall - 0.62) ** 1.3 * 2) - d
            fold = 0.5 + 0.5 * np.sin((d * 75 + 2.5 * self.noise(3, 2)) * (1.15 - 0.3 * self.y / self.tall))
            A = np.clip(edge * self.w + 0.5, 0, 1)
            self.im *= 1 - 0.55 * np.clip(blur(A, 0.03 * self.w) - A, 0, 1)[..., None]
            self.over(ramp(0.1 + 0.75 * fold, k * 0.8, c * 0.5 + k * 0.25, c * 0.9 + b * 0.1), A)
        low = 0.1 + 0.05 * np.abs(np.sin(self.x * np.pi * 4))
        fold = 0.5 + 0.5 * np.sin(self.x * 110 + 6 * np.sin(self.x * np.pi * 8))
        A = np.clip((low - self.y) * self.w + 0.5, 0, 1)
        self.im *= 1 - 0.5 * np.clip(self.shift(blur(A, 0.02 * self.w), 0, 0.02) - A, 0, 1)[..., None]
        self.over(ramp(0.15 + 0.65 * fold, k * 0.8, c * 0.5 + k * 0.2, c), A)
        self.over(hsv(0.12, 0.6, 0.85), np.exp(-(((low - self.y - 0.006) / 0.005) ** 2)) * 0.9)

    def cabinet(self, cols, rows, top=0.06, low=1.44, **_):  # shelves of curiosities
        k, a, b, c = self.pal
        cw, ch = 0.9 / cols, (low - top) / rows
        u, v = (self.x - 0.05) / cw, (self.y - top) / ch
        fu, fv = (u % 1) * cw, (v % 1) * ch
        inside = (self.x > 0.05) & (self.x < 0.95) & (self.y > top) & (self.y < low)
        wood = ramp(0.25 + 0.3 * (0.5 + 0.5 * np.sin(self.x * 60 + 9 * self.noise(6, 3))), k, a * 0.4 + hsv(0.07, 0.6, 0.3) * 0.6, b)
        e = np.minimum(np.minimum(fu, cw - fu), np.minimum(fv, ch - fv))
        A = np.clip((e - 0.014) * self.w, 0, 1) * inside
        cell = (np.floor(u) + 3 * np.floor(v)).astype(int)
        tone = np.stack([k * 0.7 + a * 0.3, a * 0.75, k * 0.5 + a * 0.6])[cell % 3]
        depth = 0.55 + 0.75 * np.clip(fv / ch, 0, 1) * (1 - 0.5 * np.abs(fu / cw * 2 - 1))
        self.im = wood.astype(F)
        self.over(tone * depth[..., None], A)
        self.over(b, np.exp(-(((ch - fv - 0.014) * self.w / 1.6) ** 2)) * inside * 0.5)

    # --- Things ---------------------------------------------------------------------------------------------
    def place(self, name, x, y, h, rot=0, flip=False, flipv=False):
        g, m = part(name, self.small)
        if flip:
            g, m = g[:, ::-1], m[:, ::-1]
        if flipv:
            g, m = g[::-1], m[::-1]
        s = h * self.w / g.shape[0]
        if s < 1:
            size = (max(1, round(g.shape[1] * s)), max(1, round(g.shape[0] * s)))
            g, m, s = cv2.resize(g, size, interpolation=cv2.INTER_AREA), cv2.resize(m, size, interpolation=cv2.INTER_AREA), 1
        hh, ww = g.shape
        M = cv2.getRotationMatrix2D((ww / 2, hh / 2), rot, s)
        M[0, 2] += x * self.w - ww / 2
        M[1, 2] += y * self.w - hh / 2
        how = {"flags": cv2.INTER_CUBIC}
        return np.clip(cv2.warpAffine(g, M, (self.w, self.h), borderValue=1.0, **how), 0, 1), np.clip(cv2.warpAffine(m, M, (self.w, self.h), **how), 0, 1)

    def shift(self, im, dx, dy):
        return cv2.warpAffine(im, np.float32([[1, 0, dx * self.w], [0, 1, dy * self.w]]), (self.w, self.h))

    # style: ink (paper and ink, lit from one side), dark (a silhouette), glow (drawn in light), gold, filled
    # (with another scene inside it), glass (only its lines), shadow (cast on a wall)
    def part(self, name, x, y, h, rot=0, flip=False, flipv=False, style="ink", tint=None, fog=0.0, alpha=1.0, shadow=True, light=(1, -0.7), fill=None, box=(0.5, 0.5, 0.7), ripple=0.0, main=False, clip=None, top=None, half=None, **_):
        k, a, b, c = self.pal
        G, A = self.place(name, x, y, h, rot, flip, flipv)
        if ripple:
            shake = (np.sin(self.y * 150 + 4 * np.sin(self.x * 9)) * ripple * (0.3 + self.y - y + h / 2) * self.w).astype(F)
            X, Y = self.x * self.w + shake, self.y * self.w
            G, A = cv2.remap(G, X, Y, cv2.INTER_LINEAR, borderValue=1.0), cv2.remap(A, X, Y, cv2.INTER_LINEAR)
        if clip is not None:  # only above this line
            A = A * np.clip((clip - self.y) * self.w / 3 + 0.5, 0, 1)
        if top is not None:  # only below this line
            A = A * np.clip((self.y - top) * self.w / 3 + 0.5, 0, 1)
        if half is not None:  # only on one side of other()
            A = A * (self.half if half else 1 - self.half)
        before = self.im.copy() if main else None
        px = h * self.w
        if style == "shadow":
            self.im *= 1 - (0.72 * alpha) * blur(A, 0.012 * self.w)[..., None]
        elif style == "glow":
            ink = np.clip((1 - G) * A * 1.15, 0, 1)
            col = c if tint == "accent" else b
            self.light(col, blur(ink, 0.012 * self.w) * 0.9 * alpha)
            self.over(col * 0.35 + 0.65, ink * alpha)
        elif style == "glass":
            ink = (1 - G) * A
            self.over(b, A * 0.12 * alpha)
            edge = np.clip(blur(A, 0.01 * self.w) * 2 - 1, 0, 1)
            self.light(b, (A - edge) * 0.35)
            self.over(k * 0.8, ink * 0.85 * alpha)
        else:
            vol = blur(A, max(1.2, px / 26))
            lx, ly = light[0] * h / 22, light[1] * h / 22
            lit = np.clip(0.52 + 0.95 * (vol - self.shift(vol, lx, ly)) + 0.25 * (vol - 0.5), 0, 1)
            if style == "dark":
                body = (k * 0.8 + a * 0.12) * (0.75 + 0.35 * G[..., None])
                rim = np.clip(A - self.shift(A, light[0] * -0.006, light[1] * -0.006), 0, 1)
                body = body + rim[..., None] * b * 0.5
            elif style == "gold":
                body = ramp(lit, hsv(0.085, 0.85, 0.25), hsv(0.105, 0.72, 0.72), hsv(0.13, 0.35, 1.0)) * (0.2 + 0.8 * G[..., None])
            elif style == "filled" and fill:
                inner = self.grade(self.crop(fill, box, flip, self.w, self.h), 0.55, most=1.0)
                body = inner * (0.72 + 0.28 * G[..., None]) * (0.78 + 0.45 * lit[..., None])
            else:
                top = b * 0.8 + c * 0.2
                mid = a * 0.42 + b * 0.58
                if tint == "accent":
                    top, mid = c * 0.55 + b * 0.45, c * 0.9 + a * 0.1
                elif tint == "deep":
                    top, mid = a * 0.5 + b * 0.5, a * 0.9 + k * 0.1
                body = ramp(lit, k * 0.55 + a * 0.45, mid, top) * (0.13 + 0.87 * G[..., None])
            if fog:
                body = body * (1 - fog) + (a * 0.55 + b * 0.45) * fog
            if shadow:
                sh = self.shift(blur(A, px / 30), -light[0] * h / 30, h / 40)
                self.im = self.im * (1 - 0.55 * alpha * (sh * (1 - A))[..., None])
            self.over(body, A * alpha)
        if main:
            n = float(A.sum())
            if n > 40:
                d = np.abs(grey(self.im) - grey(before))
                edge = cv2.morphologyEx((A > 0.5).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((5, 5), np.uint8)) > 0
                inside = A > 0.5
                ring = cv2.dilate(inside.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool) & ~inside
                lab = cv2.cvtColor(np.clip(self.im, 0, 1), cv2.COLOR_BGR2Lab)
                apart = float(np.linalg.norm(lab[inside].mean(0) - lab[ring].mean(0))) if ring.any() else 0
                self.marks.append({"area": n / (self.w * self.h), "apart": apart, "change": float((d * edge).sum() / max(1, edge.sum())), "x": float((self.x * A).sum() / n), "y": float((self.y * A).sum() / n)})
        return A

    def portrait(self, name, x, y, w, h, head, kind="oval", keep=0.7, **_):  # a painted face in a frame. head: across, down and how tall, in parts of the painting
        im = face(name)
        H, W = im.shape[:2]
        pw, ph = int(w * self.w), int(h * self.w)
        cw = min(W, H * pw / ph, W * head[2] * 2.5)
        ch = cw * ph / pw
        sx, sy = int(np.clip(W * head[0] - cw / 2, 0, W - cw)), int(np.clip(H * head[1] - ch * 0.38, 0, H - ch))
        im = cv2.resize(im[sy : sy + int(ch), sx : sx + int(cw)], (pw, ph), interpolation=cv2.INTER_AREA if cw > pw else cv2.INTER_CUBIC)
        full = np.zeros_like(self.im)
        x0, y0 = int((x - w / 2) * self.w), int((y - h / 2) * self.w)
        X0, Y0 = max(0, x0), max(0, y0)
        sub = self.grade(im, keep)[Y0 - y0 : self.h - y0, X0 - x0 : self.w - x0]
        full[Y0 : Y0 + sub.shape[0], X0 : X0 + sub.shape[1]] = sub
        A = self.mask(kind, x, y, w, h)
        self.rim(A, 0.024)
        self.over(full, A)

    def rim(self, A, wide):  # a gold frame round a shape
        big = np.clip(blur(A, wide * self.w * 0.5) * 7, 0, 1)
        vol = blur(A, wide * self.w * 0.45)
        lit = np.clip(0.5 + 2.2 * (vol - self.shift(vol, 0.008, 0.01)) + 0.5 * np.sin(vol * 19), 0, 1)
        self.im *= 1 - 0.5 * np.clip(self.shift(blur(big, 0.02 * self.w), 0.008, 0.016) - big, 0, 1)[..., None]
        self.over(ramp(lit, hsv(0.08, 0.8, 0.16), hsv(0.1, 0.65, 0.52), hsv(0.125, 0.4, 0.95)), big)

    def mask(self, kind, x, y, w, h):
        dx, dy = (self.x - x) / (w / 2), (self.y - y) / (h / 2)
        soft = self.w * min(w, h) / 2
        if kind == "oval":
            d = 1 - np.hypot(dx, dy)
        elif kind == "arch":
            r = w / h
            d = np.minimum(1 - np.abs(dx), 1 - dy)
            d = np.where(dy < -1 + r, 1 - np.hypot(dx, (dy + 1 - r) / r), d)
        elif kind == "keyhole":
            d = np.maximum(0.42 - np.hypot(dx * 0.75, (dy + 0.45) * 0.75 * h / w), np.where(dy > -0.35, np.minimum(1 - dy, 0.3 + 0.34 * (dy + 0.2) - np.abs(dx)), -1))
        elif kind == "diamond":
            d = 1 - np.abs(dx) - np.abs(dy)
        elif kind == "torn":
            d = np.minimum(1 - np.abs(dx), (1 - np.abs(dy)) * h / w) - 0.14 * self.noise(7)
        else:
            d = np.minimum(1 - np.abs(dx), (1 - np.abs(dy)) * h / w)
        return np.clip(d * soft / 1.2 + 0.5, 0, 1).astype(F)

    def window(self, kind, x, y, w, h, name, box=(0.5, 0.5, 0.8), flip=False, keep=0.6, rim="gold", bright=1.15, **_):  # another scene through an opening
        A = self.mask(kind, x, y, w, h)
        pw, ph = max(8, int(w * self.w)), max(8, int(h * self.w))
        sub = self.grade(self.crop(name, box, flip, pw, ph), keep) * bright
        full = cv2.warpAffine(sub, np.float32([[1, 0, int((x - w / 2) * self.w)], [0, 1, int((y - h / 2) * self.w)]]), (self.w, self.h))
        if rim == "gold":
            self.rim(A, 0.03)
        elif rim == "light":
            self.light(self.pal[2], blur(A, 0.05 * self.w) * 0.55)
        elif rim == "dark":
            self.im *= 1 - 0.7 * np.clip(blur(A, 0.02 * self.w) * 3, 0, 1)[..., None]
        self.over(full, A)
        self.hole = A

    def disc(self, x, y, r, kind="moon", p=1.0, **_):
        k, a, b, c = self.pal
        d = np.hypot(self.x - x, self.y - y)
        A = np.clip((r - d) * self.w / 1.5 + 0.5, 0, 1)
        if kind == "eclipse":
            self.light(c * 0.6 + b * 0.4, np.exp(-np.clip(d - r, 0, None) / (r * 0.45)) * 0.95 * p)
            self.over(k * 0.5, A)
        elif kind == "sun":
            self.light(c, np.exp(-((d / (r * 2.2)) ** 2)) * 0.7 * p)
            self.over(c * 0.55 + b * 0.45, A * 0.95)
        else:
            n = self.noise(5)
            self.light(c * 0.5 + b * 0.5, np.exp(-((d / (r * 1.9)) ** 2)) * 0.45 * p)
            shade = np.ones_like(d) if kind == "moon" else np.clip((np.hypot(self.x - x - r * 0.55, self.y - y + r * 0.1) - r * 0.85) * 40 / max(r, 0.05) * 0.05 + 0.3, 0.0, 1)
            if kind == "crescent":
                A = A * np.clip((np.hypot(self.x - x - r * 0.45, self.y - y + r * 0.12) - r * 0.86) * self.w / 1.5 + 0.5, 0, 1)
            self.over((b * 0.85 + c * 0.15) * ((0.7 + 0.32 * n) * (1 if kind == "crescent" else np.minimum(1, shade + 0.0)))[..., None], A * 0.97)

    def ring(self, x, y, r, wide, colour=None, p=0.8, dash=0, **_):
        d = np.hypot(self.x - x, self.y - y)
        a = np.clip(1 - np.abs(d - r) * self.w / max(0.7, wide * self.w), 0, 1)
        if dash:
            a = a * (np.sin(np.arctan2(self.y - y, self.x - x) * dash) > 0)
        self.over(self.pal[2] if colour is None else colour, a * p)

    # --- Weather and light ---------------------------------------------------------------------------------------
    def glow(self, x, y, r, p=0.45, white=False, **_):
        d = np.exp(-((self.x - x) ** 2 + (self.y - y) ** 2) / (2 * r * r))
        self.light(self.pal[2 if white else 3], d * p)

    def rays(self, x, y, p=0.3, n=14, **_):
        an, d = np.arctan2(self.y - y, self.x - x), np.hypot(self.x - x, self.y - y)
        self.light(self.pal[2], np.clip(np.sin(an * n + 2 * np.sin(an * 3)), 0, 1) ** 2 * np.exp(-d * 1.1) * p)

    def stars(self, n=120, low=1.0, **_):
        r, b = self.rng(), self.pal[2]
        a = np.zeros((self.h, self.w), F)
        for _ in range(n):
            x, y, s = r.random(), r.random() ** 1.3 * low, r.random() ** 3
            cv2.circle(a, (int(x * self.w * 8), int(y * self.w * 8)), int((0.0008 + 0.0028 * s) * self.w * 8), float(0.45 + 0.55 * s), -1, cv2.LINE_AA, 3)
        self.light(b, np.clip(a + blur(a, 0.006 * self.w) * 0.8, 0, 1))

    def fog(self, y, h, p=0.8, **_):
        n = self.noise(6, 3)
        k, a, b, c = self.pal
        self.over(a * 0.35 + b * 0.65, np.exp(-(((self.y - y) / h) ** 2)) * n**1.4 * p)

    def snow(self, n=260, rain=False, p=0.75, **_):
        r, a = self.rng(), np.zeros((self.h, self.w), F)
        for _ in range(n):
            x, y, s = r.random() * self.w * 8, r.random() * self.h * 8, r.random() ** 2
            if rain:
                long = (0.03 + 0.05 * s) * self.w * 8
                cv2.line(a, (int(x), int(y)), (int(x - long * 0.22), int(y + long)), float(0.25 + 0.4 * s), max(1, int(self.w / 500)), cv2.LINE_AA, 3)
            else:
                cv2.circle(a, (int(x), int(y)), int((0.0015 + 0.005 * s) * self.w * 8), float(0.4 + 0.6 * s), -1, cv2.LINE_AA, 3)
        self.over(self.pal[2] * 0.7 + 0.3, blur(a, 0.0012 * self.w) * p)

    def water(self, y, p=0.75, **_):  # everything above y is mirrored below it
        k, a, b, c = self.pal
        top = int(y * self.w)
        rest = self.h - top
        if rest < 4:
            return
        d = (self.y - y)[top:]
        wob = (np.sin(d * 130 / (0.35 + d) + 3 * np.sin(self.x[top:] * 8)) * 0.006 * (0.4 + d * 3)).astype(F)
        sub = cv2.remap(self.im, ((self.x[top:] + wob) * self.w).astype(F), np.clip((y - d * 1.05) * self.w, 0, None).astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        fade = np.clip(0.2 + d * 0.9, 0, 0.75)[..., None]
        self.im[top:] = (sub * (1 - fade) * p + (k * 0.5 + a * 0.5) * fade + sub * (1 - p) * 0.3).astype(F)
        self.over(b, np.exp(-(((self.y - y) * self.w / 1.6) ** 2)) * 0.5)

    def sea(self, y, rough=0.5, **_):  # waves that hide what is below
        k, a, b, c = self.pal
        n = self.noise(6, 4)
        line = y + 0.012 * np.sin(self.x * 31 + 5 * n) * (0.4 + rough)
        A = np.clip((self.y - line) * self.w / 2, 0, 1)
        d = np.clip(self.y - y, 1e-3, None)
        w = np.sin(d * 90 / (0.3 + d) + 7 * n + 2 * np.sin(self.x * 14))
        body = (a * 0.55 + k * 0.45) * (0.85 + 0.3 * w[..., None])
        self.over(body, A * 0.96)
        self.over(b, np.clip(w * n * 1.9 - 0.85, 0, 1) * A * 0.75)
        self.over(b, np.exp(-(((self.y - line) * self.w / 2.2) ** 2)) * 0.55)

    def strings(self, lines, wide=0.0022, colour=2, p=0.8, **_):
        a = np.zeros((self.h, self.w), F)
        for x0, y0, x1, y1, sag in lines:
            t = np.linspace(0, 1, 24)
            pts = np.stack([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)], 1) * self.w * 8
            cv2.polylines(a, [pts.astype(np.int32)], False, 1.0, max(1, round(wide * self.w)), cv2.LINE_AA, 3)
        self.over(self.pal[colour], a * p)

    def rings(self, x, y, r, n=4, ticks=72, colour=2, p=0.7, star=0, **_):  # an old diagram
        col = self.pal[colour]
        for i in range(n):
            self.ring(x, y, r * (1 - i * 0.07 - (0.14 if i > 1 else 0)), 0.0028 if i % 2 else 0.0045, col, p)
        d, an = np.hypot(self.x - x, self.y - y), np.arctan2(self.y - y, self.x - x)
        self.over(col, ((np.abs(((an / (2 * np.pi) * ticks) % 1) - 0.5) > 0.42) & (d > r * 0.93) & (d < r)).astype(F) * p)
        if star:
            pts = [(x + r * 0.72 * np.cos(2 * np.pi * i / star - np.pi / 2), y + r * 0.72 * np.sin(2 * np.pi * i / star - np.pi / 2)) for i in range(star)]
            step = star // 2 if star % 2 else max(2, star // 3)
            self.strings([(*pts[i], *pts[(i + step) % star], 0) for i in range(star)], 0.0022, colour, p * 0.8)

    def ledge(self, y, cloth=False, **_):  # a table to put things on
        k, a, b, c = self.pal
        n = self.noise(6, 1)
        edge = np.clip((self.y - y) * self.w / 2, 0, 1)
        d = np.clip(self.y - y, 0, None)
        if cloth:
            fold = 0.5 + 0.5 * np.sin(self.x * 34 + 5 * n + d * 4)
            body = ramp(0.2 + 0.55 * fold * (1 - d), k * 0.6, c * 0.55 + k * 0.2, c)
        else:
            grain = 0.5 + 0.5 * np.sin((self.y * 90 + 9 * n) * (1 + 0.2 * np.sin(self.x * 3)))
            body = ramp(0.2 + 0.3 * grain * np.clip(1 - d * 1.4, 0, 1) + 0.25 * np.exp(-d * 30), k, a * 0.6 + k * 0.3, b)
        self.over(body, edge)

    def dim(self, p=0.5, x=0.5, y=0.7, r=0.6, **_):  # darker away from one place
        d = np.hypot(self.x - x, (self.y - y) * 0.8) / r
        self.im *= (1 - p * np.clip(d, 0, 1) ** 1.5)[..., None]

    def turned(self, **_):  # like a playing card: the top half again, upside down
        mid = self.h // 2
        self.im[mid:] = self.im[: self.h - mid][::-1, ::-1]
        self.over(self.pal[2], np.exp(-(((self.y - self.tall / 2) * self.w / 2.5) ** 2)) * 0.9)

    def border(self, kind="line", **_):
        k, a, b, c = self.pal
        e = np.minimum(np.minimum(self.x, 1 - self.x), np.minimum(self.y, self.tall - self.y))
        if kind == "paper":  # an old print's margin
            self.over(b * 0.93 + 0.03, np.clip((0.045 - e) * self.w / 1.5, 0, 1))
            self.over(k, np.exp(-(((e - 0.049) * self.w / 1.3) ** 2)) * 0.75)
        elif kind == "gold":
            lit = 0.5 + 0.5 * np.sin(e * 260)
            self.over(ramp(lit, hsv(0.08, 0.8, 0.2), hsv(0.1, 0.65, 0.55), hsv(0.125, 0.4, 0.95)), np.clip((0.034 - e) * self.w / 1.5, 0, 1))
        else:
            for at in (0.03, 0.04):
                self.over(b, np.exp(-(((e - at) * self.w / 1.3) ** 2)) * 0.7)

    # --- The finish: what the whole picture is made with ------------------------------------------------------------
    def finish(self, kind="collage", edge=1.0, grain=1.0, **_):
        k, a, b, c = self.pal
        im = np.clip(self.im, 0, 1)
        g = grey(im)  # first bring out the lights, so that no picture is too dark to read
        lo, hi = np.percentile(g[::3, ::3], (0.5, 99.3))
        im = np.clip((im - lo * 0.7) / max(0.35, hi - lo * 0.7) * 0.97, 0, 1)
        mean = float(grey(im)[::3, ::3].mean())
        if mean < 0.36:
            im = im ** max(0.62, np.log(0.36) / np.log(max(mean, 0.05)))
        if kind == "oil":
            r = max(1, round(self.w * 0.005))
            im = kuwahara(im, r) * 0.72 + im * 0.28
            relief = grey(im) + 0.05 * self.noise(7)
            im = np.clip(im * (1 + 1.1 * (relief - self.shift(relief, 0.002, 0.002)))[..., None], 0, 1)
        elif kind == "print":  # flat colours with dark lines, like a woodcut
            soft = cv2.bilateralFilter(im.astype(F), 7, 0.15, 5)
            g = grey(soft)
            steps = np.round(g * 5) / 5
            im = np.clip(soft * ((steps + 0.08) / (g + 0.08))[..., None], 0, 1)
            line = np.clip((blur(g, 0.004 * self.w) - g) * 9, 0, 1)
            im = im * (1 - 0.75 * line[..., None])
        elif kind == "blue":  # a cyanotype
            g = np.clip((grey(im) - 0.06) * 1.12, 0, 1) ** 0.9
            im = ramp(g, hsv(0.61, 0.9, 0.13), hsv(0.585, 0.72, 0.5), hsv(0.13, 0.08, 0.97))
        elif kind == "plate":  # an old photograph or print, with one colour left
            g = np.clip((grey(im) - 0.05) * 1.1, 0, 1)
            hue = 0.085
            mono = ramp(g, hsv(hue, 0.55, 0.08), hsv(hue, 0.35, 0.48), hsv(0.12, 0.13, 0.96))
            hs = cv2.cvtColor(im.astype(F), cv2.COLOR_BGR2HSV)
            ac = cv2.cvtColor(np.clip(c, 0, 1).reshape(1, 1, 3).astype(F), cv2.COLOR_BGR2HSV)[0, 0]
            off = np.abs((hs[..., 0] - ac[0] + 180) % 360 - 180)
            left = blur(np.clip(1 - off / 26, 0, 1) * np.clip(hs[..., 1] * 2 - 0.5, 0, 1), 0.002 * self.w)[..., None]
            im = mono * (1 - left * 0.85) + im * left * 0.85
        elif kind == "chalk":
            n = self.noise(8)
            r = self.rng().random((self.h, self.w)).astype(F)
            r = blur(r, 0.0016 * self.w)
            r = (r - r.mean()) / (r.std() + 1e-6)
            g = grey(im)
            im = np.clip(im * 1.04 + (r * 0.03 * (0.35 + g) + 0.06 * (n - 0.5))[..., None], 0, 1)
        elif kind == "fresco":
            n1, n2 = self.noise(6), self.noise(6)
            crack = np.clip(1 - np.abs(n1 - 0.5) * 150, 0, 1) * np.clip((n2 - 0.5) * 9, 0, 1) + np.clip(1 - np.abs(n2 - 0.42) * 170, 0, 1) * np.clip((n1 - 0.55) * 9, 0, 1)
            im = im * 0.87 + 0.09
            im = im * (1 - 0.42 * np.clip(crack, 0, 1)[..., None]) * (0.9 + 0.17 * self.noise(7)[..., None])
        d = np.clip(1.13 - 1.05 * edge * ((self.x - 0.5) ** 2 * 1.5 + (self.y / self.tall - 0.48) ** 2 * 1.7), 0, 1)
        g = self.rng().normal(0, 1, (round(600 * self.tall), 600)).astype(F)
        g = blur(cv2.resize(g, (self.w, self.h), interpolation=cv2.INTER_AREA), 0.8 * self.w / 600)
        fibre = self.noise(8) - 0.5
        im = np.clip(im * (d * (1 + grain * (0.055 * g + 0.11 * fibre)))[..., None], 0, 1)
        halo = blur(im.astype(F), 0.02 * self.w)
        im = 1 - (1 - im) * (1 - halo * 0.15)
        self.im = np.clip((im - 0.025) * 1.05, 0, 1).astype(F)


def kuwahara(im, r):  # every spot takes the calmest of the four squares around it, which looks like brushwork
    k = (r + 1, r + 1)
    g = grey(im)
    best, out = None, None
    for ay in (0, r):
        for ax in (0, r):
            m = cv2.blur(im.astype(F), k, anchor=(ax, ay))
            gm = cv2.blur(g, k, anchor=(ax, ay))
            v = cv2.blur(g * g, k, anchor=(ax, ay)) - gm * gm
            if best is None:
                best, out = v, m
            else:
                t = v < best
                best, out = np.where(t, v, best), np.where(t[..., None], m, out)
    return out.astype(F)


STEPS = {"marble", "strata", "stained", "chart", "other", "island", "curtains", "cabinet", "scene", "sky", "deep", "paper", "room", "kaleido", "part", "portrait", "window", "disc", "ring", "glow", "rays", "stars", "fog", "snow", "water", "sea", "strings", "rings", "ledge", "dim", "turned", "border", "finish"}


def draw(plan, width=600):
    c = Canvas(width, plan["pal"], plan["seed"], plan.get("tall", 1.5))
    for step in plan["steps"]:
        assert step["do"] in STEPS
        getattr(c, step["do"])(**{k: v for k, v in step.items() if k != "do"})
    return c


def save(im, path, quality, size=None):
    im = (np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)
    if size:
        im = cv2.resize(im, size, interpolation=cv2.INTER_AREA)
    ok, data = cv2.imencode(".webp", im, [cv2.IMWRITE_WEBP_QUALITY, quality])
    assert ok
    data.tofile(path)
