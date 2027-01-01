"""Decides what goes into each picture for The 2 A.M. Ghost. paint.py draws it.

library.json says what every part and scene is about. A picture's ideas ("tags") are worked out from what is
in it, how it is put together and the colours it ended up with, so that the computer ghost can choose well.
"""
import json
import os

import numpy as np

import paint

HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(HERE, "library.json"), encoding="utf8") as f:
    LIB = json.load(f)
PARTS = {k: v.split() for k, v in LIB["parts"].items()}
SCENES = {k: v.split() for k, v in LIB["scenes"].items()}
# Colours of old paint and ink: where each starts and ends, how often, and how strong it may be
HUES = ((0.57, 0.66, 24, 1), (0.47, 0.54, 16, 0.85), (0.07, 0.12, 17, 1), (0.01, 0.05, 14, 0.9), (0.93, 0.98, 10, 0.85), (0.2, 0.32, 8, 0.55), (0.38, 0.44, 5, 0.6), (0.7, 0.8, 6, 0.65))
LIVING = {"bird", "beast", "fish", "insect", "reptile", "monster", "person"}


class Planner:
    """used: how often each part, scene and kind of picture has been kept, so that the rest get their turn."""

    def __init__(self, seed, used=None):
        self.seed, self.r, self.used = seed, np.random.default_rng(seed), used or {}
        self.taken, self.tags, self.main, self.steps = [], {}, [], []
        self.pal = self.palette()
        self.side = 1 if self.r.random() < 0.5 else -1
        self.light = (self.side, -0.7)

    # --- Chance ------------------------------------------------------------------------------------------
    def u(self, a, b):
        return float(self.r.uniform(a, b))

    def yes(self, p):
        return bool(self.r.random() < p)

    def one(self, names, kind=""):
        names = list(names)
        w = np.array([1 / (1 + self.used.get(kind + n, 0)) ** 4 for n in names], float)
        return names[int(self.r.choice(len(names), p=w / w.sum()))]

    def palette(self):
        r, hsv = self.r, paint.hsv
        low, high, _, strong = HUES[int(r.choice(len(HUES), p=np.array([x[2] for x in HUES]) / 100))]
        h = self.u(low, high)
        way = r.random()
        kh, ah = h + self.u(-0.06, 0.06), h
        warm = way < 0.55
        light = hsv(self.u(0.08, 0.15), self.u(0.1, 0.3), self.u(0.88, 0.97)) if warm else hsv(h + self.u(-0.1, 0.1), self.u(0.08, 0.3), self.u(0.86, 0.97))
        turn = r.choice([0.5, 0.42, 0.58, 0.33, 0.12]) if way > 0.2 else (0.1 - h)
        bright = (h + turn) % 1
        if 0.16 < bright < 0.44:  # a strong lime or grass green looks like plastic
            bright = 0.13 if self.yes(0.5) else 0.47
        elif 0.76 < bright < 0.93 and self.yes(0.75):  # and so does bright pink
            bright = 0.98 if self.yes(0.5) else 0.6
        pal = [hsv(kh, self.u(0.3, 0.7) * strong, self.u(0.06, 0.15)), hsv(ah, self.u(0.25, 0.7) * strong, self.u(0.3, 0.55)), light, hsv(bright, self.u(0.6, 0.88), self.u(0.72, 0.96))]
        return [[round(float(x), 4) for x in c] for c in pal]

    # --- What is in the picture --------------------------------------------------------------------------------
    def tag(self, names, weight):
        for t in names:
            if t[0] != "_" and not t.endswith("?"):
                self.tags[t] = max(self.tags.get(t, 0), weight)

    def about(self, names, weight):
        """What a thing or a place makes people think of. library.json has the plainest idea first, and each one
        after it counts for less."""
        for i, t in enumerate(x for x in names if x[0] != "_" and not x.endswith("?")):
            self.tag([t], weight * (1, 0.85, 0.65, 0.5, 0.4, 0.35)[min(i, 5)])

    def find(self, any=(), none=(), all=()):
        any, none = set(any), set(none)
        ok = [n for n, t in PARTS.items() if n not in self.taken and (not any or any & set(t)) and not none & set(t) and set(all) <= set(t) and not any_same(n, self.taken)]
        if not ok:
            ok = [n for n in PARTS if n not in self.taken]
        n = self.one(ok)
        self.taken.append(n)
        return n

    def scene(self, any=(), none=(), weight=0.7, kind="scene"):
        any = set(any)
        ok = [n for n, t in SCENES.items() if n not in self.taken and (not any or any & set(t)) and not set(none) & set(t)] or list(SCENES)
        n = self.one(ok, "scene:")
        self.taken.append(n)
        self.about(SCENES[n], weight)
        return n

    def box(self, low=0.75):
        return [self.u(0, 1), self.u(0, 1), self.u(low, 1)]

    def do(self, what, **k):
        self.steps.append({"do": what, **k})

    def put(self, name, x, y, h, weight=1.0, most=0.92, main=False, base=None, **k):
        """base: where it stands. Wide things are made smaller until they fit."""
        w = paint.shape(name)
        h = min(h, most / w)
        if base is not None:
            y = base - h / 2
        if weight:
            self.about(PARTS[name], weight * min(1, max(0.3, (h * h * w) ** 0.5 / 0.5)))  # small things are easily missed
        if main:
            self.main.append(name)
        k.setdefault("flip", self.yes(0.5))
        if "_text" in PARTS[name]:  # letters and clock faces must not be mirrored
            k["flip"] = False
        self.do("part", name=name, x=x, y=y, h=h, light=self.light, main=main, **k)
        return h, h * w

    def tint(self, p=0.35):
        return self.r.choice(["accent", "deep"]) if self.yes(p) else None

    # --- Backgrounds ------------------------------------------------------------------------------------------
    def back(self, kinds=("scene", "scene", "scene", "sky", "room"), **k):
        kind = kinds[int(self.r.integers(len(kinds)))]
        if kind in ("scene", "sky") and self.yes(0.24):
            kind = str(self.r.choice(["strata", "strata", "stained"]))
        if kind == "scene":
            self.do("scene", name=self.scene(**k), box=self.box(), flip=self.yes(0.5), keep=self.keep(), soft=self.u(0.002, 0.007) if self.yes(0.35) else 0, dim=self.u(0.8, 1))
        elif kind == "sky" and self.yes(0.55):  # a painted one, out of focus
            self.do("scene", name=self.scene(any=["sky", "sea", "fog", "sun", "night", "storm", "mountain"], weight=0.3), box=[self.u(0, 1), self.u(0, 0.3), self.u(0.35, 0.7)], flip=self.yes(0.5), keep=self.u(0.5, 1), soft=self.u(0.015, 0.05), dim=self.u(0.75, 1))
            self.tag(["sky"], 0.5)
            if self.yes(0.4):
                self.do("stars", n=int(self.r.integers(60, 200)), low=1.0)
                self.tag(["star", "night"], 0.5)
        elif kind == "sky":
            self.do("sky", low=self.u(0.3, 0.8), clouds=self.u(0.2, 1))
            if self.yes(0.6):
                self.do("stars", n=int(self.r.integers(60, 260)), low=1.1)
                self.tag(["star", "night"], 0.5)
            self.tag(["sky"], 0.5)
        elif kind == "deep":
            self.do("deep")
            self.tag(["water", "sea"], 0.8)
        elif kind == "room":
            wall = self.r.choice(["motif", "motif", "panels", "stripes"])
            motif = self.find(none=["person", "building"]) if wall == "motif" else None
            self.do("room", wall=str(wall), motif=motif, floor="checks" if self.yes(0.6) else "boards", at=self.u(0.95, 1.12))
            self.tag(["house"], 0.5)
            if motif:
                self.about(PARTS[motif], 0.3)
        elif kind == "paper" and self.yes(0.6):
            kind = "marble"
            self.do("marble", bands=self.u(2.5, 7), warm=self.u(0.1, 0.6))
        elif kind == "paper":
            self.do("paper", dark=self.yes(0.4))
        elif kind == "strata":
            n = int(self.r.integers(3, 5))
            self.do("strata", strips=[{"name": self.scene(weight=0.35), "box": self.box(0.6), "flip": self.yes(0.5), "keep": self.keep(), "y": 1.5 * i / n + self.u(-0.08, 0.08), "slope": self.u(-0.25, 0.25)} for i in range(n)])
        elif kind == "stained":
            self.do("scene", name=self.scene(weight=0.4), box=self.box(0.6), flip=self.yes(0.5), keep=self.u(0.5, 0.95))
            self.do("stained", n=int(self.r.integers(70, 260)))
            self.tag(["glass", "church"], 0.5)
        elif kind == "kaleido":
            self.do("kaleido", name=self.scene(weight=0.3), n=int(self.r.choice([5, 6, 8, 10])), box=self.box(0.4), turn=self.u(0, 6), keep=self.keep())
            self.tag(["many", "round"], 0.4)
        return kind

    def keep(self):  # how much of a painting's own colours stay
        return self.u(0.0, 0.2) if self.yes(0.25) else self.u(0.5, 1)

    def heaven(self, x=None, y=None, big=False):  # something in the sky
        x, y = self.u(0.2, 0.8) if x is None else x, self.u(0.2, 0.45) if y is None else y
        k = str(self.r.choice(["moon", "moon", "crescent", "eclipse", "sun"]))
        self.do("disc", x=x, y=y, r=self.u(0.16, 0.28) if big else self.u(0.07, 0.15), kind=k)
        self.tag({"moon": ["moon", "night"], "crescent": ["moon", "night"], "eclipse": ["sun", "dark"], "sun": ["sun"]}[k], 0.8)
        return x, y

    def air(self):  # weather over everything
        p = self.r.random()
        if p < 0.1:
            self.do("snow", n=int(self.r.integers(150, 380)))
            self.tag(["snow"], 0.8)
        elif p < 0.18:
            self.do("snow", n=int(self.r.integers(200, 380)), rain=True)
            self.tag(["storm", "water"], 0.6)
        elif p < 0.5:
            self.do("fog", y=self.u(0.9, 1.35), h=self.u(0.08, 0.2), p=self.u(0.5, 1))
            self.tag(["fog"], 0.35)

    def finish(self, kinds=None):
        k = str(self.r.choice(kinds or ["collage"] * 5 + ["oil"] * 4 + ["print"] * 2 + ["chalk"] * 2 + ["fresco"] * 2 + ["plate"] * 2 + ["blue"]))
        self.do("finish", kind=k, edge=self.u(0.5, 1.1), grain=self.u(0.5, 1.2))
        if self.yes(0.2):
            self.do("border", kind=str(self.r.choice(["line", "paper", "gold"])))
        self.medium = k

    def done(self, kind):
        return {"seed": int(self.seed), "kind": kind, "pal": self.pal, "steps": self.steps, "tags": {t: round(w, 2) for t, w in self.tags.items()}, "main": self.main, "parts": [t for t in self.taken if t in PARTS], "scenes": [t for t in self.taken if t in SCENES]}


def any_same(name, taken):  # "raven" and "raven_2" are the same thing
    base = name.rstrip("0123456789").rstrip("_")
    return any(t.rstrip("0123456789").rstrip("_") == base for t in taken)


# --- The kinds of picture -----------------------------------------------------------------------------------------------
def colossus(p):  # something huge behind the horizon, and something small in front
    p.back(("scene", "scene", "scene", "sky"))
    if p.yes(0.5):
        p.heaven()
    g = p.u(1.12, 1.3)
    p.put(p.find(none=["building"]), p.u(0.4, 0.6), 0, p.u(0.85, 1.12), base=g, fog=p.u(0.12, 0.4), main=True, style="dark" if p.yes(0.15) else "ink")
    p.do("fog", y=g - 0.06, h=p.u(0.1, 0.2), p=1)
    p.put(p.find(), p.u(0.18, 0.82), 0, p.u(0.2, 0.34), 0.7, base=p.u(1.34, 1.42), tint=p.tint(0.7), most=0.5)
    p.tag(["giant"], 0.8)


def moonlit(p):  # before a great moon or sun
    p.back(("scene", "scene", "sky"))
    x, y = p.heaven(p.u(0.35, 0.65), p.u(0.42, 0.62), big=True)
    g = p.u(1.1, 1.28)
    p.put(p.find(any=LIVING | {"ship", "building", "tree"}), x + p.u(-0.06, 0.06), 0, p.u(0.55, 0.85), base=g, main=True, style="dark" if p.yes(0.45) else "ink", tint=p.tint(0.2))
    p.do("fog", y=g, h=0.1, p=0.9)
    if p.yes(0.6):
        p.put(p.find(), p.u(0.15, 0.85), 0, p.u(0.2, 0.32), 0.6, base=p.u(1.34, 1.42), tint=p.tint(0.6), most=0.45)


def inside(p):  # shut in something
    p.back(("scene", "room", "sky", "paper"))
    p.do("dim", p=0.55, y=0.75, r=0.9)
    jar = p.find(any=["_in"])
    h = min(p.u(1.0, 1.2), 0.86 / paint.shape(jar))
    y = 1.3 - h / 2
    p.put(jar, 0.5, y, h, 0.8, style="ink", most=0.9, flip=False)
    p.do("glow", x=0.5, y=y, r=0.22, p=0.55)
    p.put(p.find(any=LIVING | {"ship", "tree", "building", "flower"}, none=["_in"]), 0.5, y + h * 0.1, h * 0.52, most=0.44, main=True, tint=p.tint(0.6))
    p.put(jar, 0.5, y, h, 0, style="glass", most=0.9, flip=False, shadow=False, alpha=0.3)
    p.tag(["trapped"], 0.9)
    if p.yes(0.5):
        p.put(p.find(), 0.5 + p.side * 0.34, 0, p.u(0.16, 0.26), 0.5, base=1.43, most=0.3)


def swarm(p):  # a flock round something
    p.back(("scene", "sky", "paper", "room"))
    p.put(p.find(none=["_flock"]), 0.5, 0, p.u(0.6, 0.85), base=p.u(1.22, 1.38), main=True)
    f = p.find(any=["_flock"])
    n = int(p.r.integers(7, 16))
    turn = p.u(0, 6)
    w = paint.shape(f)
    for i in range(n):
        q = i / n
        a = turn + q * p.u(5, 7)
        s = p.u(0.06, 0.2) * (1.15 - 0.6 * q)
        p.put(f, 0.5 + np.cos(a) * (0.16 + 0.34 * q), 0.5 + np.sin(a) * (0.12 + 0.4 * q), s / max(w, 0.6), 0.8 if i == 0 else 0, rot=p.u(-50, 50), fog=0.35 * (1 - q), tint="accent" if p.yes(0.25) else None, shadow=False)
    p.tag(["many", "flying"], 0.6)


def procession(p):  # a line of them, walking
    g = p.u(1.05, 1.25)
    p.back(("scene", "scene", "sky"))
    if p.yes(0.7):
        p.heaven(y=p.u(0.25, 0.5), big=p.yes(0.5))
    same = p.yes(0.45)
    n = int(p.r.integers(3, 6))
    first = p.find(any=["person", "beast", "bird", "monster"])
    dark = p.yes(0.55)
    flip = p.yes(0.5)
    for i in range(n):
        q = first if same or i == 0 else p.find(any=["person", "beast", "bird", "monster"])
        h = 0.34 + 0.05 * np.sin(i * 2.1)
        p.put(q, 0.5 + (i - (n - 1) / 2) * 0.94 / n, 0, h, (1 if i == 0 else 0.7) if (i == 0 or not same) else 0, base=g + 0.02 * np.sin(i * 1.7), flip=flip, most=0.95 / n * 1.15, style="dark" if dark else "ink", main=i == 0)
    p.do("fog", y=g, h=0.07, p=0.7)
    p.tag(["many", "travel", "crowd"], 0.7)


def reflection(p):  # the water shows something else
    y = p.u(0.78, 0.92)
    p.back(("scene", "scene", "sky"))
    if p.yes(0.6):
        p.heaven(y=p.u(0.18, 0.35))
    a, b = p.find(any=LIVING | {"building", "tree", "ship"}), p.find(any=LIVING | {"building", "tree", "ship", "blade", "bone"})
    p.do("water", y=y)
    h = p.u(0.45, 0.62)
    p.put(a, 0.5, 0, h, base=y + 0.015, main=True, shadow=False)
    hb = min(h, 0.9 / paint.shape(b))
    p.put(b, 0.5, y + hb / 2, hb, 0.9, flipv=True, alpha=0.78, ripple=0.008, shadow=False, tint="deep")
    p.tag(["double", "water"], 0.8)


def opening(p):  # through a window, a keyhole or a tear
    p.back(("room", "paper", "scene", "kaleido"), weight=0.2)
    p.do("dim", p=0.5, y=0.7, r=0.9)
    k = str(p.r.choice(["arch", "keyhole", "oval", "diamond", "torn", "square"]))
    w, h = {"arch": (0.6, 0.95), "keyhole": (0.72, 1.1), "oval": (0.72, 1.0), "diamond": (0.86, 1.2), "torn": (0.72, 1.0), "square": (0.62, 0.86)}[k]
    p.do("window", kind=k, x=0.5, y=0.66, w=w, h=h, name=p.scene(weight=0.9), box=p.box(0.55), flip=p.yes(0.5), keep=p.keep(), rim="light" if k in ("keyhole", "torn") and p.yes(0.6) else "dark" if k == "torn" else "gold")
    p.put(p.find(), 0.5 + p.u(-0.1, 0.1), 0, p.u(0.5, 0.75), base=p.u(1.18, 1.36), main=True, most=0.75, tint=p.tint(0.25))
    p.tag({"keyhole": ["secret", "door"], "arch": ["door"], "square": ["window"]}.get(k, ["secret"]), 0.6)


def exposure(p):  # a shape with another world inside it
    p.back(("sky", "paper", "scene", "kaleido"), weight=0.25)
    if p.yes(0.4):
        p.heaven()
    p.put(p.find(any=LIVING | {"building", "tree", "ship", "glass"}), 0.5, 0, p.u(0.95, 1.2), base=p.u(1.28, 1.42), main=True, style="filled", fill=p.scene(weight=0.9), box=p.box(0.5))
    if p.yes(0.5):
        p.put(p.find(), p.u(0.2, 0.8), 0, p.u(0.18, 0.28), 0.6, base=1.42, most=0.4, tint="accent")


def tower(p):  # one on top of another
    p.back(("scene", "sky", "room", "paper"))
    y, n = p.u(1.36, 1.43), int(p.r.integers(3, 6))
    hs = [p.u(0.8, 1.1) ** 1 * (1.12 / n) for _ in range(n)]
    for i in range(n):
        q = p.find(none=["building", "_thin"]) if i else p.find(any=["beast", "person", "reptile", "monster", "wheel", "_base"])
        h, _ = p.put(q, 0.5 + p.u(-0.03, 0.03), 0, hs[i] * (1.25 if i == 0 else 1), 1 if i == 0 else 0.8, base=y, rot=p.u(-6, 6), most=0.62 - 0.07 * i, main=i == 0, tint=p.tint(0.35))
        y -= h * 0.86
    p.tag(["stacked", "tall"], 0.8)


def rain(p):  # things fall from the sky
    p.back(("scene", "scene", "sky"))
    f = p.find(none=["building", "person", "ship"])
    second = p.find(none=["building", "person", "ship"]) if p.yes(0.4) else f
    w = paint.shape(f)
    for i in range(int(p.r.integers(9, 18))):
        d = p.u(0, 1)
        q = f if p.yes(0.65) else second
        p.put(q, p.u(0.04, 0.96), p.u(0.02, 0.98), (0.07 + 0.15 * d) / max(w, 0.55), 0.9 if i == 0 else 0.6 if q == second else 0, rot=p.u(-180, 180), fog=0.45 * (1 - d), shadow=False, tint="accent" if p.yes(0.2) else None, most=0.3)
    p.put(p.find(any=LIVING | {"building"}), p.u(0.38, 0.62), 0, p.u(0.38, 0.55), base=p.u(1.3, 1.42), main=True, most=0.7)
    p.tag(["falling", "many"], 0.8)


def hanging(p):  # on strings
    p.back(("room", "scene", "sky", "paper"))
    n = int(p.r.integers(3, 6))
    xs = [(i + 0.5) / n + p.u(-0.04, 0.04) for i in range(n)]
    things = [p.find(none=["building", "ship"]) for _ in range(n)]
    ends = []
    for x, q in zip(xs, things):
        h = min(p.u(0.26, 0.42), 1.05 / n / paint.shape(q))
        ends.append((q, x, p.u(0.25, 0.85), h))
    p.do("strings", lines=[[x + p.u(-0.02, 0.02), -0.02, x, y + h * 0.04, 0] for _, x, y, h in ends])
    for i, (q, x, y, h) in enumerate(ends):
        p.put(q, x, y + h / 2, h, 1 if i == 0 else 0.7, rot=p.u(-9, 9), most=1.1 / n, main=i == n // 2, tint=p.tint(0.4))
    if p.yes(0.6):
        p.put(p.find(any=LIVING), p.u(0.3, 0.7), 0, p.u(0.26, 0.4), 0.8, base=1.43, most=0.6)
    p.tag(["rope"], 0.8)


def still(p):  # things on a table
    p.back(("room", "scene", "paper", "sky"), weight=0.25)
    y = p.u(1.08, 1.2)
    p.do("dim", p=0.65, y=0.85, r=0.75)
    p.do("glow", x=0.5 - p.side * 0.25, y=0.5, r=0.35, p=0.3)
    p.do("ledge", y=y, cloth=p.yes(0.5))
    n = int(p.r.integers(3, 5))
    order = sorted(range(n), key=lambda i: abs(i - (n - 1) / 2), reverse=False)
    for i in order:
        q = p.find(none=["building", "ship", "person"])
        big = i == order[0]
        p.put(q, 0.5 + (i - (n - 1) / 2) * 0.78 / n + p.u(-0.03, 0.03), 0, p.u(0.6, 0.8) if big else p.u(0.28, 0.48), 1 if big else 0.8, base=y + (0.06 if big else p.u(0.12, 0.22)), most=0.52 if big else 0.36, main=big, tint=p.tint(0.45))


def carried(p):  # hanging under something that flies
    p.back(("scene", "scene", "sky"))
    f = p.find(any=["_lift"])
    hf, wf = p.put(f, 0.5, p.u(0.42, 0.5), p.u(0.42, 0.58), 0.9, most=0.78, main=True)
    q = p.find(none=["_lift"])
    h = min(p.u(0.34, 0.5), 0.6 / paint.shape(q))
    w = h * paint.shape(q)
    y = p.u(0.88, 0.96)
    p.steps.insert(-1, {"do": "strings", "lines": [[0.5 + s * wf * 0.3, 0.48, 0.5 + s * w * 0.28, y + h * 0.25, 0.01 * s] for s in (-1, -0.33, 0.33, 1)]})
    p.put(q, 0.5, y + h / 2, h, 1, rot=p.u(-6, 6))
    p.tag(["flying", "rope", "sky"], 0.7)


def diagram(p):  # a page from a strange old book
    p.do("paper", dark=p.yes(0.5))
    y = p.u(0.62, 0.76)
    dark = p.steps[-1]["dark"]
    col = 2 if dark else 0
    p.do("rings", x=0.5, y=y, r=p.u(0.4, 0.47), n=int(p.r.integers(3, 6)), ticks=int(p.r.choice([24, 36, 60, 72, 96])), colour=col, star=int(p.r.choice([0, 5, 6, 7, 8, 9])))
    if p.yes(0.5):
        p.do("rays", x=0.5, y=y, p=0.25, n=int(p.r.integers(8, 20)))
    p.put(p.find(), 0.5, y, p.u(0.5, 0.68), most=0.66, main=True, tint=p.tint(0.5), flip=False, style="gold" if p.yes(0.25) else "ink")
    n = int(p.r.choice([3, 4, 4, 6]))
    small = [p.find(none=["person", "building"]) for _ in range(min(n, 4))]
    for i in range(n):
        a = 2 * np.pi * i / n + (np.pi / 4 if n == 4 else np.pi / 2)
        q = small[i % len(small)]
        p.put(q, 0.5 + np.cos(a) * 0.38, min(1.36, y + np.sin(a) * (0.58 if n == 4 else 0.5)), 0.19, 0.5 if i < len(small) else 0, most=0.19, shadow=False)
    p.tag(["science", "magic", "round"], 0.4)


def shadow(p):  # what it casts isn't what it is
    p.back(("room",))
    p.do("glow", x=0.5 - p.side * 0.42, y=1.0, r=0.3, p=0.6)
    big, small = p.find(any=LIVING | {"blade", "building", "horn"}), p.find(none=["building"])
    p.put(big, 0.5 + p.side * 0.12, 0.55, p.u(0.85, 1.05), 0.9, style="shadow", most=0.95, alpha=p.u(0.85, 1.0), main=True)
    p.main.append(small)
    p.put(small, 0.5 - p.side * 0.12, 0, p.u(0.3, 0.44), base=p.u(1.3, 1.38), most=0.5, tint=p.tint(0.5))
    p.tag(["shadow", "secret"], 0.9)


def deep(p):  # under the sea
    p.back(("deep",))
    p.put(p.find(any=["building", "ship", "person", "bone", "gold", "machine"]), p.u(0.38, 0.62), 0, p.u(0.6, 0.85), base=p.u(1.36, 1.46), main=True, fog=0.18, tint="deep" if p.yes(0.4) else None, rot=p.u(-9, 9))
    for i in range(int(p.r.integers(2, 4))):
        p.put(p.find(any=["fish", "shell", "_sea"]), p.u(0.2, 0.8), p.u(0.2, 0.85), p.u(0.16, 0.34), 0.8, most=0.5, rot=p.u(-16, 16), fog=p.u(0, 0.4), shadow=False, tint="accent" if p.yes(0.4) else None)
    p.do("fog", y=1.42, h=0.14, p=0.6)


def afloat(p):  # half under water
    p.back(("scene", "scene", "sky"))
    if p.yes(0.6):
        p.heaven()
    y = p.u(0.95, 1.1)
    p.put(p.find(none=["fish"]), 0.5, 0, p.u(0.65, 0.9), base=y + p.u(0.1, 0.25), main=True, rot=p.u(-9, 9))
    p.do("sea", y=y, rough=p.u(0.2, 1))
    p.tag(["sea", "water"], 0.9)
    if p.yes(0.6):
        p.put(p.find(any=["fish", "ship", "_sea", "bird"]), p.u(0.2, 0.8), 0, p.u(0.16, 0.28), 0.7, base=p.u(1.25, 1.38), most=0.42, shadow=False)


def heavens(p):  # drawn in stars
    if p.yes(0.5):
        p.do("sky", low=p.u(0.1, 0.4), clouds=p.u(0.1, 0.5))
    else:
        p.back(("scene",))
        p.do("dim", p=0.75, y=1.5, r=1.1)
    p.do("stars", n=int(p.r.integers(160, 340)), low=1.2)
    p.put(p.find(), 0.5, p.u(0.52, 0.62), p.u(0.75, 0.95), most=0.9, style="glow", main=True, shadow=False, tint="accent" if p.yes(0.25) else None)
    p.put(p.find(any=LIVING | {"building", "tree", "ship"}), p.u(0.25, 0.75), 0, p.u(0.22, 0.36), 0.8, base=p.u(1.36, 1.44), style="dark", most=0.6)
    p.tag(["star", "night", "sky"], 0.8)


def cardlike(p):  # a playing card, the same both ways up
    p.back(("paper", "paper", "room", "kaleido"), weight=0.2)
    if p.yes(0.5):
        p.do("rings", x=0.5, y=0.42, r=0.3, n=3, ticks=48, colour=3, star=int(p.r.choice([0, 6, 8])))
    p.put(p.find(), 0.5, 0, p.u(0.62, 0.78), base=0.78, most=0.8, main=True, tint=p.tint(0.5))
    p.put(p.find(), 0.5 + p.side * 0.33, 0.24, 0.2, 0.6, most=0.22)
    p.do("turned")
    p.do("border", kind=str(p.r.choice(["line", "gold", "paper"])))
    p.tag(["double", "game"], 0.5)


def wheel(p):  # round and round
    p.back(("sky", "paper", "kaleido", "room"), weight=0.2)
    y = p.u(0.66, 0.78)
    a, n = p.find(none=["building"]), int(p.r.integers(6, 11))
    turn = p.u(0, 360)
    p.do("rings", x=0.5, y=y, r=0.47, n=2, ticks=n * 4, colour=2)
    for i in range(n):
        d = turn + 360 * i / n
        t = np.radians(d)
        p.put(a, 0.5 + np.sin(t) * 0.3, y - np.cos(t) * 0.3, 0.32, 0.9 if i == 0 else 0, rot=-d, flip=False, most=0.22, shadow=False, tint="accent" if i % 2 else None, main=i == 0)
    p.put(p.find(), 0.5, y, 0.34, 0.9, most=0.32)
    p.tag(["many", "round", "wheel"], 0.7)


def parade(p):  # a portrait of no one: a picture hanging in a room
    p.back(("room",))
    k = str(p.r.choice(["oval", "square", "arch"]))
    p.do("window", kind=k, x=0.5, y=0.5, w=p.u(0.58, 0.7), h=p.u(0.72, 0.82), name=p.scene(weight=0.6), box=p.box(0.5), flip=p.yes(0.5), keep=p.keep(), rim="gold", bright=0.95)
    p.put(p.find(any=LIVING), 0.5, 0, 0.56, base=0.86, most=0.52, main=True, clip=0.84)
    p.put(p.find(), 0.5 + p.side * p.u(0.12, 0.3), 0, p.u(0.3, 0.45), 0.8, base=p.u(1.32, 1.42), most=0.5, tint=p.tint(0.5))
    p.tag(["secret"], 0.4)


def crossing(p):  # a small traveller in a great landscape, and something in the sky that shouldn't be
    p.do("scene", name=p.scene(weight=0.9), box=p.box(0.85), flip=p.yes(0.5), keep=p.u(0.5, 0.95))
    p.put(p.find(none=["building"]), 0.5 + p.side * p.u(0.0, 0.2), p.u(0.36, 0.5), p.u(0.4, 0.6), most=0.72, fog=p.u(0.2, 0.45), alpha=p.u(0.75, 0.95), rot=p.u(-14, 14), main=True, shadow=False)
    p.put(p.find(any=LIVING | {"ship", "wheel", "travel"}), 0.5 - p.side * p.u(0.05, 0.25), 0, p.u(0.22, 0.34), 0.8, base=p.u(1.22, 1.4), most=0.5)
    p.tag(["sky"], 0.4)


def hybrid(p):  # the top of one thing on the bottom of another
    p.back(("scene", "scene", "sky", "paper", "room"))
    p.do("dim", p=0.4, y=0.75, r=0.95)
    a, b = p.find(any=LIVING, none=["_flock", "fish"]), p.find(none=["_thin", "_flock"])
    best = None
    for qa in (0.35, 0.45, 0.55):  # cut each where the widths are most alike
        for qb in (0.3, 0.4, 0.5, 0.6):
            (ca, wa), (cb, wb) = paint.across(a, qa), paint.across(b, qb)
            if wa and wb:
                off = abs(np.log(wa / wb))
                if best is None or off < best[0]:
                    best = (off, qa, qb, ca, wa, cb, wb)
    _, qa, qb, ca, wa, cb, wb = best or (0, 0.5, 0.5, 0.5, 0.3, 0.5, 0.3)
    s = float(np.clip(wa / wb, 0.5, 2))
    total = qa + (1 - qb) * s
    h = min(p.u(1.0, 1.2) / total, 0.92 / max(paint.shape(a), paint.shape(b) * s))
    cut = p.u(1.36, 1.43) - (1 - qb) * s * h
    fa, fb = p.yes(0.5), p.yes(0.5)
    if fa:
        ca = 1 - ca
    if fb:
        cb = 1 - cb
    hb, t = h * s, p.tint(0.5)
    p.put(b, 0.5 + (0.5 - cb) * hb * paint.shape(b), cut + (0.5 - qb) * hb, hb, 0.9, most=9, flip=fb, top=cut, tint=t)
    p.put(a, 0.5 + (0.5 - ca) * h * paint.shape(a), cut + (0.5 - qa) * h, h, 1, most=9, flip=fa, clip=cut, main=True, shadow=False)
    w = max(wa * h, wb * hb) / 2
    p.do("strings", lines=[[0.5 - w, cut, 0.5 + w, cut, 0.004]], wide=0.006, colour=3, p=0.9)
    p.tag(["double", "monster", "magic"], 0.45)


def cabinet(p):  # a cabinet of curiosities
    cols, rows = (2, 3) if p.yes(0.5) else (3, 3) if p.yes(0.5) else (2, 4)
    p.do("cabinet", cols=cols, rows=rows)
    cw, ch = 0.9 / cols, 1.38 / rows
    star = int(p.r.integers(cols * rows))
    for i in range(cols * rows):
        x, y = 0.05 + cw * (i % cols + 0.5), 0.06 + ch * (i // cols + 1) - 0.016
        p.put(p.find(none=["building"]), x, 0, ch * p.u(0.72, 0.9), 0.9 if i == star else 0.5, base=y, most=cw * 0.84, main=i == star, tint=p.tint(0.55), style="gold" if i == star and p.yes(0.5) else "ink")
    p.tag(["many", "house"], 0.4)


def stage(p):  # a play with a strange cast
    p.back(("scene",))
    p.do("dim", p=0.5, y=0.8, r=0.8)
    p.do("rays", x=0.5, y=0.05, p=0.25, n=9)
    p.do("ledge", y=1.24)
    p.put(p.find(any=LIVING), 0.5 + p.side * 0.1, 0, p.u(0.6, 0.78), base=1.34, most=0.62, main=True)
    p.put(p.find(none=["building"]), 0.5 - p.side * 0.2, 0, p.u(0.26, 0.42), 0.8, base=1.4, most=0.4, tint=p.tint(0.6))
    p.do("curtains", wide=p.u(0.15, 0.24))
    p.tag(["theatre", "crowd"], 0.8)


def split(p):  # one thing, in two worlds
    p.do("scene", name=p.scene(weight=0.6), box=p.box(0.6), flip=p.yes(0.5), keep=p.keep())
    p.do("other", name=p.scene(weight=0.6), slope=p.u(-0.35, 0.35), box=p.box(0.6), flip=p.yes(0.5), keep=p.keep())
    a = p.find(none=["_thin"])
    h, y, flip = p.u(0.85, 1.1), p.u(1.3, 1.42), p.yes(0.5)
    other = str(p.r.choice(["dark", "glow", "gold", "ink"]))
    p.put(a, 0.5, 0, h, base=y, half=0, flip=flip, main=True)
    p.put(a, 0.5, 0, h, 0, base=y, half=1, flip=flip, style=other, tint="accent" if other == "ink" else None)
    p.tag(["double"], 0.8)


def island(p):  # ground that floats in the air
    p.back(("scene", "sky", "sky"))
    if p.yes(0.5):
        p.heaven()
    y, w = p.u(0.78, 0.95), p.u(0.62, 0.85)
    p.do("island", x=0.5, y=y, w=w, name=p.scene(any=["mountain", "cave", "forest", "field", "ruin"], weight=0.3), box=p.box(0.5), keep=p.keep())
    p.put(p.find(any=LIVING | {"building", "tree", "ship"}), 0.5 - p.side * 0.06, 0, p.u(0.42, 0.62), base=y + 0.035, most=w * 0.8, main=True)
    p.put(p.find(), 0.5 + p.side * w * 0.3, 0, p.u(0.16, 0.26), 0.7, base=y + 0.045, most=w * 0.36, tint=p.tint(0.6))
    if p.yes(0.5):
        q = p.find(none=["building", "ship"])
        hh = min(0.24, 0.34 / paint.shape(q))
        x = 0.5 + p.side * p.u(0, 0.16)
        p.do("strings", lines=[[x, y + 0.1, x, 1.14 + hh * 0.05, 0]])
        p.put(q, x, 1.14 + hh / 2, hh, 0.6, most=0.36)
    p.tag(["flying", "sky"], 0.6)


def echo(p):  # the same again, smaller and smaller
    p.back(("scene", "paper", "kaleido", "sky"), weight=0.35)
    a = p.find(none=["_thin", "_flock"])
    n, q, flip = int(p.r.integers(4, 7)), p.u(0.6, 0.72), p.yes(0.5)
    h = min(p.u(0.75, 0.95), 0.62 / paint.shape(a))
    w, line, end = h * paint.shape(a), [], 0.5 + p.side * p.u(0.3, 0.42)
    x, base = 0.5 - p.side * (0.46 - w / 2), 1.38
    for i in range(n):  # all in one line, towards a point far away
        line.append((x, base, h))
        x, base, h, w = x + (end - x) * (1 - q), base + (0.62 - base) * (1 - q), h * q, w * q
    for i, (x, base, h) in reversed(list(enumerate(line))):
        p.put(a, x, 0, h, 1 if i == 0 else 0, flip=flip, tint=[None, "accent", "deep"][i % 3], main=i == 0, base=base, fog=0.1 * i, most=0.95)
    p.tag(["many", "double"], 0.8)


def seachart(p):  # a map of somewhere that isn't
    x, y = 0.5 + p.side * 0.25, p.u(0.24, 0.34)
    p.do("chart", land=p.u(0.5, 0.64), x=x, y=y)
    a = p.find(any=["fish", "ship", "_sea", "monster"])
    p.put(a, 0.5 - p.side * 0.08, p.u(0.8, 0.9), p.u(0.5, 0.66), most=0.74, main=True, tint=p.tint(0.5), shadow=False)
    for _ in range(int(p.r.integers(2, 4))):
        p.put(p.find(none=["_base"]), p.u(0.16, 0.84), p.u(0.18, 1.36), p.u(0.14, 0.22), 0.5, most=0.24, shadow=False, tint=p.tint(0.5))
    p.tag(["travel", "sea", "writing"], 0.7)


KINDS = {f.__name__: f for f in (hybrid, cabinet, stage, split, island, echo, seachart, colossus, moonlit, inside, swarm, procession, reflection, opening, exposure, tower, rain, hanging, still, carried, diagram, shadow, deep, afloat, heavens, cardlike, wheel, parade, crossing)}
PLAIN = {"diagram", "cardlike", "wheel", "cabinet", "seachart"}  # no weather on these


def dream(seed, used=None):
    p = Planner(seed, used)
    kind = p.one(KINDS, "kind:")
    KINDS[kind](p)
    if kind not in PLAIN:
        p.air()
    p.finish()
    plan = p.done(kind)
    plan["medium"] = p.medium
    return plan
