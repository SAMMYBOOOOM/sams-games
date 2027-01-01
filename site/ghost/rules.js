// The rules of The 2 A.M. Ghost, used by the server, the computer players and the page. There is no page
// or network code here. A fan version of Mysterium: see docs/ghost.md.
//
// One ghost and 1 to 6 investigators play together. Each investigator has a suspect, a place and an object
// to find, in that order. The ghost knows them all but can only send pictures. After seven rounds it is
// dawn. If enough have found theirs, the ghost shows who really did it, and everyone votes.
//
// Player 0 is the ghost, and players 1 to n are the investigators. In the arrays below, i is an
// investigator counted from 0, so player i + 1.
//
// "pack" is one night's pictures (see painter/):
//   pictures: [{ tags: { sea: 1, ... }, main: ["owl", ...] }]   cases: [[suspects], [places], [objects]], each { key, tags }
export const ROUNDS = 7, MOST = 6, HAND = 7, STAGES = 3, FORGES = 5, SEND_MOST = 7;
export const MODES = ["classic", "restless", "accomplice"], LEVELS = ["easy", "normal", "hard"];
export const EVENTS = ["fog", "upside", "grey", "keyhole", "gale", "fullmoon", "hush", "crossed", "candles", "draught", "hurry"];
const LOOKS = ["fog", "upside", "grey", "keyhole"]; // these change how the pictures sent that round look
export const ACCOMPLICE_FROM = 3; // investigators
// Things to say. Each is shown in the reader's own language (words.js).
export const LINES = ["agree", "disagree", "sure", "unsure", "help", "lookhere", "colour", "shape", "mood", "detail", "mine", "yours", "same", "opposite", "thinkagain", "trust", "strange", "forged", "wait", "ready", "sorry", "thanks", "welldone", "hello"];
export const EMOJI = ["👍", "👎", "🤔", "😱", "😂", "😍", "😭", "🤯", "👀", "👻", "🕯️", "🔍", "🗝️", "🌙", "🔥", "🌊", "🌲", "❄️", "🩸", "💀", "🎭", "⏳", "❓", "❗"];
export const JOIN = ["not", "or", "and", "because"]; // words that join others

// --- Chance ---------------------------------------------------------------------------------------------
// Kept in the game itself, so that the daily case is the same for everyone.
export function rand(G) {
  let t = (G.seed = (G.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const seedOf = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h | 0; };
const mix = (G, list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(G) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// --- Setting up --------------------------------------------------------------------------------------------
export const clean = (o = {}, old = {}) => ({
  mode: MODES.includes(o.mode) ? o.mode : old.mode ?? "classic",
  level: LEVELS.includes(o.level) ? o.level : old.level ?? "normal",
  timer: typeof o.timer === "boolean" ? o.timer : old.timer ?? false,
});
export const SWAPS = { easy: 7, normal: 3, hard: 2 };
export const cardsFor = (level, n) => ({ easy: Math.max(4, n + 1), normal: Math.max(5, n + 2), hard: Math.max(7, n + 3) })[level];
// How many of the last three pictures someone sees before voting. Small teams always see them all.
export const NEED = [2, 4];
export const seesOf = (n, insight) => (n < 3 ? 3 : insight >= NEED[1] ? 3 : insight >= NEED[0] ? 2 : 1);

export function newGame({ n, options = {}, pack, seed = Math.floor(Math.random() * 2 ** 32), used = [], daily = false }) {
  const { mode, level } = clean(options), none = (x) => Array.from({ length: n }, () => structuredClone(x));
  const G = { seed: seed | 0, n, level, daily, mode: mode === "accomplice" && n < ACCOMPLICE_FROM ? "classic" : mode, round: 0, phase: "play", event: null, log: 0,
    stage: none(0), dreams: none([]), album: none([]), sent: none(false), guess: none([]), tried: none([]), ready: none(false), hunch: none({}), tokens: none(0), insight: none(0), went: [],
    hand: [], swaps: SWAPS[level], touched: false, held: null, crossed: null, gone: [], accomplice: null, forge: { hand: [], left: FORGES, done: false, held: null }, accuse: none(null), talk: [], marks: {}, results: null, final: null, over: null };
  const k = cardsFor(level, n);
  G.board = pack.cases.map((list) => spread(G, list, k));
  const picks = G.board.map((list) => mix(G, list));
  G.secret = Array.from({ length: n }, (_, i) => picks.map((p) => p[i]));
  G.spare = picks.map((p) => p.slice(n));
  G.deck = dealDeck(G, pack, used);
  if (G.mode === "accomplice") G.accomplice = Math.floor(rand(G) * n);
  if (G.mode === "restless") G.events = mix(G, EVENTS);
  nextRound(G, pack);
  return G;
}
// Cards for the table that are as unlike each other as can be had, so that two aren't nearly the same.
function spread(G, list, k) {
  const ids = mix(G, list.map((_, i) => i)), out = [];
  const alike = (a, b) => { const A = list[a].tags, B = list[b].tags, both = Object.keys(A).filter((t) => B[t]).length; return both / Math.max(1, Math.min(Object.keys(A).length, Object.keys(B).length)); };
  for (const limit of [0.34, 0.5, 0.67, 2]) for (const id of ids) if (out.length < k && !out.includes(id) && out.every((o) => alike(o, id) < limit)) out.push(id);
  return mix(G, out);
}
// The pictures in an order where the same thing doesn't come back until the others have been seen.
function dealDeck(G, pack, used) {
  const old = new Set(used), ids = mix(G, pack.pictures.map((_, i) => i)).sort((a, b) => old.has(a) - old.has(b)), seen = new Map(), first = [], later = [];
  for (const id of ids) {
    const main = pack.pictures[id].main ?? [];
    if (old.has(id) || main.some((m) => seen.has(m))) later.push(id); else { first.push(id); main.forEach((m) => seen.set(m, 1)); }
  }
  return [...later.reverse(), ...first.reverse()]; // dealt from the end
}
function draw(G, pack, to) {
  while (G.hand.length < to) {
    if (!G.deck.length) { // everything has been seen, which takes a very long game
      const busy = new Set([...G.hand, ...G.forge.hand, ...G.dreams.flat().map((d) => d.pic)]);
      G.deck = mix(G, pack.pictures.map((_, i) => i).filter((i) => !busy.has(i)));
      if (!G.deck.length) return;
    }
    G.hand.push(G.deck.pop());
  }
}
const open = (G, i) => G.stage[i] < STAGES;
export const unfinished = (G) => G.stage.map((_, i) => i).filter((i) => open(G, i));

function nextRound(G, pack) {
  G.round++;
  Object.assign(G, { phase: "play", results: null, touched: false, held: null, crossed: null, went: [], event: null });
  for (const list of G.dreams) for (const d of list) delete d.look;
  for (let i = 0; i < G.n; i++) { G.sent[i] = false; G.guess[i] = []; G.ready[i] = false; G.hunch[i] = {}; }
  if (G.round === 1 || G.round === 4) G.tokens.fill(G.n < 3 ? 0 : 3);
  if (G.mode === "restless" && G.round > 1) {
    const at = G.events.findIndex((e) => (e !== "crossed" || unfinished(G).length > 1) && (e !== "draught" || unfinished(G).some((i) => draughtFrom(G, G.stage[i]).length)));
    G.event = at < 0 ? null : G.events.splice(at, 1)[0];
  }
  if (G.event === "gale") G.hand = [];
  draw(G, pack, G.event === "fullmoon" ? HAND + 4 : HAND);
  if (G.event === "draught") for (const s of new Set(unfinished(G).map((i) => G.stage[i]))) { const can = draughtFrom(G, s); if (can.length) G.gone.push(`${s}:${can[Math.floor(rand(G) * can.length)]}`); }
  if (G.accomplice !== null) { G.forge.done = false; G.forge.held = null; G.forge.hand = []; while (G.forge.hand.length < 3 && G.deck.length) G.forge.hand.push(G.deck.pop()); }
}
// Cards nobody is looking for, and that nobody has chosen before.
const draughtFrom = (G, s) => G.spare[s].filter((c) => !G.gone.includes(`${s}:${c}`));
export const candidates = (G, i) => G.board[G.stage[i]]?.filter((c) => !G.gone.includes(`${G.stage[i]}:${c}`) && !G.tried[i].includes(c)) ?? [];

// --- What players do ------------------------------------------------------------------------------------------
const ints = (list, most) => Array.isArray(list) && list.length <= most && list.every(Number.isInteger) && new Set(list).size === list.length;
const spot = (v) => typeof v === "number" && v >= 0 && v <= 1;
// Returns false if that isn't allowed just now.
export function act(G, p, m, pack) {
  if (!Number.isInteger(p) || p < 0 || p > G.n) return false;
  const i = p - 1, can = ACTIONS[m.act];
  return !!can && can(G, p, i, m, pack) === true;
}
const ACTIONS = {
  // The ghost sends one investigator this round's pictures. One spot in one of them may glow, once a round.
  send(G, p, i, m, pack) {
    const to = m.to;
    if (p !== 0 || G.phase !== "play" || !Number.isInteger(to) || !(to in G.sent) || G.sent[to] || !open(G, to)) return false;
    if (!ints(m.pics, SEND_MOST) || !m.pics.length || !m.pics.every((x) => G.hand.includes(x))) return false;
    const glow = m.glow && m.pics.includes(m.glow.pic) && spot(m.glow.x) && spot(m.glow.y) && !G.touched ? m.glow : null;
    if (glow) G.touched = true;
    const look = LOOKS.includes(G.event) ? { look: G.event } : {};
    const fresh = m.pics.map((pic) => ({ pic, round: G.round, ...look, ...(glow?.pic === pic && { glow: [glow.x, glow.y] }) }));
    if (G.forge.held?.to === to) { fresh.push({ ...G.forge.held.dream, ...look }); G.forge.held = null; }
    G.hand = G.hand.filter((x) => !m.pics.includes(x));
    draw(G, pack, HAND);
    G.sent[to] = true;
    if (G.event === "crossed") {
      (G.held ??= {})[to] = mix(G, fresh);
      if (unfinished(G).every((x) => G.sent[x])) cross(G);
    } else G.dreams[to].push(...mix(G, fresh));
    return true;
  },
  swap(G, p, i, m, pack) {
    if (p !== 0 || !["play", "final"].includes(G.phase) || !G.swaps || !ints(m.pics, 12) || !m.pics.length || !m.pics.every((x) => G.hand.includes(x))) return false;
    G.swaps--;
    const size = G.hand.length;
    G.hand = G.hand.filter((x) => !m.pics.includes(x));
    draw(G, pack, size);
    return true;
  },
  // An investigator chooses a card, or two while two candles burn.
  guess(G, p, i, m) {
    if (i < 0 || G.phase !== "play" || !open(G, i) || !shown(G, i) || !candidates(G, i).includes(m.card)) return false;
    const now = G.guess[i];
    if (now.includes(m.card)) G.guess[i] = now.filter((c) => c !== m.card);
    else G.guess[i] = G.event === "candles" ? [...now, m.card].slice(-2) : [m.card];
    G.ready[i] = false;
    // Hunches were about the old choice, so they are given back.
    G.hunch.forEach((h, j) => { if (i in h) { delete h[i]; G.tokens[j]++; if (open(G, j)) G.ready[j] = false; } });
    return true;
  },
  // Is someone else's choice right? Good hunches show you more at the end.
  hunch(G, p, i, m) {
    if (i < 0 || G.phase !== "play" || !Number.isInteger(m.to) || m.to === i || !G.guess[m.to]?.length || ![true, false, null].includes(m.yes)) return false;
    const mine = G.hunch[i];
    if (m.yes === null) { if (!(m.to in mine)) return false; delete mine[m.to]; G.tokens[i]++; return true; }
    if (!(m.to in mine)) { if (!G.tokens[i]) return false; G.tokens[i]--; }
    mine[m.to] = m.yes;
    return true;
  },
  ready(G, p, i, m, pack) {
    if (i < 0 || G.phase !== "play" || !open(G, i) || !G.guess[i].length) return false;
    G.ready[i] = m.on !== false;
    if (unfinished(G).every((x) => G.ready[x] && shown(G, x))) endRound(G);
    return true;
  },
  // The accomplice slips a picture of their own in among the ghost's.
  forge(G, p, i, m) {
    if (i < 0 || i !== G.accomplice || G.phase !== "play" || G.forge.done || !G.forge.left || m.to === i || !Number.isInteger(m.to) || !(m.to in G.sent) || !open(G, m.to) || !G.forge.hand.includes(m.pic)) return false;
    const dream = { pic: m.pic, round: G.round, forged: true };
    G.forge.hand = G.forge.hand.filter((x) => x !== m.pic);
    G.forge.done = true;
    G.forge.left--;
    if (shown(G, m.to)) { // somewhere among the newest, so that its place gives nothing away
      const list = G.dreams[m.to], from = list.findIndex((d) => d.round === G.round);
      list.splice(from + Math.floor(rand(G) * (list.length - from + 1)), 0, { ...dream, late: true });
      G.ready[m.to] = false;
    } else if (G.held?.[m.to]) G.held[m.to].push(dream); else G.forge.held = { to: m.to, dream };
    return true;
  },
  // Reading the results is over.
  go(G, p, i, m, pack) {
    if (G.phase !== "result" || G.went.includes(p)) return false;
    G.went.push(p);
    return true;
  },
  accuse(G, p, i, m) {
    if (i < 0 || G.phase !== "accuse" || (m.who !== -1 && !(Number.isInteger(m.who) && m.who >= 0 && m.who < G.n && m.who !== i))) return false;
    G.accuse[i] = m.who;
    if (G.accuse.every((x) => x !== null)) caught(G);
    return true;
  },
  // The ghost chooses who really did it, and three last pictures.
  show(G, p, i, m) {
    if (p !== 0 || G.phase !== "final" || !Number.isInteger(m.group) || !(m.group in G.final.groups) || !ints(m.pics, 3) || m.pics.length !== 3 || !m.pics.every((x) => G.hand.includes(x))) return false;
    const pics = [...m.pics], gone = G.accomplice !== null && !G.final.caught; // an accomplice who got away swaps one of them for another
    if (gone) { const other = G.hand.find((x) => !pics.includes(x)); pics[Math.floor(rand(G) * 3)] = other; G.final.false = other; }
    Object.assign(G.final, { culprit: m.group, pics: mix(G, pics), votes: Array(G.n).fill(null) });
    G.hand = G.hand.filter((x) => !m.pics.includes(x) && x !== G.final.false);
    G.phase = "vote";
    return true;
  },
  vote(G, p, i, m) {
    if (i < 0 || G.phase !== "vote" || !Number.isInteger(m.group) || !(m.group in G.final.groups)) return false;
    G.final.votes[i] = m.group;
    if (G.final.votes.every((v) => v !== null)) finish(G);
    return true;
  },
  // Talking: ready-made lines, emoji, and words put together. The ghost has to stay silent until the end.
  say(G, p, i, m, pack) {
    if (!mayTalk(G, p)) return false;
    let what = null;
    if (LINES.includes(m.line)) what = { line: m.line };
    else if (EMOJI.includes(m.emoji)) what = { emoji: m.emoji };
    else if (Array.isArray(m.words) && m.words.length && m.words.length <= 6 && m.words.every((w) => typeof w === "string" && wordFits(G, w, pack))) what = { words: m.words };
    if (!what) return false;
    G.talk.push({ id: ++G.log, p, ...what });
    if (G.talk.length > 40) G.talk.shift();
    return true;
  },
  // Pointing at a spot in a picture, which everyone sees. Everyone has one marker.
  point(G, p, i, m) {
    if (!mayTalk(G, p)) return false;
    if (m.pic === null) { delete G.marks[p]; return true; }
    if (!Number.isInteger(m.pic) || !spot(m.x) || !spot(m.y) || !onTable(G, i, m.pic)) return false;
    G.marks[p] = { pic: m.pic, x: m.x, y: m.y };
    G.talk.push({ id: ++G.log, p, point: m.pic });
    if (G.talk.length > 40) G.talk.shift();
    return true;
  },
};
export const mayTalk = (G, p) => (p > 0 ? G.event !== "hush" || G.phase !== "play" : G.phase === "done");
// A word is a tag, a joining word, a card such as "#1:12", or a player such as "@2".
function wordFits(G, w, pack) {
  if (JOIN.includes(w)) return true;
  if (w[0] === "@") return /^@\d$/.test(w) && +w[1] >= 1 && +w[1] <= G.n;
  if (w[0] === "#") { const [s, c] = w.slice(1).split(":").map(Number); return !!G.board[s]?.includes(c) && w === `#${s}:${c}`; }
  return !!pack?.tags.includes(w);
}
const onTable = (G, i, pic) => G.dreams.some((list) => list.some((d) => d.pic === pic)) || (G.phase === "vote" && i >= 0 && G.final.pics.slice(0, G.final.sees[i]).includes(pic)) || (G.phase === "done" && !!G.final?.pics?.includes(pic));
// While dreams are crossed, nobody sees theirs until all have been sent.
export const shown = (G, i) => G.sent[i] && !G.held;
function cross(G) {
  const [a, b] = mix(G, Object.keys(G.held).map(Number));
  G.crossed = [a, b].sort((x, y) => x - y);
  for (const [i, list] of Object.entries(G.held)) G.dreams[+i === a ? b : +i === b ? a : +i].push(...list);
  G.held = null;
}
function uncross(G) { // once the round is over, the dreams go where they belonged
  const [a, b] = G.crossed, take = (i) => { const fresh = G.dreams[i].filter((d) => d.round === G.round && !d.late); G.dreams[i] = G.dreams[i].filter((d) => !fresh.includes(d)); return fresh; };
  const A = take(a), B = take(b);
  G.dreams[a].push(...B); G.dreams[b].push(...A);
}

// --- The end of a round ------------------------------------------------------------------------------------------
export const needed = (G) => (G.mode === "accomplice" ? G.n - 1 : G.level === "easy" ? Math.ceil(G.n / 2) : G.n); // who must be finished by dawn
function endRound(G) {
  if (G.crossed) uncross(G);
  const was = [...G.stage], right = was.map((s, i) => s < STAGES && G.guess[i].includes(G.secret[i][s])), hits = Array(G.n).fill(0);
  G.hunch.forEach((h, j) => { for (const [i, yes] of Object.entries(h)) if (yes === right[i]) hits[j]++; });
  hits.forEach((x, j) => { G.insight[j] += x; });
  G.results = was.map((s, i) => ({ stage: s, guess: G.guess[i], ok: right[i], hits: hits[i], hunch: G.hunch[i] }));
  for (const i of was.keys()) {
    if (was[i] >= STAGES) continue;
    const page = (G.album[i][was[i]] ??= { dreams: [], tries: [] });
    page.tries.push({ round: G.round, cards: G.guess[i], ok: right[i] });
    if (!right[i]) { G.tried[i].push(...G.guess[i]); continue; }
    page.dreams = G.dreams[i];
    G.dreams[i] = [];
    G.tried[i] = [];
    if (++G.stage[i] === STAGES) G.insight[i] += Math.floor((ROUNDS - G.round) / 2); // finishing early
  }
  G.phase = "result";
  G.went = [];
  G.forge.held = null;
}
// After the results. The server calls this when everyone has read them, or after a while.
export function goOn(G, pack) {
  if (G.phase !== "result") return false;
  const done = G.n - unfinished(G).length;
  if (done < G.n && G.round < ROUNDS) { nextRound(G, pack); return true; }
  for (const list of G.dreams) for (const d of list) delete d.look;
  G.results = null; G.event = null; G.marks = {};
  if (done < needed(G)) { G.phase = "done"; G.over = { won: false, why: "dawn", done, needed: needed(G) }; keep(G); return true; }
  const groups = G.secret.map((s) => [...s]);
  for (let x = 0; groups.length < 3; x++) groups.push(G.spare.map((list) => list[x]));
  G.final = { groups: mix(G, groups), sees: G.insight.map((x) => seesOf(G.n, x)), pics: [], culprit: null, votes: Array(G.n).fill(null), caught: null };
  draw(G, pack, HAND + 2);
  keep(G);
  G.phase = G.accomplice !== null ? "accuse" : "final";
  return true;
}
// Pictures of a stage that was never finished still belong in the album.
function keep(G) { for (const i of unfinished(G)) { const page = (G.album[i][G.stage[i]] ??= { dreams: [], tries: [] }); page.dreams = G.dreams[i]; G.dreams[i] = []; } }
// More than any other one, and it has to be right.
function caught(G) {
  const count = Array(G.n).fill(0);
  for (const who of G.accuse) if (who >= 0) count[who]++;
  const most = Math.max(...count), top = most > 0 ? count.flatMap((c, i) => (c === most ? [i] : [])) : [];
  G.final.caught = top.length === 1 && top[0] === G.accomplice;
  if (G.final.caught) G.final.sees = G.final.sees.map(() => 3);
  else if (top.length === 1) G.final.sees = G.final.sees.map((x) => Math.max(1, x - 1)); // an innocent was blamed
  G.phase = "final";
}
function finish(G) {
  const f = G.final, count = f.groups.map(() => 0);
  f.votes.forEach((v, i) => { if (i !== G.accomplice) count[v]++; else if (!f.caught) count[v] += 2; }); // an accomplice who got away counts twice
  const most = Math.max(...count), won = count[f.culprit] === most && most > 0; // the ghost settles a tie
  G.phase = "done";
  G.over = { won, why: won ? "solved" : "wrong", count };
}

// --- Who has to do something, and what each player may see ------------------------------------------------------------
export function waiting(G) {
  if (G.phase === "play") return [...(unfinished(G).some((i) => !G.sent[i]) ? [0] : []), ...unfinished(G).filter((i) => shown(G, i) && !G.ready[i]).map((i) => i + 1)];
  if (G.phase === "result") return Array.from({ length: G.n + 1 }, (_, p) => p).filter((p) => !G.went.includes(p));
  if (G.phase === "accuse") return G.accuse.flatMap((x, i) => (x === null ? [i + 1] : []));
  if (G.phase === "final") return [0];
  if (G.phase === "vote") return G.final.votes.flatMap((x, i) => (x === null ? [i + 1] : []));
  return [];
}
// Changes when a new time limit should start: each round, each step of the ending, and when the ghost has sent everything.
export const moment = (G) => `${G.round} ${G.phase} ${G.phase === "play" && !waiting(G).includes(0)}`;

export function view(G, p) {
  const ghost = p === 0, i = p - 1, done = G.phase === "done", traitor = i >= 0 && i === G.accomplice, all = ghost || done;
  const dream = ({ forged, late, ...rest }) => ((all || traitor) && forged ? { ...rest, forged } : rest);
  const f = G.final;
  return {
    you: p, n: G.n, mode: G.mode, level: G.level, daily: G.daily, round: G.round, phase: G.phase, event: G.event, board: G.board, gone: G.gone, stage: G.stage, sent: G.sent,
    dreams: G.dreams.map((list) => list.map(dream)), crossing: !!G.held, guess: G.guess, tried: G.tried, ready: G.ready, hunch: G.hunch, tokens: G.tokens, insight: G.insight, results: G.results, went: G.went, talk: G.talk, marks: G.marks,
    crossed: G.phase === "result" || all ? G.crossed : null,
    need: G.phase === "play" || G.phase === "result" ? needed(G) : null,
    album: G.album.map((pages) => pages.map((page) => page && { ...page, dreams: page.dreams.map(dream) })),
    ...(all && { secret: G.secret, accomplice: G.accomplice }),
    ...(ghost && { hand: G.hand, swaps: G.swaps, touched: G.touched }),
    ...(traitor && { accomplice: i, forge: { hand: G.forge.hand, left: G.forge.left, done: G.forge.done } }),
    accused: done || G.phase === "final" || G.phase === "vote" ? G.accuse : G.accuse.map((x, j) => (j === i ? x : x === null ? null : true)),
    final: f && { groups: f.groups, caught: f.caught, sees: f.sees, culprit: all ? f.culprit : null, false: all ? f.false ?? null : null, pics: all ? f.pics : f.pics.slice(0, f.sees[i]), votes: done ? f.votes : f.votes.map((v, j) => (j === i ? v : v === null ? null : true)) },
    over: G.over,
  };
}
