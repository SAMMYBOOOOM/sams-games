// The page. Everything is in page.js, shared with the other two games.
import { runSea } from "./page.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

runSea("sea", rules, TEXT);
