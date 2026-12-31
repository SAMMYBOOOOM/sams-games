// The wording of Ultimate Tic-Tac-Toe, in English, Traditional Chinese and Japanese. The rest is in ../text.js.
import { withCommon } from "../text.js";

const en = {
  intro: "Nine small boards make one big one. Your square decides where the other player goes next.", levels: "Hard thinks for up to a second before each move.",
  x: "Cross", o: "Ring", smallBoard: "Small board {0}", there: "Play in the marked board.", anywhere: "Play in any open board.", notThere: "You can't play in that board now.",
  how: ["Win three small boards in a row, column or diagonal to win the round. Three marks in a row win a small board.",
    "The square you choose decides where the other player goes next. If you play in the top right square of a small board, they must play in the top right small board.",
    "If that board is already won or full, they can play in any open board. The boards that can be used are outlined.",
    "A small board that fills up with no winner counts for nobody.",
    "If no squares are left and nobody has three boards in a row, the round is a draw."],
};
const zh = {
  intro: "九個小棋盤組成一個大棋盤。你下的格子會決定對方接下來要下在哪裡。", levels: "「困難」每一步最多會想一秒鐘。",
  x: "叉", o: "圈", smallBoard: "第 {0} 個小棋盤", there: "請下在標示的小棋盤裡。", anywhere: "可以下在任何還沒結束的小棋盤。", notThere: "現在不能下在那個小棋盤。",
  how: ["贏得三個小棋盤，並連成橫線、直線或斜線，就贏得這一局。在小棋盤裡三子連成一線，就贏得那個小棋盤。",
    "你下的格子會決定對方的位置。例如你下在小棋盤的右上格，對方就必須下在右上角的小棋盤。",
    "如果那個小棋盤已經分出勝負或下滿了，對方可以下在任何還沒結束的小棋盤。可以下的小棋盤會有外框。",
    "小棋盤下滿仍沒有人贏，就不屬於任何一方。",
    "如果沒有格子可下，也沒有人連成三個小棋盤，這一局就算平手。"],
};
const ja = {
  intro: "9つの小さな盤で、1つの大きな盤になっています。あなたが選んだマスで、相手が次に打つ盤が決まります。", levels: "「難しい」は1手ごとに最長1秒ほど考えます。",
  x: "バツ", o: "マル", smallBoard: "小さな盤 {0}", there: "枠のついた盤に打ってください。", anywhere: "まだ終わっていない盤なら、どこにでも打てます。", notThere: "今はその盤には打てません。",
  how: ["小さな盤を縦・横・斜めのどれかに3つ並べて取れば、そのラウンドの勝ちです。小さな盤は、印を3つ並べると取れます。",
    "あなたが選んだマスで、相手が次に打つ盤が決まります。たとえば小さな盤の右上のマスに打つと、相手は右上の盤に打たなければなりません。",
    "その盤がすでに取られているか埋まっているときは、まだ終わっていない盤のどこにでも打てます。打てる盤には枠がつきます。",
    "勝者がいないまま埋まった小さな盤は、だれのものにもなりません。",
    "打てるマスがなくなり、だれも盤を3つ並べていなければ、そのラウンドは引き分けです。"],
};
export const TEXT = withCommon("ultimate", { en, zh, ja });
