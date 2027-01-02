// The board of Rent Is Due: what every space is, and where it lies. No page code: the page, the computers and the
// server all use this. It starts in the front left corner and goes round by the back.
//   kind: start, jail, nap, caught, street, ride, works, bell (a card), post (a card), bill
const street = (id, group, price) => ({ id, kind: "street", group, price }), ride = (id) => ({ id, kind: "ride", price: 200 }), works = (id) => ({ id, kind: "works", price: 150 });
const one = (kind) => ({ id: kind, kind }), bill = (id, price) => ({ id, kind: "bill", price });
export const CLASSIC = [
  one("start"), street("sock", "bedroom", 60), one("post"), street("bed", "bedroom", 60), bill("power", 200), ride("vacuum"), street("soap", "bathroom", 100), one("bell"), street("mat", "bathroom", 100), street("towel", "bathroom", 120),
  one("jail"), street("shoe", "hallway", 140), works("light"), street("door", "hallway", 140), street("coat", "hallway", 160), ride("train"), street("bread", "kitchen", 180), one("post"), street("fruit", "kitchen", 180), street("biscuit", "kitchen", 200),
  one("nap"), street("sofa", "lounge", 220), one("bell"), street("remote", "lounge", 220), street("chair", "lounge", 240), ride("trolley"), street("shelf", "study", 260), street("lamp", "study", 260), works("tap"), street("globe", "study", 280),
  one("caught"), street("pot", "garden", 300), street("can", "garden", 300), one("post"), street("bird", "garden", 320), ride("skate"), one("bell"), street("jewel", "attic", 350), bill("broken", 100), street("crystal", "attic", 400),
];
// After Mega: one more street of every colour, a third works, and spaces for a bus ticket, a present and an auction
export const BIG = [
  one("start"), street("sock", "bedroom", 60), one("post"), street("bed", "bedroom", 60), street("quilt", "bedroom", 80), bill("power", 200), ride("vacuum"), street("soap", "bathroom", 100), one("bell"), street("mat", "bathroom", 100), one("hammer"), street("towel", "bathroom", 120), street("comb", "bathroom", 120),
  one("jail"), street("shoe", "hallway", 140), works("light"), street("door", "hallway", 140), street("coat", "hallway", 160), street("brolly", "hallway", 160), ride("train"), street("bread", "kitchen", 180), one("post"), street("fruit", "kitchen", 180), one("bus"), street("biscuit", "kitchen", 200), street("ladle", "kitchen", 200),
  one("nap"), street("sofa", "lounge", 220), one("bell"), street("remote", "lounge", 220), street("chair", "lounge", 240), street("rug", "lounge", 240), ride("trolley"), street("shelf", "study", 260), street("lamp", "study", 260), works("tap"), street("globe", "study", 280), one("gift"), street("quill", "study", 280),
  one("caught"), street("pot", "garden", 300), street("can", "garden", 300), one("post"), street("bird", "garden", 320), street("gnome", "garden", 320), works("gas"), ride("skate"), one("bell"), street("jewel", "attic", 350), street("trunk", "attic", 350), bill("broken", 100), street("crystal", "attic", 400),
];
// Tower Race: billboards of made-up brands. tall: how many floors one fills
const brand = (id, group, tall) => ({ id, kind: "brand", group, tall, price: tall * 50 });
export const TOWER = [
  one("start"), brand("quack", "bedroom", 1), one("sneak"), brand("zzz", "bedroom", 1), brand("crumb", "bedroom", 1), one("drop"), one("sneak"),
  one("jail"), brand("bubbly", "bathroom", 2), brand("slipper", "bathroom", 2), brand("fizz", "bathroom", 2), brand("wobble", "hallway", 2), brand("toasty", "hallway", 2), brand("sockit", "hallway", 2),
  one("nap"), brand("bounce", "kitchen", 3), one("sneak"), brand("noodle", "kitchen", 3), brand("giggle", "kitchen", 3), one("rival"), one("sneak"),
  one("caught"), brand("zoom", "lounge", 3), brand("glow", "lounge", 3), brand("splash", "lounge", 3), brand("rocketo", "attic", 4), brand("mega", "attic", 4), brand("moo", "attic", 4),
];
// The Landlord Is a Duck: a small town, so that everyone keeps meeting
const cheap = (id, group, price) => ({ id, kind: "street", group, price });
export const DUCK = [
  one("start"), cheap("sock", "bedroom", 60), cheap("bed", "bedroom", 60), one("bell"), cheap("soap", "bathroom", 80), cheap("towel", "bathroom", 80), ride("vacuum"),
  one("jail"), cheap("shoe", "hallway", 100), cheap("coat", "hallway", 100), one("bell"), cheap("bread", "kitchen", 120), cheap("biscuit", "kitchen", 120), ride("train"),
  one("nap"), cheap("sofa", "lounge", 140), cheap("chair", "lounge", 140), one("bell"), cheap("shelf", "study", 160), cheap("globe", "study", 160), ride("trolley"),
  one("caught"), cheap("pot", "garden", 180), cheap("bird", "garden", 180), one("bell"), cheap("jewel", "attic", 220), cheap("crystal", "attic", 220), ride("skate"),
];
export const LISTS = { classic: CLASSIC, sticky: CLASSIC, big: BIG, tower: TOWER, duck: DUCK };
export const GROUPS = { bedroom: "#a9714b", bathroom: "#5ec4ee", hallway: "#f277b4", kitchen: "#ff9a3d", lounge: "#ee4b52", study: "#ffd23c", garden: "#41b866", attic: "#4a68e0" };

export const WIDE = 1.5, DEEP = 2.7; // a space: along the side, and towards the middle. Corners are DEEP both ways
// Where everything is, for a board with this list of spaces. side: 0 left, 1 back, 2 right, 3 front
export function layout(list) {
  const n = list.length / 4, half = DEEP + ((n - 1) * WIDE) / 2, mid = half - DEEP / 2, nodes = {};
  const from = [[-1, 1, 0, -1], [-1, -1, 1, 0], [1, -1, 0, 1], [1, 1, -1, 0]];
  const spaces = list.map((s, i) => {
    const side = Math.floor(i / n), j = i % n, [cx, cz, dx, dz] = from[side], far = j ? DEEP / 2 + (j - 0.5) * WIDE : 0, x = cx * mid + dx * far, z = cz * mid + dz * far;
    const up = side % 2 === 0, w = !j ? DEEP : up ? DEEP : WIDE, d = !j ? DEEP : up ? WIDE : DEEP;
    nodes[i] = { at: [x, 0, z], next: [`${(i + 1) % list.length}`] };
    return { ...s, i, side, corner: !j, x, z, w, d, out: [[-1, 0], [0, -1], [1, 0], [0, 1]][side] };
  });
  return { spaces, nodes, half, size: [2 * half + 0.3, 2 * half - 0.9], centre: [0, 0], start: "0", place: (at) => at, states: 1 };
}
