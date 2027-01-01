import * as rules from "../../site/ghost/rules.js";

// A made-up night: every picture and card has a few ideas out of sixty.
export function fakePack(seed = 1, pictures = 150, each = 14) {
  const S = { seed }, tags = Array.from({ length: 60 }, (_, i) => "t" + i), some = (k) => { const out = {}; while (Object.keys(out).length < k) out[tags[Math.floor(rules.rand(S) * 60)]] = 1; return out; };
  return { night: "2027-01-01", tags, pictures: Array.from({ length: pictures }, (_, i) => ({ tags: some(7), main: ["m" + (i % 90)], at: [0.5, 0.4] })), cases: [0, 1, 2].map((s) => Array.from({ length: each }, (_, i) => ({ key: `k${s}-${i}`, tags: some(5) }))) };
}
