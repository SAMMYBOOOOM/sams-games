// The Dou Dizhu page. The rules are in rules.js, and the table in ../table.js.
import { runPoker } from "../table.js";
import * as brain from "./computer.js";
import * as rules from "./rules.js";

runPoker("doudizhu", rules, brain);
