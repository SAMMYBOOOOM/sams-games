// A variation of Sea Battle. All the rules are in ../sea/rules.js.
import { make } from "../sea/rules.js";
export { actor, canAct, moveTime, untimed, view } from "../sea/rules.js";
export const { newRound, play, clean } = make("powers");
