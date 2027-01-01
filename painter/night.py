"""One night's work for The 2 A.M. Ghost, started by painter.timer: python night.py OUT [options]

It plans and sketches pictures small for as long as it is given, since the more it can choose from the better
and the more varied the night. Then it paints the best ones, each unlike the others, and the cards.

  OUT/2027-01-02/0.webp, s0.webp ...     pictures, large and small
  OUT/2027-01-02/c0-5.webp, sc0-5.webp   cards: suspects are 0, places 1, objects 2
  OUT/2027-01-02/night.json              what is in them, for the game server only. Written last
  OUT/latest.json                        the newest night, for the page
"""
import argparse
import datetime
import json
import os
import re
import shutil
import time
import zoneinfo
import zlib

import cv2
import numpy as np

import cards
import paint
import plan

SKETCH = 150  # pixels across
KEEP_DAYS = 30
HUES = [("red", 345, 372), ("yellow", 38, 68), ("green", 75, 168), ("blue", 172, 255), ("purple", 262, 335)]


def look(im):
    """What a sketch looks like: numbers to compare it with others, and its colours."""
    lab = cv2.cvtColor(np.clip(im, 0, 1), cv2.COLOR_BGR2Lab)
    small = cv2.resize(lab, (5, 7), interpolation=cv2.INTER_AREA)
    grey = lab[..., 0]
    edges = cv2.resize(np.abs(cv2.Laplacian(grey, cv2.CV_32F)), (4, 6), interpolation=cv2.INTER_AREA)
    feature = np.concatenate([small[..., 0].ravel() * 0.7, small[..., 1:].ravel() * 1.6, edges.ravel() * 0.8])
    hsv = cv2.cvtColor(np.clip(im, 0, 1), cv2.COLOR_BGR2HSV)
    strong = hsv[..., 1] * hsv[..., 2]
    hue = hsv[..., 0] % 360
    share = {n: float(strong[((hue >= a) & (hue < b)) | ((hue + 360 >= a) & (hue + 360 < b))].sum()) / strong.size for n, a, b in HUES}
    warm = float(strong[(hue >= 12) & (hue < 38)].sum()) / strong.size
    colours = [n for n, v in sorted(share.items(), key=lambda x: -x[1]) if v > 0.065][:2]
    if warm > 0.09 and len(colours) < 2:
        colours.append("brown")
    if float(strong.mean()) < 0.09:
        colours = ["grey"]
    mean = float(grey.mean()) / 100
    if mean < 0.3:
        colours.append("dark")
    elif mean > 0.62:
        colours.append("bright")
    return feature, colours, mean, float(grey.std()) / 100, float(strong.mean())


def judge(canvas, mean, spread, strong):
    """Higher is better. Below 0 isn't worth painting."""
    if not canvas.marks:
        return -1
    m = canvas.marks[0]
    if m["area"] < 0.025 or m["apart"] < 7 or mean < 0.17 or mean > 0.8 or spread < 0.1:
        return -1
    clear = min(1, m["apart"] / 38) + min(1, m["change"] / 0.3)
    size = min(1, m["area"] / 0.14) - max(0, m["area"] - 0.5) * 2
    return clear + 0.7 * size + min(1, spread / 0.22) + 0.6 * min(1, strong / 0.22)


def sketches(minutes, seed, used, most, log):
    end, out, n, good, r = time.time() + minutes * 60, [], 0, 0, dict(used)
    while time.time() < end or n < 40:
        n += 1
        if len(out) > most:  # the worst make room for better ones
            out.sort(key=lambda x: -x[0])
            good += len(out) - most * 2 // 3
            del out[most * 2 // 3 :]
        try:
            p = plan.dream(seed + n, r)
            c = paint.draw(p, SKETCH)
        except Exception as e:  # one bad plan must not end the night
            log(f"plan {seed + n} failed: {e!r}")
            continue
        feature, colours, *rest = look(c.im)
        q = judge(c, *rest)
        for x in p["parts"]:
            r[x] = r.get(x, 0) + 0.04  # so that everything gets its turn
        for x in p["scenes"]:
            r["scene:" + x] = r.get("scene:" + x, 0) + 0.04
        r["kind:" + p["kind"]] = r.get("kind:" + p["kind"], 0) + 0.02
        if q > 0:
            for t in colours:
                p["tags"][t] = 0.55
            m = c.marks[0]
            p["at"] = [round(min(0.95, max(0.05, m["x"])), 2), round(min(0.95, max(0.05, m["y"] / 1.5)), 2)]
            # Thousands of plans are kept, so they are packed small.
            out.append((q, {k: p[k] for k in ("main", "parts", "scenes", "kind")}, feature, zlib.compress(json.dumps(p).encode())))
    log(f"{n} sketches, {good + len(out)} good enough")
    return out


def choose(out, want):
    """Takes the best, but each has to be unlike those already taken, and nothing may come up too often."""
    limit = {"main": max(1, round(want * 1.5 / len(plan.PARTS))), "part": max(2, round(want * 5 / len(plan.PARTS))), "scene": max(1, round(want * 1.3 / len(plan.SCENES))), "kind": max(1, round(want * 1.7 / len(plan.KINDS)))}
    F = np.stack([x[2] for x in out])
    near = np.full(len(out), 1e9)
    q = np.array([x[0] for x in out])
    scale = float(np.median(np.linalg.norm(F[:200, None] - F[None, :200], axis=2)))
    free, got, count = np.ones(len(out), bool), [], {}
    bump = lambda k: count.__setitem__(k, count.get(k, 0) + 1)
    for loose in (1, 2, 4, 99):  # only if there aren't enough otherwise
        may = free.copy()
        while len(got) < want and may.any():
            i = int(np.argmax(np.where(may, q / 4 + np.minimum(near / scale, 1.2) * 1.3, -1e9)))
            may[i] = False
            p = out[i][1]
            keys = [("main", m) for m in p["main"]] + [("part", m) for m in p["parts"]] + [("scene", s) for s in p["scenes"]] + [("kind", p["kind"])]
            if any(count.get(k, 0) >= limit[k[0]] * loose for k in keys):
                continue
            free[i] = False
            got.append(i)
            for k in keys:
                bump(k)
            near = np.minimum(near, np.linalg.norm(F - F[i], axis=1))
    return [json.loads(zlib.decompress(out[i][3])) for i in got]


def earlier(out, today, days=4):
    """How often things were used on the last few nights, so that tonight is different."""
    used = {}
    for d in sorted((d for d in os.listdir(out) if re.fullmatch(r"\d{4}-\d\d-\d\d", d) and d < today), reverse=True)[:days]:
        try:
            with open(os.path.join(out, d, "night.json"), encoding="utf8") as f:
                for p in json.load(f)["pictures"]:
                    for m in p["main"]:
                        used[m] = used.get(m, 0) + 0.15
                    for s in p.get("scenes", []):
                        used["scene:" + s] = used.get("scene:" + s, 0) + 0.15
        except (OSError, ValueError, KeyError):
            pass
    return used


def night(out, day, pictures, each, minutes, width, seed, quality=80, log=print):
    began = time.time()
    folder = os.path.join(out, day)
    if os.path.exists(os.path.join(folder, "night.json")):
        return log(f"{day} is already painted")
    shutil.rmtree(folder, ignore_errors=True)  # what an interrupted night left
    os.makedirs(folder)
    best = choose(sketches(minutes, seed, earlier(out, day), 12000, log), pictures)
    order = [*range(min(4, len(best))), *(4 + np.random.default_rng(seed).permutation(max(0, len(best) - 4)))]  # the homepage shows the first four, so they are the best
    small = round(width * 0.4)
    data = {"day": day, "pictures": [], "cases": [[], [], []]}
    for i, j in enumerate(order):
        p = best[j]
        im = paint.draw(p, width).im
        paint.save(im, os.path.join(folder, f"{i}.webp"), quality)
        paint.save(im, os.path.join(folder, f"s{i}.webp"), 74, (small, round(small * 1.5)))
        data["pictures"].append({"tags": p["tags"], "main": p["main"][:2], "at": p["at"], "kind": p["kind"], "scenes": p["scenes"]})
    log(f"{len(best)} pictures painted after {time.time() - began:.0f} s")
    r, taken = np.random.default_rng([seed & 0x7FFFFFFF, 7]), set()
    for stage, kind in enumerate(("suspects", "places", "objects")):
        keys = list(cards.CASES[kind])
        for c, k in enumerate(r.permutation(len(keys))[:each]):
            p = cards.make(stage, keys[k], int(r.integers(2**31)), taken)
            im = paint.draw(p, width).im
            paint.save(im, os.path.join(folder, f"c{stage}-{c}.webp"), quality)
            paint.save(im, os.path.join(folder, f"sc{stage}-{c}.webp"), 74, (small, round(small * cards.TALL)))
            _, colours, *_ = look(im)
            data["cases"][stage].append({"key": keys[k], "tags": {**{t: 0.35 for t in colours}, **p["tags"]}})
    with open(os.path.join(folder, "night.json"), "w", encoding="utf8") as f:
        json.dump(data, f, separators=(",", ":"))
    log(f"finished after {time.time() - began:.0f} s")
    try:
        import resource  # not on Windows

        log(f"most memory used: {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024} MB")
    except ImportError:
        pass


def main():
    a = argparse.ArgumentParser()
    a.add_argument("out")
    a.add_argument("--day")
    a.add_argument("--zone", default="America/Chicago")
    a.add_argument("--pictures", type=int, default=320)
    a.add_argument("--cards", type=int, default=24)
    a.add_argument("--minutes", type=float, default=90, help="how long to sketch")
    a.add_argument("--width", type=int, default=600)
    a.add_argument("--quality", type=int, default=80)
    a.add_argument("--seed", type=int)
    o = a.parse_args()
    day = o.day or datetime.datetime.now(zoneinfo.ZoneInfo(o.zone)).strftime("%Y-%m-%d")
    os.makedirs(o.out, exist_ok=True)
    night(o.out, day, o.pictures, o.cards, o.minutes, o.width, o.seed if o.seed is not None else zlib.crc32(day.encode()) * 1000, o.quality, log=lambda *x: print(*x, flush=True))
    with open(os.path.join(o.out, "latest.json.new"), "w", encoding="utf8") as f:
        json.dump({"night": day}, f)
    os.replace(os.path.join(o.out, "latest.json.new"), os.path.join(o.out, "latest.json"))
    days = sorted(d for d in os.listdir(o.out) if re.fullmatch(r"\d{4}-\d\d-\d\d", d))
    oldest = (datetime.date.fromisoformat(day) - datetime.timedelta(days=KEEP_DAYS)).isoformat()
    for d in days:
        if d <= oldest:
            shutil.rmtree(os.path.join(o.out, d))


if __name__ == "__main__":
    main()
