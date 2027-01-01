"""A quick check that everything can be painted: python painter/check.py"""
import os
import sys

import numpy as np

import cards
import night
import paint
import plan

bad = []
for i, kind in enumerate(plan.KINDS):
    for seed in range(3):
        try:
            p = plan.Planner(1000 * i + seed)
            plan.KINDS[kind](p)
            p.finish()
            c = paint.draw(p.done(kind), night.SKETCH)
            assert np.isfinite(c.im).all() and c.marks, "nothing in it"
        except Exception as e:
            bad.append(f"{kind}, {seed}: {e!r}")
names = ("suspects", "places", "objects")
for stage, kind in enumerate(names):
    for i, key in enumerate(cards.CASES[kind]):
        try:
            night.look(paint.draw(cards.make(stage, key, i, set()), 80).im)
        except Exception as e:
            bad.append(f"{key}: {e!r}")
# One night uses 24 places, and every one needs a painting of its own
for seed in range(200):
    r, taken, seen = np.random.default_rng(seed), set(), []
    keys = list(cards.CASES["places"])
    for k in r.permutation(len(keys))[:24]:
        seen.append(next(s["name"] for s in cards.place(keys[k], int(r.integers(2**31)), taken)["steps"] if s["do"] == "scene"))
    if len(set(seen)) < 24:
        bad.append(f"two places with the same painting, night {seed}: {sorted(x for x in seen if seen.count(x) > 1)}")
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, "SOURCES.md"), encoding="utf8") as f:
    sources = f.read()
for folder, mark in (("parts", "[{}]("), ("scenes", "`{}`"), ("faces", "`{}`")):
    for x in os.listdir(os.path.join(here, folder)):
        if mark.format(x[:-5]) not in sources:
            bad.append(f"no source for {folder}/{x}")
        if folder != "faces" and x[:-5] not in plan.LIB[folder]:
            bad.append(f"not in library.json: {folder}/{x}")
print("\n".join(bad[:20]) or f"All {len(plan.KINDS)} ways to build a picture and {sum(len(cards.CASES[k]) for k in names)} cards work.")
sys.exit(1 if bad else 0)
