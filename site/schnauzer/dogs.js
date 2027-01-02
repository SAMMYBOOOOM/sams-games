// The Schnauzers. Each is put together from a body, a head, ears and sometimes something to wear, so that there are
// hundreds: simple outlines, about 100 across, with bushy eyebrows and a square beard. Ideas came from Sam's dog
// Happy: his spiky hair, folded ears, sunglasses and flowery shirt, and how he yawns and licks his nose.
//   A dog: { k: pose, v: a number for the rest, x, y, z: size, t: turn, f: 1 if flipped, i: outline, b: inside,
//            u: the number of the first shape in front of him, if he is behind something (hide.js) }
import { flatten, inside, ovalPath, times, turnBy } from "./pen.js";

// Colours, for when one is shown in full colour
export const HAPPY = { fur: "#a4a1ab", dark: "#85828d", white: "#fbf7ef", ink: "#3a2f35", pink: "#ee8f95", coat: "#4580bd", strap: "#f6c62f", shirt: "#1f6b72", red: "#dc4f45", gold: "#f3b62f", tan: "#c98f5a", malou: "#c8743a", navy: "#3d466e" };

// --- Seen from the side, looking right. neck: where the head goes, and how it is held -------------------------------------
// white: legs. wear: the part that clothes cover. hem: a line where they end.
const SIDE = {
  stand: { body: "M20 42L14 29Q17 22 22 28L28 38Q44 41 56 34L70 40Q75 50 73 60L73 76Q80 76 79 82H65L64 63Q54 66 44 61L41 70Q42 76 47 77Q47 82 43 82H32Q31 72 27 64Q18 55 20 42Z", neck: [62, 36, 0], white: "M26 64H48V86H26ZM62 64H84V86H62Z", wear: "M27 30H78V64L62 66H30Q25 50 27 30Z", hem: "M29 39Q27 52 31 64" },
  walk: { body: "M20 42L12 32Q14 25 20 29L28 38Q44 41 56 34L70 40Q75 50 72 58L82 74Q88 75 86 81L74 82L62 63Q54 66 44 61L34 72Q33 78 37 80Q36 84 31 83L20 82Q22 72 26 64Q18 55 20 42Z", neck: [62, 36, -4], white: "M60 62H92V88H60ZM16 64H42V88H16Z", wear: "M27 30H78V62L62 66H30Q25 50 27 30Z", hem: "M29 39Q27 52 31 62" },
  sit: { body: "M24 84Q11 80 13 67Q17 43 37 34L54 38Q59 50 59 60L61 78Q68 78 67 84Z", neck: [46, 33, 0], more: "M52 84L49 66M47 83Q46 76 40 77Q42 64 31 62M13 72Q5 71 7 62", white: "M46 62H72V90H46ZM18 76H50V90H14Z", wear: "M12 62Q16 34 40 28L64 36V64L46 70Q24 66 12 62Z", hem: "M14 62Q30 60 47 68" },
  lie: { body: "M8 60L2 51Q5 45 11 50L17 55Q32 47 50 47L66 52Q71 60 70 68L90 69Q96 72 93 78H18Q4 75 8 60Z", neck: [57, 46, 0], more: "M70 68L54 70M40 78Q44 63 28 61", white: "M52 67H98V82H52Z", wear: "M16 46H74V69L42 72Q22 68 16 62Z", hem: "M18 54Q16 64 22 72" },
  bow: { body: "M14 32L8 19Q11 12 16 18L21 28Q36 30 46 44L68 52Q72 62 66 67L86 71Q92 74 89 79L66 79L46 70Q38 62 33 60L31 68Q35 75 39 77Q38 82 34 82H23Q23 70 20 62Q10 46 14 32Z", neck: [62, 48, 6], white: "M62 64H94V82H62ZM18 62H42V86H18Z", wear: "M22 22L50 40L72 50V68L44 68Q26 54 22 22Z", hem: "M23 29Q22 46 34 60" },
  run: { body: "M12 36L1 27Q4 20 11 25L20 32Q38 28 54 31L72 38Q78 46 74 53L93 59Q99 62 95 67L87 67L66 60Q52 57 40 54L24 64L12 75Q6 78 4 72L14 57Q10 46 12 36Z", neck: [63, 35, -5], more: "M66 60L80 72Q85 76 79 79L72 77L57 58", white: "M78 52H102V72H78ZM0 60L22 54L26 66L8 82Z", wear: "M19 24H78V54L40 56Q22 48 19 24Z", hem: "M21 32Q18 44 26 54" },
  howl: { body: "M24 88Q11 84 13 71Q17 47 36 38L54 42Q60 54 59 64L61 82Q68 82 67 88Z", neck: [47, 36, -48], sings: true, more: "M52 88L49 70M47 87Q46 80 40 81Q42 68 31 66M13 76Q5 75 7 66", white: "M46 66H72V94H46ZM18 80H50V94H14Z", wear: "M12 66Q16 38 40 32L64 40V68L46 74Q24 70 12 66Z", hem: "M14 66Q30 64 47 72" },
  paw: { body: "M24 84Q11 80 13 67Q17 43 37 34L54 38Q60 46 60 54L77 45Q84 45 83 52L62 66L61 78Q68 78 67 84Z", neck: [46, 33, 4], more: "M52 84L50 68M47 83Q46 76 40 77Q42 64 31 62M13 72Q5 71 7 62M77 46L79 51", white: "M66 42H88V58H68ZM48 68H72V90H46ZM18 76H50V90H14Z", wear: "M12 62Q16 34 40 28L62 36L64 60L46 70Q24 66 12 62Z", hem: "M14 62Q30 60 47 68" },
  hop: { body: "M15 50L2 46Q2 38 9 40L21 44Q36 31 54 29L72 33Q79 40 76 48L92 41Q99 42 97 48L79 61Q66 62 57 57Q48 62 40 61L30 74Q22 82 14 78L10 74Q12 69 18 69L22 61Q12 58 15 50Z", neck: [64, 30, -12], more: "M70 58L84 62Q90 61 89 55M40 61L36 75Q31 84 24 82", white: "M78 36H102V58H80ZM6 64L24 62L34 74L20 86H4Z", wear: "M20 28H78V54L42 62Q24 56 20 28Z", hem: "M23 42Q24 54 34 61" },
  dig: { body: "M16 34L7 22Q10 14 16 20L24 30Q40 29 52 42L68 58Q72 66 66 71L82 78Q88 80 86 85L70 86L50 73Q42 65 35 62L33 70Q37 77 41 79Q40 84 36 84H25Q25 72 22 64Q12 48 16 34Z", neck: [66, 60, 34], more: "M88 90Q94 86 98 90M78 92Q84 89 88 94", white: "M64 72H92V90H64ZM20 64H44V88H20Z", wear: "M24 24L56 40L74 56V72L48 70Q28 56 24 24Z", hem: "M25 31Q24 48 36 62" },
  beg: { body: "M34 88Q18 86 21 68Q24 44 41 36L57 41Q62 50 60 56L73 52Q79 54 76 60L60 67Q60 75 56 81L67 82Q72 86 66 90H36Z", neck: [49, 34, -6], more: "M21 78Q12 78 12 68M58 60L68 58M44 88Q48 74 36 70", white: "M62 48H82V68H60ZM46 80H74V94H40Z", wear: "M20 64Q24 34 44 30L64 40V58L58 70Q38 74 20 64Z", hem: "M22 65Q40 74 59 69" },
};
const SKULL = "M-9 -8Q-8 -22 4 -23Q14 -26 21 -19Q30 -18 35 -14Q38 -10 35 -6Q37 1 34 7Q30 4 28 10Q24 6 21 12Q17 7 12 6Q4 12 -4 6Q-11 0 -9 -8Z";
const OPEN = "M-9 -8Q-8 -22 4 -23Q14 -26 21 -19Q30 -19 36 -16Q40 -12 36 -8Q36 -4 32 -5L19 0L30 9Q31 15 26 14Q24 18 20 14Q17 17 12 11Q4 13 -4 6Q-11 0 -9 -8Z";
const EAR = { up: "M-8 -13L-10 -33Q1 -29 6 -19Q0 -16 -8 -13Z", fold: "M-7 -17Q-6 -27 0 -29Q9 -28 11 -18Q9 -11 5 -10Q3 -18 -7 -17Z", down: "M-7 -20Q1 -25 5 -18Q5 -5 -3 0Q-11 -1 -11 -10Z" };
const messy = (d) => d.replace("M-9 -8Q-8 -22 4 -23Q14 -26 21 -19", "M-9 -8Q-9 -18 -2 -21.500Q-3 -24 -6 -25Q0 -27 5 -24Q8 -27 13 -28Q12 -25 15 -24Q18 -22 21 -19"); // a small tuft, as part of the head. Happy only has a little, so few have it
// Things to wear on the head, from the side. c: the colour
const SIDE_EXTRA = {
  glasses: { d: "M13 -15H28Q29 -5 21 -5Q13 -6 13 -15Z", more: "M13 -13L-3 -15", c: "gold" }, napoleon: { d: "M-27 -11Q-14 -24 -9 -33Q8 -50 24 -33Q30 -22 43 -13Q24 -19 8 -21Q-10 -20 -27 -11Z", more: "M12.500 -33C12.500 -30.500 10.500 -28.500 8 -28.500C5.500 -28.500 3.500 -30.500 3.500 -33C3.500 -35.500 5.500 -37.500 8 -37.500C10.500 -37.500 12.500 -35.500 12.500 -33", c: "navy" }, party: { d: "M1 -22L11 -46L20 -20Q11 -26 1 -22Z", more: "M5 -31L15 -27", c: "red" },
  cap: { d: "M-4 -19Q-2 -34 10 -33Q20 -32 21 -20L36 -19Q36 -15 30 -15Q10 -20 -4 -19Z", c: "coat" }, scarf: { d: "M-12 3Q2 13 13 7L15 14Q2 21 -12 11Z", tail: "M-10 9L-20 24L-10 27L-3 13Z", c: "red" }, bow: { d: "M0 -23L-11 -33V-17ZM0 -23L11 -32V-16Z", c: "red" },
  bone: { d: "M24 -2H42Q45 -7 49 -3Q53 1 48 4Q53 7 49 11Q45 14 42 9H24Q21 14 17 11Q13 7 18 4Q13 1 17 -3Q21 -7 24 -2Z", c: "white" }, rose: { d: "M30 5Q37 -6 45 1Q50 9 42 13Q33 14 30 5Z", more: "M31 7L14 4M37 2Q42 5 40 10", c: "red" }, stick: { d: "M13 1L50 -1Q53 3 50 6L13 7Q10 4 13 1Z", c: "tan" },
  chef: { d: "M-5 -20L-7 -31Q-19 -36 -12 -45Q-6 -53 3 -49Q12 -56 19 -48Q30 -47 27 -37Q25 -32 20 -31L21 -20Q8 -25 -5 -20Z", more: "M1 -24L0 -33M9 -25V-35M16 -23L17 -33", c: "white" }, cowboy: { d: "M-20 -17Q-27 -23 -19 -27Q-10 -24 -5 -24L-3 -38Q0 -45 8 -40Q16 -46 20 -38L23 -24Q31 -25 38 -31Q45 -28 38 -21Q26 -14 8 -16Q-8 -14 -20 -17Z", more: "M-4 -28Q9 -24 22 -28", c: "tan" }, beret: { d: "M-9 -19Q-20 -25 -11 -33Q5 -42 22 -32Q29 -26 21 -20Q8 -25 -9 -19Z", more: "M5 -37L7 -43", c: "red" },
  phones: { d: "M-9 -14Q-10 -3 -1 -2Q7 -3 7 -12Q7 -20 -1 -20Q-9 -20 -9 -14Z", more: "M-1 -20Q-1 -31 8 -31Q15 -30 16 -25", c: "coat" }, frisbee: { d: "M17 -4Q38 -12 57 -5Q61 1 55 5Q37 12 18 6Q12 1 17 -4Z", more: "M25 -1Q38 -5 50 -1", c: "red" },
};
// --- Seen from the front ----------------------------------------------------------------------------------------------------
const FACE = "M21 40Q20 24 35 20Q50 14 65 20Q80 24 79 40Q83 54 78 66Q74 64 72 75Q66 72 62 82Q55 77 50 88Q45 77 38 82Q34 72 28 75Q26 64 22 66Q17 54 21 40Z";
const EARS = { up: ["M22 42L13 9Q29 13 40 24Q28 28 22 42Z", "M78 42L87 9Q71 13 60 24Q72 28 78 42Z"], fold: ["M21 38Q10 28 15 17Q28 12 40 22Q36 30 28 32Q26 24 21 38Z", "M79 38Q90 28 85 17Q72 12 60 22Q64 30 72 32Q74 24 79 38Z"], down: ["M34 21Q18 14 8 26Q3 42 11 54Q21 54 24 40Q26 28 34 21Z", "M66 21Q82 14 92 26Q97 42 89 54Q79 54 76 40Q74 28 66 21Z"], wide: ["M30 24Q14 14 1 24Q3 38 16 43Q24 42 30 24Z", "M70 24Q86 14 99 24Q97 38 84 43Q76 42 70 24Z"] };
const MESSY = FACE.replace("M21 40Q20 24 35 20Q50 14 65 20", "M21 40Q20 24 35 20Q37 19 36 15Q41 14 45 17Q49 12 55 12Q53 15 57 17.500Q61 18 65 20");
const FRONT_EXTRA = {
  glasses: { d: "M26 40H47Q48 57 37 57Q26 56 26 40ZM53 40H74Q74 56 63 57Q52 57 53 40Z", more: "M47 43Q50 40 53 43M26 43L21 41M74 43L79 41", c: "gold" }, napoleon: { d: "M0 34Q20 26 27 9Q50 -12 73 9Q80 26 100 34Q50 14 0 34Z", more: "M56 6C56 9.300 53.300 12 50 12C46.700 12 44 9.300 44 6C44 2.700 46.700 0 50 0C53.300 0 56 2.700 56 6", c: "navy" }, party: { d: "M37 21L50 -8L63 21Q50 14 37 21Z", more: "M42 9L60 14", c: "red" },
  flower: { d: "M64 15Q61 6 69 6Q73 -1 78 6Q86 6 82 14Q86 21 78 22Q73 28 69 22Q61 21 64 15Z", more: "M70 14Q73 10 76 14Q73 18 70 14", c: "red" }, tie: { d: "M50 90L34 82V99ZM50 90L66 82V99Z", c: "red" }, knit: { d: "M25 26Q24 1 50 1Q76 1 75 26Q50 14 25 26Z", more: "M34 19L36 5M50 15V1M66 19L64 5", c: "coat" },
  chef: { d: "M31 23L29 8Q13 4 20 -8Q28 -18 38 -12Q50 -22 62 -12Q72 -18 80 -8Q87 4 71 8L69 23Q50 15 31 23Z", more: "M40 15L39 3M50 13V0M60 15L61 3", c: "white" }, cowboy: { d: "M8 25Q-4 16 6 8Q18 15 29 14L33 -6Q38 -16 50 -8Q62 -16 67 -6L71 14Q82 15 94 8Q104 16 92 25Q74 31 50 20Q26 31 8 25Z", more: "M30 9Q50 2 70 9", c: "tan" }, beret: { d: "M23 24Q8 12 24 2Q48 -12 76 2Q90 12 74 23Q50 13 23 24Z", more: "M50 -5L54 -13", c: "red" },
  phones: { d: "M11 40Q9 27 18 27Q27 28 26 42Q26 56 18 56Q10 55 11 40ZM89 40Q91 27 82 27Q73 28 74 42Q74 56 82 56Q90 55 89 40Z", more: "M18 27Q22 5 50 4Q78 5 82 27", c: "coat" }, butterfly: { d: "M50 52L37 40Q30 47 37 54Q31 61 39 65ZM50 52L63 40Q70 47 63 54Q69 61 61 65Z", more: "M50 49L46 42M50 49L54 42", c: "gold" }, cone: { d: "M12 36Q4 74 26 92Q50 104 74 92Q96 74 88 36L80 34Q84 62 72 78Q50 92 28 78Q16 62 20 34Z", c: "white" },
};
const SIT_FRONT = "M26 146Q12 144 17 124Q22 96 36 84H64Q78 96 83 124Q88 144 74 146Z";

const EAR_KINDS = Object.keys(EAR), SIDE_KINDS = Object.keys(SIDE_EXTRA), FRONT_KINDS = Object.keys(FRONT_EXTRA), WEAR = ["coat", "bare", "shirt", "sailor", "bare", "star"];
export const KINDS = [...Object.keys(SIDE), "sleep", "face", "front", "peek"], FREE = KINDS.filter((k) => k !== "peek"), VARIETY = 2520;
const HATS = ["napoleon", "party", "cap", "bow", "chef", "cowboy", "beret", "phones"], MOUTH = ["bone", "rose", "stick", "frisbee"];
// The last ones built are kept, and only those: each takes 19 KB, and there are 37,800.
export const KEPT = 400;
const made = new Map(), at = (m, d) => ({ m, d });
// Everything to draw for one: parts from back to front, each filled and outlined, then thin lines and dots. All
// in a square of 100, with its middle at 50, 48.
export function build(k, v = 0) {
  const key = k + v, traits = [k]; // traits: what the album collects
  if (made.has(key)) return made.get(key);
  const pick = (list, by) => list[Math.floor(v / by) % list.length], parts = [], lines = [], dots = [];
  const add = (d, c, m = null, over = null) => parts.push({ d, c, m, over }), dot = (x, y, r, m = null) => dots.push({ d: ovalPath(x, y, r), m });
  const extra = v % 2 ? null : Math.floor(v / 2), wear = pick(WEAR, 7); // half of them wear something special
  const clothes = (o) => wear !== "bare" && [{ d: o.wear, c: { sailor: "white", star: "red" }[wear] ?? wear }, ...(wear === "sailor" ? [{ d: STRIPES, c: "navy", on: o.wear }] : wear === "star" ? [{ d: STARS, c: "gold", on: o.wear }] : wear === "shirt" ? [{ d: FLOWERS(0), c: "red", on: o.wear }, { d: FLOWERS(1), c: "gold", on: o.wear }] : [])];
  if (k === "malou") { // the decoy: a Papillon, with butterfly ears, a white stripe, a feathery tail and no beard
    const how = v % 3, ear = (m, brown) => add("M34 44Q27 37 13 9Q2 17 3 35L0 42L6 45L2 54L10 54L9 63L18 60L22 68L29 56Q30 48 34 44Z", brown, m), head = (m) => {
      const o = m ?? [1, 0, 0, 1, 0, 0], other = [-o[0], o[1], o[2], o[3], o[4] + 100 * o[0], o[5]];
      ear(m, "malou"); ear(other, "malou"); lines.push(at(m, "M14 20Q12 34 18 48"), at(other, "M14 20Q12 34 18 48"));
      add("M50 84Q41 84 37 75Q27 67 28 51Q31 33 50 33Q69 33 72 51Q73 67 63 75Q59 84 50 84Z", "white", m, [{ d: "M24 30H45Q46 52 38 64L24 66ZM76 30H55Q54 52 62 64L76 66Z", c: "malou" }]);
      dot(39, 55, 3.4, m); dot(61, 55, 3.4, m); dots.push({ d: "M45 66Q50 63 55 66Q54 71 50 71Q46 71 45 66Z", m }); lines.push(at(m, "M50 71Q47 77 42 75M50 71Q53 77 58 75"));
    };
    if (how === 1) { add("M33 74L25 83L34 83L31 93L42 89L50 98L58 89L69 93L66 83L75 83L67 74Z", "white"); head(null); }
    else if (how === 2) { const m = [0.62, 0, 0, 0.62, 19, 1]; add("M72 76Q92 78 95 62L90 62Q95 52 87 47L85 52Q78 46 74 55Q82 60 72 68Z", "malou"); add(SIT_FRONT, "white", m); add("M36 82L32 94L40 92L42 101L50 95L58 101L60 92L68 94L64 82Z", "white", m); lines.push(at(m, "M40 122V144M60 122V144")); head(m); }
    else {
      add("M28 43Q9 47 6 35L10 34Q2 27 7 20L11 22Q9 11 19 9L20 13Q31 9 35 21Q26 18 23 25Q22 33 34 38Z", "white"); add("M20 46Q20 38 30 38Q44 41 56 35L70 41Q75 50 73 60L73 76Q80 76 79 82H65L64 64Q54 67 44 62L41 70Q42 76 47 77Q47 82 43 82H32Q31 72 27 64Q18 56 20 46Z", "white", null, [{ d: "M24 30H48Q46 50 34 52Q24 50 24 30Z", c: "malou" }]); add("M58 40Q76 42 78 54L73 52L75 62L69 59L67 67L60 58Z", "white");
      const m = [1, 0, 0, 1, 63, 37]; add("M-9 -8Q-8 -21 4 -22Q14 -22 19 -13L33 -8Q36 -5 33 -2Q24 2 14 5Q4 10 -5 5Q-11 0 -9 -8Z", "white", m, [{ d: "M-14 -26H6Q16 -14 14 -4Q4 2 -14 8Z", c: "malou" }]); add("M-4 -13Q-20 -28 -13 -43Q3 -41 8 -20Q5 -15 1 -12L2 3L-4 -2L-7 8L-11 -1L-18 4L-15 -8Q-9 -9 -4 -13Z", "malou", m); lines.push(at(m, "M-8 -35Q-6 -24 0 -19M14 -1Q20 1 25 -2")); dot(12.500, -10, 2.7, m); dot(34, -6.500, 2.7, m);
    }
  } else if (SIDE[k]) {
    const o = SIDE[k], [x, y, turn] = o.neck, tilt = turn + [0, -8, 7, 0][Math.floor(v / 3) % 4] * (SIDE[k].sings ? 0.5 : 1), mouth = SIDE[k].sings ? "open" : pick(["shut", "open", "shut", "shut", "lick"], 5), name = SIDE[k].sings && MOUTH.includes(SIDE_KINDS[extra % SIDE_KINDS.length]) ? "scarf" : extra === null ? null : SIDE_KINDS[extra % SIDE_KINDS.length], e = name && SIDE_EXTRA[name], carries = MOUTH.includes(name), m = times([1, 0, 0, 1, x, y], turnBy(tilt)), open = mouth === "open" && !carries;
    traits.push(name === "bow" ? "bow2" : name, ["shirt", "sailor", "star"].includes(wear) && wear, open && !SIDE[k].sings && "yawn", mouth === "lick" && !carries && "lick", v % 9 === 4 && !HATS.includes(name) && "spiky");
    add(o.body, "fur", null, [{ d: o.white, c: "white" }, ...(clothes(o) || [])]);
    if (o.more) lines.push(at(null, o.more));
    if (wear !== "bare") lines.push(at(null, o.hem));
    if (e?.tail) add(e.tail, e.c, m);
    if (open) add("M19 -1Q27 0 33 1Q38 6 33 9Q25 9 19 -1Z", "pink", m);
    const skull = open ? OPEN : SKULL;
    add(v % 9 === 4 && !HATS.includes(name) ? messy(skull) : skull, "fur", m, [{ d: open ? "M17 -12L42 -18V22H14Q20 6 17 -12Z" : "M17 -9H42V18H10Q17 4 17 -9Z", c: "white" }]);
    if (mouth === "lick" && !carries) add("M25 0Q36 1 39 -11Q33 -14 31 -7Q29 -3 25 -4Z", "pink", m);
    if (e && !["scarf", "glasses", "phones"].includes(name)) add(e.d, e.c, m);
    add(EAR[pick(EAR_KINDS, 4)], "fur", m);
    if (e && ["scarf", "glasses", "phones"].includes(name)) add(e.d, e.c, m);
    if (e?.more) lines.push(at(m, e.more));
    if (name !== "glasses") { lines.push(at(m, "M13 -16Q19 -21 24 -16")); open && v % 4 < 2 ? lines.push(at(m, "M16 -11Q19 -8 22 -11")) : dot(19, -10.5, 2, m); }
    dot(open ? 37 : 35, open ? -13 : -11, 2.9, m);
  } else if (k === "sleep") {
    add("M30 77Q7 75 12 54Q18 33 44 35Q73 35 83 54Q91 67 81 77Z", "fur", null, clothes({ wear: "M24 28H62Q56 46 44 52L36 80H18Q16 48 24 28Z" }) || []);
    lines.push(at(null, "M13 57Q5 51 9 45")); if (wear !== "bare") lines.push(at(null, "M29 39Q20 56 27 76"));
    add("M36 77Q30 62 40 54Q52 47 64 55Q74 57 79 62Q82 66 79 70Q78 77 72 77Z", "fur", null, [{ d: "M58 62L84 56V82H50Q56 72 58 62Z", c: "white" }]); add(pick(["M36 62L30 44Q42 45 48 54Z", "M36 58Q30 50 36 46Q47 46 48 55Q46 63 42 64Z"], 4), "fur");
    lines.push(at(null, "M53 64Q57 68 61 64M52 58Q57 54 62 58")); dot(79, 65, 2.9); if (extra !== null) { lines.push(at(null, "M84 46H92L84 54H92M74 32H80L74 38H80")); traits.push("dream"); }
  } else { // from the front: only the face, or sitting, or looking over something
    const s = k === "front" ? 0.62 : k === "peek" ? 0.92 : 1, m = k === "front" ? [s, 0, 0, s, 19, 1] : k === "peek" ? [s, 0, 0, s, 4, 0] : null, name = extra === null ? null : FRONT_KINDS[extra % FRONT_KINDS.length], e = name && !(["tie", "cone"].includes(name) && k === "peek") && FRONT_EXTRA[name], mouth = pick(["smile", "open", "lick", "smile"], 5), hat = ["napoleon", "party", "knit", "chef", "cowboy", "beret", "phones"].includes(name);
    traits.push(e && name, k === "front" && ["shirt", "sailor", "star"].includes(wear) && wear, mouth === "open" && "yawn", mouth === "lick" && "lick", !hat && v % 9 === 4 && "spiky");
    if (k === "front") { const b = [s, 0, 0, s, 19, 1]; add("M73 76Q86 72 84 61Q79 58 78 65Q76 70 70 71Z", "fur"); add(SIT_FRONT, "fur", b, clothes({ wear: "M14 78H86V122Q50 136 14 122Z" }) || []); add("M36 118Q31 132 32 141Q33 147 41 147Q49 147 48 141L46 118Z", "white", b); add("M64 118Q69 132 68 141Q67 147 59 147Q51 147 52 141L54 118Z", "white", b); if (wear !== "bare") lines.push(at(b, "M18 118Q26 124 34 125M66 125Q74 124 82 118")); }
    for (const d of EARS[pick(["up", "fold", "down", "wide"], 4)]) add(d, "fur", m);
    add(!hat && v % 9 === 4 ? MESSY : FACE, "fur", m, [{ d: "M14 62Q32 54 50 54Q68 54 86 62V92H14Z", c: "white" }, { d: "M50 18L45 54H55Z", c: "dark" }]);
    if (mouth === "open") add("M42 69Q50 73 58 69Q57 80 50 80Q43 80 42 69Z", "pink", m);
    if (mouth === "lick") add("M50 68Q62 69 62 56Q58 51 54 57Q54 62 48 64Z", "pink", m);
    if (e) { add(e.d, e.c, m); if (e.more) lines.push(at(m, e.more)); }
    if (name !== "glasses") { lines.push(at(m, "M28 42Q35 33 44 41M56 41Q65 33 72 42")); if (mouth === "open" && v % 4 < 2) lines.push(at(m, "M34 49Q38 45 42 49M58 49Q62 45 66 49")); else { dot(38, 49, 2.7, m); dot(62, 49, 2.7, m); } }
    dots.push({ d: "M43 58Q50 54 57 58Q56 65 50 65Q44 65 43 58Z", m });
    if (mouth === "smile") lines.push(at(m, "M50 65Q46 72 39 69M50 65Q54 72 61 69"));
    if (k === "peek") for (const x of [14, 70]) { add(`M${x} 68Q${x} 59 ${x + 8} 59Q${x + 16} 59 ${x + 16} 68V76Q${x + 15} 82 ${x + 8} 82Q${x + 1} 82 ${x} 76Z`, "white"); lines.push(at(null, `M${x + 5} 81V75M${x + 11} 81V75`)); }
  }
  const polys = parts.flatMap((p) => flatten(p.d, p.m ?? undefined)), out = { parts, lines, dots, polys, traits: traits.filter(Boolean) };
  // Points along all the outlines, to see what it lies on
  out.points = parts.flatMap((p) => { const l = flatten(p.d, p.m ?? undefined)[0], n = l.length / 2, step = Math.max(1, Math.floor(n / (p.d.length > 120 ? 22 : 8))), some = []; for (let i = 0; i < n; i += step) some.push([l[i * 2], l[i * 2 + 1]]); return some; });
  // Points all over the inside, to see how much of him is covered, and some on the face
  out.area = []; for (let x = 4; x < 100; x += 8) for (let y = -4; y < 104; y += 8) if (inside(polys.slice(0, 1), x, y) || polys.some((p) => inside([p], x, y))) out.area.push([x, y]);
  const [hx, hy] = SIDE[k] ? [SIDE[k].neck[0] + (SIDE[k].sings ? 5 : 14), SIDE[k].neck[1] - (SIDE[k].sings ? 15 : k === "dig" ? -4 : 6)] : k === "sleep" ? [66, 65] : k === "front" ? [50, 34] : k === "malou" && v % 3 !== 1 ? (v % 3 ? [50, 33] : [72, 30]) : [50, 52];
  out.face = [[0, 0], [-9, -5], [10, -4], [-5, 9], [9, 8]].map(([x, y]) => [hx + x, hy + y]);
  if (made.size >= KEPT) made.delete(made.keys().next().value);
  made.set(key, out);
  return out;
}
export const remembered = () => made.size;
const STRIPES = Array.from({ length: 13 }, (_, i) => `M-10 ${18 + i * 10}H110V${22 + i * 10}H-10Z`).join(""), STARS = [[24, 44], [44, 36], [62, 48], [36, 60], [54, 64], [72, 40], [20, 96], [40, 108], [60, 98], [80, 110], [50, 124]].map(([x, y]) => `M${x} ${y - 7}L${x + 2} ${y - 2}L${x + 7} ${y - 2}L${x + 3} ${y + 1}L${x + 5} ${y + 7}L${x} ${y + 3}L${x - 5} ${y + 7}L${x - 3} ${y + 1}L${x - 7} ${y - 2}L${x - 2} ${y - 2}Z`).join("");
const FLOWERS = (n) => Array.from({ length: 16 }, (_, i) => i).filter((i) => i % 2 === n).map((i) => ovalPath(14 + ((i * 23) % 74), 30 + ((i * 37) % 94), 5.5)).join("");

export const ALBUM = [...KINDS, ...new Set([...SIDE_KINDS, ...FRONT_KINDS].map((n) => (n === "bow" ? "bow2" : n))), "shirt", "sailor", "star", "spiky", "yawn", "lick", "dream"];

// From the 100 x 100 drawing to its place in the picture
export function placed(dog) { const r = ((dog.t ?? 0) * Math.PI) / 180, s = dog.z / 100, c = Math.cos(r) * s, n = Math.sin(r) * s, f = dog.f ? -1 : 1; return [c * f, n * f, -n, c, dog.x - (c * f * 50 - n * 48), dog.y - (n * f * 50 + c * 48)]; }
const moved = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const onPicture = (dog) => { const m = placed(dog); return build(dog.k, dog.v).points.map(([x, y]) => moved(m, x, y)); };
export const points = (dog, which) => { const m = placed(dog); return build(dog.k, dog.v)[which].map(([x, y]) => moved(m, x, y)); };
export const within = (dog, x, y) => { const m = placed(dog); return build(dog.k, dog.v).polys.some((p) => { const q = []; for (let i = 0; i < p.length; i += 2) q.push(...moved(m, p[i], p[i + 1])); return inside([q], x, y); }); };

// --- As a drawing of its own, for pages ------------------------------------------------------------------------------------
let cut = 0;
const mat = (m) => (m ? ` transform="matrix(${m.map((n) => Math.round(n * 1000) / 1000).join(" ")})"` : "");
function svg(k, v, ink, w, fill, colour) {
  const o = build(k, v), id = `dog${++cut}`, thin = (m) => w / (m ? Math.hypot(m[0], m[1]) : 1);
  return `<g stroke-linejoin="round" stroke-linecap="round">${o.parts.map((p, i) => `<g${mat(p.m)}><path d="${p.d}" fill="${colour ? HAPPY[p.c] : fill}"/>${colour && p.over?.length ? `<clipPath id="${id}-${i}"><path d="${p.d}"/></clipPath><g clip-path="url(#${id}-${i})">${p.over.map((q, j) => (q.on ? `<clipPath id="${id}-${i}-${j}"><path d="${q.on}"/></clipPath><path d="${q.d}" fill="${HAPPY[q.c]}" clip-path="url(#${id}-${i}-${j})"/>` : `<path d="${q.d}" fill="${HAPPY[q.c]}"/>`)).join("")}</g>` : ""}<path d="${p.d}" fill="none" stroke="${ink}" stroke-width="${thin(p.m)}"/></g>`).join("")}${o.lines.map((l) => `<path d="${l.d}"${mat(l.m)} fill="none" stroke="${ink}" stroke-width="${thin(l.m)}"/>`).join("")}${o.dots.map((l) => `<path d="${l.d}"${mat(l.m)} fill="${ink}"/>`).join("")}</g>`;
}
export const outline = (k, v = 0, ink = "currentColor", fill = "none", w = 3) => svg(k, v, ink, w, fill, false);
export const inColour = (k, v = 0, w = 2.8) => svg(k, v, HAPPY.ink, w, "none", true);

// --- Happy, in colour: grey and white, with his blue jacket and yellow harness ------------------------------------
const INK = "#3a2f35", W = "#f8f3ea", G = "#8d8b93", D = "#5b5962", PINK = "#e79a9a", BLUE = "#3f74b0", NAVY = "#2b5488", GOLD = "#f6c62f";
const part = (d, fill, w = 2.6) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`, bare = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const HEAD = part("M24 42L14 10Q28 14 37 24Q50 17 63 24Q72 14 86 10L76 42Q82 54 78 66Q74 64 72 75Q66 72 62 82Q55 77 50 88Q45 77 38 82Q34 72 28 75Q26 64 22 66Q18 54 24 42Z", G) + bare("M20 16Q28 19 33 27L27 36Z", PINK) + bare("M80 16Q72 19 67 27L73 36Z", PINK)
  + bare("M50 24Q46 40 47 54L53 54Q54 40 50 24Z", D) + bare("M27 41Q35 30 45 40Q46 46 43 46Q36 40 28 46Z", W) + bare("M73 41Q65 30 55 40Q54 46 57 46Q64 40 72 46Z", W)
  + bare("M23 62Q34 54 50 54Q66 54 77 62Q76 65 72 73Q66 71 62 80Q55 76 50 85Q45 76 38 80Q34 71 28 73Q24 65 23 62Z", W) + `<g fill="#17141a"><circle cx="37" cy="49" r="3.400"/><circle cx="63" cy="49" r="3.400"/><path d="M43 57Q50 53 57 57Q56 64 50 65Q44 64 43 57Z"/></g><circle cx="38.200" cy="47.800" r="1.100" fill="#fff"/><circle cx="64.200" cy="47.800" r="1.100" fill="#fff"/>`;
const smile = (open) => (open ? bare("M43 69Q50 74 57 69Q56 79 50 79Q44 79 43 69Z", "#8f3a3f") + bare("M46 75Q50 72 54 75Q53 80 50 80Q47 80 46 75Z", "#f08d92") : `<path d="M50 65Q46 72 39 69M50 65Q54 72 61 69" fill="none" stroke="${INK}" stroke-width="2.200"/>`);
export const happyFace = (open = false) => `<g stroke-linejoin="round" stroke-linecap="round">${HEAD}${smile(open)}</g>`;
// Sitting, seen from the front, 100 wide and 150 high
export const happySits = (open = true) => `<g stroke-linejoin="round" stroke-linecap="round"><g class="tail">${part("M76 118Q92 112 90 98Q84 94 83 104Q80 110 72 110Z", G)}</g>${part("M26 146Q14 144 18 126Q24 92 50 88Q76 92 82 126Q86 144 74 146Z", W)}${part("M22 122Q24 94 36 84H64Q76 94 78 122Q50 134 22 122Z", BLUE)}<path d="M23 116Q50 128 77 116" fill="none" stroke="${NAVY}" stroke-width="2.600"/>${part("M33 86Q50 104 67 86L71 91Q62 102 54 105V126H46V105Q38 102 29 91Z", GOLD)}${part("M34 122Q32 136 32 143Q32 148 42 148Q48 148 47 142L46 124Z", W)}${part("M66 122Q68 136 68 143Q68 148 58 148Q52 148 53 142L54 124Z", W)}<path d="M37 147v-4M42 147v-4M58 147v-4M63 147v-4" stroke="${INK}" stroke-width="1.800"/><g class="head">${HEAD}${smile(open)}</g></g>`;
