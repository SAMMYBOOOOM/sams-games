// The small pictures for the menu and the homepage.
import { inColour, outline } from "./dogs.js";

const sheep = (items, sky, ground) => `<svg viewBox="0 0 120 84" role="presentation"><rect width="120" height="84" fill="${sky}"/><path d="M0 58Q40 50 120 60V84H0Z" fill="${ground}"/>${items}</svg>`;
const put = (x, y, s, d) => `<g transform="translate(${x} ${y}) scale(${s})">${d}</g>`;
export const PICTURES = { // a small one for each way to play
  classic: () => sheep(put(6, 30, 0.46, outline("sit", 1, "#8fb37c", "#a9cb93")) + put(38, 22, 0.56, inColour("sit", 9)) + put(88, 8, 0.28, outline("run", 3, "#aecbdc", "#c4dcea")), "#c4dcea", "#a9cb93"),
  daily: () => sheep(`<rect x="26" y="9" width="68" height="68" rx="7" fill="#fbf7ef" stroke="#3a2f35" stroke-width="2.500"/><path d="M26 16Q26 9 33 9H87Q94 9 94 16V25H26Z" fill="#e0564b" stroke="#3a2f35" stroke-width="2.500"/>` + put(38, 28, 0.44, inColour("face", 12)), "#f3dfae", "#e6c98a"),
  race: () => sheep(put(0, 32, 0.46, inColour("run", 9)) + put(54, 20, 0.54, inColour("run", 4)) + `<path d="M108 10V60M108 10H92L96 17L92 24H108" fill="#f6c62f" stroke="#3a2f35" stroke-width="2.500"/>`, "#f0c9b5", "#d9a184"),
  seek: () => sheep(`<circle cx="24" cy="48" r="17" fill="#8ab57a" stroke="#3a2f35" stroke-width="2.500"/><circle cx="92" cy="46" r="19" fill="#8ab57a" stroke="#3a2f35" stroke-width="2.500"/>` + put(34, 20, 0.5, inColour("peek", 4)) + `<path d="M26 54H92V78H26Z" fill="#c98f5a" stroke="#3a2f35" stroke-width="2.500"/>`, "#cfe3ea", "#b6d3a1"),
  together: () => sheep(put(2, 28, 0.5, inColour("sit", 15)) + `<g transform="translate(118 28) scale(-.5 .5)">${inColour("sit", 8)}</g>` + put(44, 42, 0.32, inColour("front", 20)), "#dcd3ea", "#bfb0d6"),
};
