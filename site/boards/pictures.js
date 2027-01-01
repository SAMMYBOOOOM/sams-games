// A small picture of each board game, for the menus.
import { banqiPicture } from "./banqi/art.js";
import { chessPicture } from "./chess/art.js";
import { smallBoard } from "./endless/art.js";
import { MENU_PICTURE, smallDolls } from "./matryoshka/art.js";
import { shogiPicture } from "./shogi/art.js";
import { ultimatePicture } from "./ultimate/art.js";
import { xiangqiPicture } from "./xiangqi/art.js";

export const PICTURES = { chess: chessPicture, xiangqi: xiangqiPicture, banqi: banqiPicture, shogi: shogiPicture, endless: () => smallBoard("X-oox-O-x"), ultimate: ultimatePicture, matryoshka: () => smallDolls(MENU_PICTURE) };
