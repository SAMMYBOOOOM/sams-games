"""The night's suspects, places and objects for The 2 A.M. Ghost. What each one is stays the same, and so does
its name on the page (site/ghost/names.js), but it is painted afresh every night."""
import numpy as np

from plan import LIB, PARTS, SCENES, Planner

TALL = 1.25
CASES = LIB["cases"]
FACES = LIB["faces"]  # where the head is in each portrait: across, down, and how tall it is


class Card(Planner):
    def start(self, tags):
        self.about(tags.split(), 1)

    def have(self, names):
        return [n for n in names if n in PARTS]

    def ready(self, stage, key):
        kind = str(self.r.choice(["collage"] * 4 + ["oil"] * 4 + ["chalk", "fresco", "print"]))
        self.do("finish", kind=kind, edge=self.u(0.5, 0.9), grain=self.u(0.5, 1))
        return {**self.done(key), "tall": TALL, "stage": stage}


def suspect(key, seed, taken):
    it = CASES["suspects"][key]
    p = Card(seed)
    p.start(it["tags"])
    own = p.have(it["parts"])
    wall = p.r.random()
    if wall < 0.5 or not it.get("scenes"):
        motif = own[int(p.r.integers(len(own)))] if own else None
        p.do("room", wall="motif" if motif and p.yes(0.75) else str(p.r.choice(["panels", "stripes"])), motif=motif, floor="boards", at=1.04)
    else:
        p.do("scene", name=str(p.r.choice(it["scenes"])), box=p.box(), flip=p.yes(0.5), keep=p.keep(), soft=0.006, dim=0.75)
    faces = [f for f in FACES if f not in taken] or list(FACES)
    face = str(p.r.choice(faces))
    taken.add(face)
    kind = str(p.r.choice(["oval", "oval", "arch", "square"]))
    w = {"oval": 0.66, "arch": 0.6, "square": 0.58}[kind]
    p.do("portrait", name=face, x=0.5 - p.side * 0.06, y=0.5, w=w, h=w * 1.25, kind=kind, keep=p.u(0.6, 0.92), head=FACES[face])
    if own:
        first = own[0] if p.yes(0.6) else own[int(p.r.integers(len(own)))]
        rest = [o for o in own if o != first]
        p.put(first, 0.5 + p.side * 0.3, 0, p.u(0.46, 0.56), 0, base=1.2, most=0.42, main=True, tint=p.tint(0.5))
        if rest:
            q = rest[int(p.r.integers(len(rest)))]
            p.put(q, 0.5 - p.side * 0.33, 0, p.u(0.3, 0.4), 0, base=1.21, most=0.34, tint=p.tint(0.5))
    return p.ready(0, key), face


def place(key, seed, taken):
    it = CASES["places"][key]
    p = Card(seed)
    p.start(it["tags"])
    sc = [s for s in it["scenes"] if s in SCENES]
    name = str(p.r.choice([s for s in sc if s not in taken] or sc))  # two places must never look the same
    taken.add(name)
    p.about(SCENES[name], 0.5)
    p.do("scene", name=name, box=p.box(0.82), flip=p.yes(0.5), keep=p.u(0.6, 1) if p.yes(0.8) else p.u(0.1, 0.4))
    if p.yes(0.25):
        p.air()
    own = p.have(it.get("parts", []))
    if own and p.yes(0.5):
        p.put(own[int(p.r.integers(len(own)))], p.u(0.25, 0.75), 0, p.u(0.26, 0.4), 0, base=p.u(1.08, 1.18), most=0.5)
    return p.ready(1, key)


def thing(key, seed):
    it = CASES["objects"][key]
    p = Card(seed)
    p.start(it["tags"])
    own = p.have(it["parts"])
    how = p.r.random()
    if how < 0.45:
        p.back(("room", "paper", "sky"), weight=0)
        p.do("dim", p=0.6, y=0.7, r=0.75)
        p.do("glow", x=0.5 - p.side * 0.2, y=0.45, r=0.32, p=0.35)
        p.do("ledge", y=p.u(0.95, 1.02), cloth=p.yes(0.6))
        base = 1.1
    elif how < 0.75:
        p.do("paper", dark=p.yes(0.5))
        p.do("rings", x=0.5, y=0.6, r=p.u(0.42, 0.47), n=int(p.r.integers(2, 5)), ticks=int(p.r.choice([24, 48, 60])), colour=2 if p.steps[-1]["dark"] else 0, star=int(p.r.choice([0, 0, 6, 8])))
        base = None
    else:
        p.do("kaleido", name=str(p.r.choice(list(SCENES))), n=int(p.r.choice([6, 8, 10])), box=p.box(0.4), turn=p.u(0, 6), keep=p.keep())
        p.do("dim", p=0.55, y=0.62, r=0.9)
        base = None
    name = own[int(p.r.integers(len(own)))]
    k = {"base": base} if base else {}
    p.put(name, 0.5, 0.61, p.u(0.82, 0.95), 0, most=0.86, main=True, flip=p.yes(0.3), tint=p.tint(0.45), rot=p.u(-5, 5) if not base else 0, style="gold" if p.yes(0.18) else "ink", **k)
    return p.ready(2, key)


def make(stage, key, seed, taken):
    if stage == 0:
        return suspect(key, seed, taken)[0]
    return place(key, seed, taken) if stage == 1 else thing(key, seed)
