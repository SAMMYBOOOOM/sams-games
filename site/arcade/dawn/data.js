// Hold Till Dawn: every weapon, thing to build, enemy, upgrade and surprise, with its numbers. What they do is
// in rules.js, and what they are called is in words.js. Lengths are in tiles, times in seconds.

// --- Weapons -----------------------------------------------------------------------------------------------------------
// kind: gun (hits at once), shell (flies), throw (lands and goes off), spray, arc (jumps between enemies), melee, wave or hook.
// tier: how late in the night it is unlocked. ammo 0: never runs out.
export const WEAPONS = {
  pistol: { kind: "gun", tier: 0, dmg: 13, rate: 4.5, spread: 0.03, range: 12, ammo: 0, knock: 0.12 },
  revolver: { kind: "gun", tier: 1, dmg: 48, rate: 2.1, spread: 0.02, range: 14, ammo: 60, pierce: 2, knock: 0.35 },
  smgs: { kind: "gun", tier: 1, dmg: 9, rate: 14, spread: 0.13, range: 9, ammo: 340, knock: 0.05 },
  shotgun: { kind: "gun", tier: 1, dmg: 10, rate: 1.5, spread: 0.34, pellets: 9, range: 7, ammo: 52, knock: 0.3 },
  rifle: { kind: "gun", tier: 2, dmg: 18, rate: 8, spread: 0.05, range: 14, ammo: 260, knock: 0.1 },
  sniper: { kind: "gun", tier: 2, dmg: 170, rate: 1, spread: 0, range: 26, ammo: 32, pierce: 99, knock: 0.5 },
  minigun: { kind: "gun", tier: 3, dmg: 14, rate: 22, spread: 0.11, range: 12, ammo: 640, spin: 0.6, slow: 0.62, knock: 0.08 },
  grenade: { kind: "throw", tier: 1, dmg: 95, rate: 1.3, range: 8, ammo: 14, boom: 2.5, fuse: 0.75, speed: 11 },
  launcher: { kind: "shell", tier: 2, dmg: 85, rate: 1.7, range: 12, ammo: 26, boom: 2.2, speed: 13, bounces: 1, fuse: 1.1 },
  rocket: { kind: "shell", tier: 3, dmg: 210, rate: 0.9, range: 18, ammo: 14, boom: 3.1, speed: 17 },
  molotov: { kind: "throw", tier: 1, dmg: 26, rate: 1.1, range: 7, ammo: 12, fuse: 0.65, speed: 11, zone: "fire", zoneR: 1.9, zoneT: 7 },
  flamer: { kind: "spray", tier: 2, dmg: 62, rate: 12, spread: 0.3, range: 5, ammo: 300, burn: 3 },
  freezer: { kind: "spray", tier: 2, dmg: 22, rate: 12, spread: 0.32, range: 5.2, ammo: 300, chill: 1.7 },
  tesla: { kind: "arc", tier: 3, dmg: 26, rate: 6, range: 7.5, ammo: 220, jumps: 5 },
  acid: { kind: "shell", tier: 2, dmg: 24, rate: 2.2, range: 10, ammo: 42, speed: 12, zone: "acid", zoneR: 1.5, zoneT: 6 },
  nailgun: { kind: "gun", tier: 1, dmg: 14, rate: 7, spread: 0.06, range: 10, ammo: 210, pin: 1.1 },
  crossbow: { kind: "shell", tier: 1, dmg: 85, rate: 1.5, range: 16, ammo: 18, speed: 24, pierce: 3, back: true },
  saw: { kind: "shell", tier: 2, dmg: 48, rate: 1.8, range: 22, ammo: 26, speed: 13, pierce: 99, bounces: 7 },
  harpoon: { kind: "hook", tier: 2, dmg: 75, rate: 1.2, range: 10, ammo: 28, pierce: 4 },
  sonic: { kind: "wave", tier: 2, dmg: 26, rate: 1.3, spread: 0.6, range: 5.5, ammo: 44, knock: 4.2 },
  flare: { kind: "shell", tier: 1, dmg: 34, rate: 1.6, range: 12, ammo: 20, speed: 15, zone: "flare", zoneR: 4.5, zoneT: 11, burn: 5 },
  hole: { kind: "throw", tier: 3, dmg: 170, rate: 0.7, range: 9, ammo: 6, fuse: 0.8, speed: 11, zone: "hole", zoneR: 4.2, zoneT: 2.8 },
  bat: { kind: "melee", tier: 1, dmg: 44, rate: 2.3, spread: 1, range: 1.7, ammo: 0, knock: 1.3, bat: true },
  chainsaw: { kind: "melee", tier: 2, dmg: 27, rate: 10, spread: 0.55, range: 1.6, ammo: 420, knock: 0, holds: true },
  // Final forms: what a weapon (from) can become once it has the right change (needs) and one more. tier 9: never unlocked.
  // ricochet: how many more it bounces to. volt: the chance of lightning. blast: how wide each hit bursts. volley: how many at once.
  // cluster: small bombs it leaves. last: how wide the end of its flight bursts. shock: how wide each swing shakes the ground.
  dragon: { kind: "gun", tier: 9, from: "shotgun", needs: "fire", dmg: 13, rate: 1.8, spread: 0.38, pellets: 14, range: 7.5, ammo: 64, knock: 0.34, burn: 3, scorch: true },
  lastword: { kind: "gun", tier: 9, from: "revolver", needs: "pierce", dmg: 120, rate: 2.6, spread: 0.01, range: 18, ammo: 72, pierce: 5, knock: 0.9, ricochet: 2 },
  storms: { kind: "gun", tier: 9, from: "smgs", needs: "volt", dmg: 12, rate: 17, spread: 0.13, range: 10, ammo: 480, knock: 0.05, volt: 0.24 },
  hornet: { kind: "gun", tier: 9, from: "rifle", needs: "bounce", dmg: 23, rate: 9.5, spread: 0.04, range: 15, ammo: 360, knock: 0.1, ricochet: 4 },
  verdict: { kind: "gun", tier: 9, from: "sniper", needs: "burst", dmg: 250, rate: 1.1, spread: 0, range: 30, ammo: 36, pierce: 99, knock: 0.6, blast: 1.6 },
  whiteout: { kind: "gun", tier: 9, from: "minigun", needs: "ice", dmg: 16, rate: 25, spread: 0.12, range: 13, ammo: 880, spin: 0.35, slow: 0.8, knock: 0.08, chill: 0.05 },
  pinata: { kind: "throw", tier: 9, from: "grenade", needs: "split", dmg: 120, rate: 1.4, range: 9, ammo: 18, boom: 2.6, fuse: 0.75, speed: 11, cluster: 6 },
  swarm: { kind: "shell", tier: 9, from: "rocket", needs: "seek", dmg: 105, rate: 1, range: 20, ammo: 22, boom: 2.1, speed: 14, volley: 4, seek: true },
  ballista: { kind: "shell", tier: 9, from: "crossbow", needs: "heavy", dmg: 180, rate: 1.3, range: 17, ammo: 26, speed: 26, pierce: 99, back: true, last: 2.5 },
  furnace: { kind: "spray", tier: 9, from: "flamer", needs: "big", dmg: 110, rate: 12, spread: 0.34, range: 6.8, ammo: 480, burn: 5 },
  thunder: { kind: "arc", tier: 9, from: "tesla", needs: "quick", dmg: 38, rate: 7.5, range: 9, ammo: 340, jumps: 13 },
  buzzkill: { kind: "shell", tier: 9, from: "saw", needs: "split", dmg: 52, rate: 1.8, range: 26, ammo: 32, speed: 14, pierce: 99, bounces: 13, volley: 3 },
  homerun: { kind: "melee", tier: 9, from: "bat", needs: "heavy", dmg: 105, rate: 2.4, spread: 1.25, range: 2.1, ammo: 0, knock: 3, bat: true, shock: 2.6 },
  mercy: { kind: "melee", tier: 9, from: "chainsaw", needs: "drain", dmg: 46, rate: 11, spread: 0.75, range: 2.1, ammo: 560, knock: 0, holds: true },
};
export const GUNS = Object.keys(WEAPONS), PLAIN = GUNS.filter((k) => WEAPONS[k].tier < 9), FINALS = GUNS.filter((k) => WEAPONS[k].tier === 9);
export const finalOf = (gun) => FINALS.find((k) => WEAPONS[k].from === gun);
export const SLOTS = 5; // carried besides the pistol

// Changes to one weapon, chosen between waves. fits: which kinds can have it.
export const MODS = {
  fire: {}, ice: {}, volt: {}, drain: {}, quick: {}, heavy: {}, burst: {},
  big: { ammo: true },
  pierce: { fits: ["gun", "hook"] }, bounce: { fits: ["gun"] }, seek: { fits: ["shell", "throw"] }, split: { fits: ["gun", "shell", "throw", "arc"] },
};
export const modFits = (mod, gun) => { const m = MODS[mod], g = WEAPONS[gun]; return (!m.fits || m.fits.includes(g.kind)) && (!m.ammo || g.ammo > 0); };

// --- Things to build ---------------------------------------------------------------------------------------------------------
// solid: stops people and enemies. low: crawlers and leapers get past. floor: walked over. power: what it takes from the generator.
export const BUILDS = {
  barricade: { cost: 10, hp: 130, solid: true, low: true, wood: true },
  steel: { cost: 30, hp: 460, solid: true },
  sandbags: { cost: 16, hp: 210, solid: true, low: true },
  door: { cost: 25, hp: 240, solid: true, door: true },
  wire: { cost: 12, hp: 90, floor: true },
  spikes: { cost: 20, hp: 120, floor: true },
  oil: { cost: 8, hp: 1, floor: true },
  barrel: { cost: 15, hp: 25, solid: true, low: true },
  mine: { cost: 12, hp: 1, floor: true },
  turret: { cost: 60, hp: 160, solid: true, power: 2, range: 7.5, dmg: 10, rate: 5 },
  flamet: { cost: 75, hp: 190, solid: true, power: 2, range: 3.8, dmg: 48, rate: 8 },
  coil: { cost: 90, hp: 150, solid: true, power: 3, range: 4.8, dmg: 34, rate: 1.4 },
  frost: { cost: 70, hp: 150, solid: true, power: 2, range: 3.8, rate: 4 },
  flood: { cost: 25, hp: 110, solid: true, power: 1, range: 7 },
  decoy: { cost: 30, hp: 280, solid: true, low: true },
  medic: { cost: 65, hp: 120, solid: true, power: 1, range: 2.8, rate: 2 },
  spring: { cost: 25, hp: 130, floor: true },
  fan: { cost: 45, hp: 150, solid: true, power: 2, range: 5, rate: 10 },
  mortar: { cost: 95, hp: 150, solid: true, power: 3, range: 13, near: 3, dmg: 95, rate: 0.36 },
  magnet: { cost: 45, hp: 130, solid: true, power: 1, range: 8, rate: 2 },
  hatch: { cost: 30, hp: 1, floor: true },
};
export const KINDS = Object.keys(BUILDS);
export const POWER = 8;      // what the generator gives at first
export const MOST_BUILT = 90;

// --- Enemies -----------------------------------------------------------------------------------------------------------------
// cost: how much of a wave it takes up. from: the earliest hour. r: how wide it is.
export const FOES = {
  walker: { hp: 36, speed: 1.6, dmg: 9, r: 0.32, cost: 1, from: 1, scrap: 1 },
  runner: { hp: 20, speed: 3.3, dmg: 7, r: 0.28, cost: 1.2, from: 1, scrap: 1 },
  crawler: { hp: 26, speed: 2.1, dmg: 7, r: 0.3, cost: 0.9, from: 2, scrap: 1, low: true },
  dog: { hp: 13, speed: 4.1, dmg: 6, r: 0.27, cost: 1, from: 2, scrap: 1, pack: 5 },
  bloater: { hp: 85, speed: 1, dmg: 6, r: 0.46, cost: 3, from: 2, scrap: 3, special: true },
  spitter: { hp: 42, speed: 1.5, dmg: 9, r: 0.32, cost: 3, from: 3, scrap: 3, special: true, range: 6.5 },
  brute: { hp: 290, speed: 1.15, dmg: 24, r: 0.55, cost: 8, from: 3, scrap: 8, special: true, smash: 7 },
  leaper: { hp: 36, speed: 2.5, dmg: 11, r: 0.3, cost: 2.5, from: 3, scrap: 2, special: true },
  riot: { hp: 75, speed: 1.3, dmg: 10, r: 0.36, cost: 3.5, from: 4, scrap: 3, special: true },
  splitter: { hp: 95, speed: 1.2, dmg: 10, r: 0.44, cost: 4, from: 4, scrap: 3, special: true },
  thief: { hp: 44, speed: 3.5, dmg: 0, r: 0.3, cost: 3, from: 4, scrap: 2, special: true },
  digger: { hp: 64, speed: 2.1, dmg: 14, r: 0.36, cost: 4, from: 5, scrap: 4, special: true },
  screamer: { hp: 46, speed: 2, dmg: 5, r: 0.3, cost: 4, from: 5, scrap: 4, special: true },
  burning: { hp: 55, speed: 2.1, dmg: 8, r: 0.32, cost: 3, from: 5, scrap: 3, special: true },
  mimic: { hp: 130, speed: 3.2, dmg: 18, r: 0.38, cost: 4, from: 5, scrap: 10, special: true },
  lurker: { hp: 50, speed: 2.3, dmg: 20, r: 0.3, cost: 4, from: 6, scrap: 4, special: true },
  healer: { hp: 70, speed: 1.5, dmg: 4, r: 0.33, cost: 5, from: 6, scrap: 4, special: true },
  breaker: { hp: 52, speed: 2.1, dmg: 6, r: 0.31, cost: 4, from: 6, scrap: 4, special: true },
  grabber: { hp: 90, speed: 1.4, dmg: 7, r: 0.38, cost: 5, from: 7, scrap: 5, special: true, range: 5.5 },
  raiser: { hp: 100, speed: 1.3, dmg: 5, r: 0.35, cost: 6, from: 7, scrap: 6, special: true },
  twins: { hp: 110, speed: 2.2, dmg: 12, r: 0.34, cost: 4, from: 7, scrap: 4, special: true, pack: 2 },
  bender: { hp: 95, speed: 1.3, dmg: 8, r: 0.36, cost: 6, from: 8, scrap: 6, special: true },
  wick: { hp: 34, speed: 2.9, dmg: 6, r: 0.3, cost: 2.5, from: 3, scrap: 2, special: true },
  tar: { hp: 90, speed: 1.35, dmg: 10, r: 0.4, cost: 3.5, from: 4, scrap: 3, special: true },
  flicker: { hp: 60, speed: 2.3, dmg: 12, r: 0.3, cost: 3.5, from: 5, scrap: 3, special: true },
  drifter: { hp: 55, speed: 1.5, dmg: 8, r: 0.36, cost: 4, from: 6, scrap: 4, special: true, fly: true },
  bit: { hp: 14, speed: 2.7, dmg: 5, r: 0.22, cost: 0, from: 99, scrap: 0, low: true }, // what a splitter falls into
  nest: { hp: 420, speed: 0, dmg: 0, r: 0.6, cost: 0, from: 99, scrap: 15, special: true, fixed: true }, // for one of the jobs
  spool: { hp: 300, speed: 0, dmg: 0, r: 0.42, cost: 0, from: 99, scrap: 6, special: true, fixed: true }, // the Tailor's
  butcher: { hp: 2600, speed: 1.5, dmg: 32, r: 0.8, cost: 0, from: 99, scrap: 60, boss: true, smash: 9 },
  choir: { hp: 850, speed: 1, dmg: 14, r: 0.5, cost: 0, from: 99, scrap: 20, boss: true, count: 3 },
  mole: { hp: 2300, speed: 3, dmg: 30, r: 0.75, cost: 0, from: 99, scrap: 60, boss: true, smash: 5 },
  dark: { hp: 2000, speed: 1.9, dmg: 24, r: 0.6, cost: 0, from: 99, scrap: 60, boss: true },
  mother: { hp: 3000, speed: 0.75, dmg: 26, r: 0.95, cost: 0, from: 99, scrap: 60, boss: true, smash: 4 },
  crew: { hp: 620, speed: 2.5, dmg: 7, r: 0.36, cost: 0, from: 99, scrap: 15, boss: true, count: 4, range: 9 },
  conductor: { hp: 2300, speed: 1.7, dmg: 24, r: 0.6, cost: 0, from: 99, scrap: 60, boss: true },
  tailor: { hp: 2500, speed: 1.6, dmg: 22, r: 0.6, cost: 0, from: 99, scrap: 60, boss: true },
};
export const FOE_KINDS = Object.keys(FOES);
export const ENEMIES = FOE_KINDS.filter((k) => FOES[k].from < 99);
export const BOSSES = FOE_KINDS.filter((k) => FOES[k].boss);
// A trait makes any enemy different. hp, speed and size multiply.
export const TRAITS = {
  armoured: { hp: 1.3 }, swift: { speed: 1.45 }, giant: { hp: 3, size: 1.5, speed: 0.85 }, mending: { hp: 1.3 },
  bursting: {}, frosty: { hp: 1.3 }, charged: { hp: 1.3 }, golden: { hp: 2, speed: 1.15 },
};
export const TRAIT_KINDS = Object.keys(TRAITS);
// What a wave is made of, besides the crowd. One is drawn each hour.
export const THEMES = {
  mixed: ENEMIES.filter((k) => FOES[k].special), horde: ["bloater", "crawler"], hunt: ["dog", "leaper", "runner", "thief"], siege: ["brute", "spitter", "burning", "bloater", "wick"],
  shadows: ["lurker", "grabber", "mimic", "leaper", "flicker"], ward: ["healer", "raiser", "screamer", "spitter"], under: ["digger", "crawler", "splitter"], law: ["riot", "bender", "breaker", "brute"], family: ["twins", "splitter", "dog", "bloater"],
  circus: ["wick", "flicker", "drifter", "twins", "leaper"], swamp: ["tar", "crawler", "digger", "spitter"],
};

// --- The crew ------------------------------------------------------------------------------------------------------------------
export const ROLES = {
  engineer: { gun: "nailgun", cool: 30, add: { cost: -0.2 } },
  medic: { gun: "flare", cool: 32, add: { revive: 0.8, regen: 0.6 } },
  gunner: { gun: "smgs", cool: 34, add: { ammo: 0.35, rate: 0.06 } },
  scout: { gun: "crossbow", cool: 26, add: { speed: 0.12, reach: 0.8 } },
  sapper: { gun: "grenade", cool: 26, add: { boom: 0.25 } },
  spark: { gun: "molotov", cool: 30, add: { volt: 0.25 }, power: 2 },
  hunter: { gun: "revolver", cool: 30, add: { special: 0.25 } },
  bouncer: { gun: "bat", cool: 28, add: { hp: 0.35, melee: 0.3 } },
};
export const ROLE_KINDS = Object.keys(ROLES);

// Upgrades to choose from between waves. add: changes to the numbers below. most: how often it can be taken. rare: 1 to 3.
export const BASE = { hp: 1, speed: 1, dmg: 1, rate: 1, crit: 0.04, critx: 2, regen: 0, reach: 1.7, scrap: 1, ammo: 1, take: 1, boom: 1, boomr: 1, fire: 1, cold: 1, volt: 1, jumps: 0, melee: 1, roll: 1, skill: 1, revive: 1, cost: 1, wall: 1, tower: 1, special: 1, far: 0, near: 0, free: 0, thorns: 0, slots: 0, lit: 0, last: 0, drain: 0 };
export const PERKS = {
  vigour: { add: { hp: 0.25 }, most: 4, rare: 1 }, legs: { add: { speed: 0.08 }, most: 3, rare: 1 }, trigger: { add: { rate: 0.1 }, most: 4, rare: 1 }, punch: { add: { dmg: 0.12 }, most: 5, rare: 1 },
  eye: { add: { crit: 0.08 }, most: 4, rare: 1 }, cruel: { add: { critx: 0.7 }, most: 3, rare: 2 }, mend: { add: { regen: 1 }, most: 3, rare: 1 }, magnet: { add: { reach: 1.4 }, most: 2, rare: 1 },
  salvage: { add: { scrap: 0.25 }, most: 3, rare: 1 }, pockets: { add: { ammo: 0.35 }, most: 3, rare: 1 }, hide: { add: { take: -0.1 }, most: 4, rare: 1 }, mason: { add: { wall: 0.45 }, most: 3, rare: 1 },
  tinker: { add: { tower: 0.28 }, most: 4, rare: 1 }, dynamo: { most: 3, rare: 1 }, haggle: { add: { cost: -0.12 }, most: 2, rare: 1 }, blast: { add: { boomr: 0.2, boom: 0.1 }, most: 3, rare: 2 },
  arson: { add: { fire: 0.45 }, most: 3, rare: 2 }, shatter: { add: { cold: 0.4 }, most: 2, rare: 2 }, storm: { add: { volt: 0.25, jumps: 1 }, most: 3, rare: 2 }, brawl: { add: { melee: 0.3, near: 0.12 }, most: 3, rare: 1 },
  marksman: { add: { far: 0.3 }, most: 2, rare: 1 }, slayer: { add: { special: 0.25 }, most: 3, rare: 1 }, roller: { add: { roll: -0.3 }, most: 2, rare: 1 }, study: { add: { skill: -0.18 }, most: 3, rare: 1 },
  angel: { add: { revive: 0.8 }, most: 2, rare: 1 }, thorns: { add: { thorns: 16 }, most: 3, rare: 1 }, daylight: { add: { lit: 0.25 }, most: 2, rare: 2 }, grit: { add: { last: 0.45 }, most: 2, rare: 2 },
  drain: { add: { drain: 1.2 }, most: 3, rare: 2 }, lucky: { add: { free: 0.18 }, most: 3, rare: 2 }, belt: { add: { slots: 1 }, most: 2, rare: 2 },
  rush: { most: 1, rare: 2 }, parcel: { most: 1, rare: 2 }, wind: { most: 1, rare: 3 }, blades: { most: 3, rare: 3 }, chain: { most: 2, rare: 3 },
};
// Found only in Road to Dawn. Each changes how you play.
export const RELICS = ["lantern", "clock", "mirror", "glass", "goldgun", "boots", "dice", "bell", "totem", "iron", "hunger", "drone", "matchbox", "coin"];

// Good and bad changes to the rules. hour: for one wave. road: a curse on a stage of Road to Dawn. week: for the weekly challenge.
export const TWISTS = {
  haste: { hour: true, road: true, week: true }, tough: { hour: true, road: true, week: true }, crowd: { hour: true, road: true, week: true }, dark: { hour: true, road: true, week: true },
  frail: { road: true, week: true }, unwell: { hour: true, road: true, week: true }, volatile: { hour: true, road: true, week: true }, giants: { hour: true, road: true, week: true }, tiny: { hour: true, road: true, week: true },
  rust: { hour: true, road: true }, scarce: { road: true, week: true }, slick: { hour: true, road: true, week: true }, leash: { road: true, week: true }, elite: { hour: true, road: true, week: true }, echo: { hour: true, road: true, week: true },
  bounty: { hour: true, good: true }, armed: { hour: true, good: true }, frenzy: { hour: true, good: true }, charity: { hour: true, good: true },
  nopower: { week: true }, nobuild: { week: true }, shuffle: { week: true }, quiet: { week: true }, bosses: { week: true }, onehit: { week: true },
};
// Weekly rules that don't go together
export const CLASH = [["nopower", "nobuild"], ["giants", "tiny"], ["giants", "crowd"], ["shuffle", "quiet"], ["tough", "onehit"], ["frail", "onehit"], ["giants", "onehit"], ["scarce", "quiet"], ["nopower", "dark"], ["tiny", "haste"]];

// Surprises during a wave. time: how long each lasts.
export const EVENTS = { blackout: 22, fog: 30, rain: 40, airdrop: 45, redmoon: 30, survivor: 40, gasleak: 24, meteors: 16, surge: 22, roulette: 24, radio: 30, stampede: 12, stray: 45, airy: 26, statues: 20 };
// Lying about, or dropped by enemies. good: how long it lasts.
export const DROPS = { rage: 11, plenty: 11, wings: 13, stopwatch: 5, flash: 0, bubble: 20, medkit: 0, vacuum: 0 };
export const DROP_KINDS = Object.keys(DROPS);
// Extra jobs during a wave, and what a stage of Road to Dawn can ask for.
export const JOBS = ["hold", "fetch", "hunt", "nests"];
export const GOALS = ["waves", "hold", "fetch", "nests", "hunt", "rush"];

// --- Ways to play ----------------------------------------------------------------------------------------------------------------
export const MODES = ["night", "endless", "road", "daily", "weekly"];
export const LEVELS = { calm: { hp: 0.8, dmg: 0.6, many: 0.75, late: 0 }, normal: { hp: 1, dmg: 1, many: 1, late: 0 }, hard: { hp: 1.2, dmg: 1.35, many: 1.25, late: 0.03 }, nightmare: { hp: 1.45, dmg: 1.8, many: 1.5, late: 0.07 } }; // late: how much tougher they get each hour on top of that, as final forms make a crew much stronger
export const FINAL_FROM = 4; // the first hour with final forms
export const MOST = 4;      // people in a crew, computers included
export const HOURS = 10;    // waves in a night, from 8 pm to 6 am
export const BREAK = 25;    // seconds to build between waves
export const PLACES = ["station", "hospital", "subway", "mall", "harbour", "roofs", "funfair", "graveyard"];
// The stops on Road to Dawn
export const STOPS = ["fight", "elite", "market", "shrine", "rest", "unknown", "boss"];
export const DEEPEST = 10;  // how hard Road to Dawn can be made, one step for each time it is finished
// Medals, kept on the device that earned them. Some come with a hat. goal: how much of something it takes.
export const MEDALS = {
  first: { hat: "beanie" }, dawn: { hat: "cowboy" }, hard: { hat: "horns" }, nightmare: { hat: "crown" }, alone: { hat: "mask" }, road: { hat: "tophat" }, deep: {}, endless: { goal: 15 },
  thousand: { goal: 1000, hat: "mohawk" }, legion: { goal: 20000, total: true }, clean: {}, angel: { goal: 5, hat: "halo" }, edge: { goal: 40 }, smith: { hat: "welder" }, arsenal: { goal: 3 }, mason: { goal: 40, hat: "hardhat" },
  hunter: { goal: 8 }, days: { goal: 5 }, week: {}, stray: { hat: "ears" },
};
export const HATS = Object.values(MEDALS).map((m) => m.hat).filter(Boolean);
export const SAYINGS = ["here", "help", "hold", "build", "ready", "thanks", "nice", "run"]; // instead of chat
