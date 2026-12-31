// The wording of Endless Tic-Tac-Toe, in English, Traditional Chinese and Japanese. The rest is in ../text.js.
import { withCommon } from "../text.js";

const en = {
  intro: "Three in a row wins, but you only keep three marks. Your fourth makes your oldest disappear.",
  perfect: "Perfect",
  levels: "Perfect never makes a mistake. It can only be beaten when you go first.",
  x: "Cross",
  o: "Ring",
  fades: "The fading mark goes when this move is made.",
  taken: "You can't use that square in this move.",
  how: ["Take turns placing a mark. Three of yours in a row, column or diagonal wins the round.",
    "You can have only three marks on the board. When you place a fourth, your oldest disappears.",
    "The mark that is about to go fades on your turn. You can't play on its square in that same move.",
    "Players take turns to go first, because the first player has an advantage."],
};
const zh = {
  intro: "三子連成一線就贏，但每人最多只能留三個棋子。放下第四個時，最舊的一個會消失。",
  perfect: "完美",
  levels: "「完美」從不失誤，只有你先手時才有機會贏。",
  x: "叉",
  o: "圈",
  fades: "下這一步時，變淡的棋子會消失。",
  taken: "這一步不能下在那一格。",
  how: ["雙方輪流下棋。自己的三個棋子連成橫線、直線或斜線，就贏得這一局。",
    "每人在棋盤上最多只能有三個棋子。放下第四個時，最舊的一個會消失。",
    "輪到你時，即將消失的棋子會變淡。那一步不能下在它所在的格子。",
    "先手比較有利，所以雙方每局輪流先下。"],
};
const ja = {
  intro: "3つ並べれば勝ち。ただし、盤に残せる印は3つまでです。4つ目を置くと、一番古い印が消えます。",
  perfect: "完璧",
  levels: "「完璧」は決してミスをしません。勝てる可能性があるのは、あなたが先手のときだけです。",
  x: "バツ",
  o: "マル",
  fades: "この手を打つと、薄くなっている印が消えます。",
  taken: "この手では、そのマスに置けません。",
  how: ["交互に印を置きます。自分の印が縦・横・斜めのどれかに3つ並べば、そのラウンドの勝ちです。",
    "盤に置ける自分の印は3つまでです。4つ目を置くと、一番古い印が消えます。",
    "自分の番になると、次に消える印が薄くなります。その手では、同じマスに置けません。",
    "先手が有利なので、ラウンドごとに先手を交代します。"],
};
export const TEXT = withCommon("endless", { en, zh, ja });
