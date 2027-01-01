// The page. Everything is in ../sea/page.js, shared with the other two games.
import { runSea } from "../sea/page.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

runSea("powers", rules, TEXT);
