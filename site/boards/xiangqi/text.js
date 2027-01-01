// The wording of xiangqi, in English, Traditional Chinese and Japanese. The rest is in ../text.js and ../chess-text.js.
import { withCommon } from "../text.js";
import { CHESS } from "../chess-text.js";

const en = {
  ...CHESS.en, intro: "Chinese chess: trap the other general, across a river.", levels: "Red moves first. You take turns to be red.",
  side0: "Red", side1: "Black",
  name1: "General", name2: "Advisor", name3: "Elephant", name4: "Horse", name5: "Rook", name6: "Cannon", name7: "Soldier",
  how1: "one point straight, inside the palace.", how2: "one point diagonally, inside the palace.", how3: "two points diagonally, unless the way is blocked. It can't cross the river.",
  how4: "one point straight, then one diagonally outwards. A piece on that first point blocks it.", how5: "any distance in a straight line.", how6: "any distance in a straight line, but to capture it must jump over exactly one piece.", how7: "one point forward. After the river, also sideways.",
  end_quiet: "60 moves each with no capture.",
  how: ["Pieces stand where the lines cross. Tap one of yours, then tap a marked point. Capture by landing on the other player's piece.",
    "You win when the other player has no allowed move, in check or not. A move can't leave your own general in check.",
    "General (G): one point straight, and never outside the palace, the box with crossed lines. The two generals may not face each other along an open column.",
    "Advisor (A): one point diagonally, inside the palace. Elephant (E): exactly two points diagonally. It can't jump or cross the river.",
    "Horse (H): one point straight, then one diagonally outwards. A piece right next to it blocks it that way.",
    "Rook or chariot (R): any distance in a straight line. Cannon (C): the same, but to capture it must jump over exactly one piece of either colour.",
    "Soldier (S): one point forward. Once across the river it can also go sideways, but never back.",
    "The same position three times is a draw. But if one side gave check with every move in between, that side loses.",
    "60 moves each without a capture is also a draw. Tournaments also forbid chasing a piece for ever. Here that is a draw.",
    "The ABC button changes the pieces to letters, and 漢字 changes them back."],
};
const zh = {
  ...CHESS.zh, intro: "隔著楚河漢界對陣，將死對方的將帥就贏。", levels: "紅方先走，雙方每局輪流執紅。",
  side0: "紅方", side1: "黑方",
  name1: "將（帥）", name2: "士（仕）", name3: "象（相）", name4: "馬", name5: "車", name6: "炮", name7: "兵（卒）",
  how1: "在九宮內直走一步。", how2: "在九宮內斜走一步。", how3: "斜走兩格，不能過河，象眼被塞住就不能走。",
  how4: "先直走一步再斜走一步，馬腳被絆住就不能走。", how5: "直線走多遠都可以。", how6: "直線走多遠都可以，但吃子時必須剛好隔一個棋子。", how7: "向前走一步，過河後也可以橫走。",
  end_quiet: "雙方各走了 60 步都沒有吃子。",
  how: ["棋子放在線的交叉點上。先點自己的棋子，再點有標示的位置。走到對方棋子的位置就能吃掉它。",
    "對方無論有沒有被將軍，只要沒有合法的走法就輸了。走完後不能讓自己的將帥被將軍。",
    "將、帥：在九宮內直走一步。兩個將帥不能在同一直線上直接相對，中間一定要有棋子。",
    "士、仕：在九宮內斜走一步。象、相：斜走剛好兩格，不能過河，中間有棋子（塞象眼）就不能走。",
    "馬：先直走一步，再向外斜走一步。緊鄰的位置有棋子（絆馬腳）就不能往那個方向走。",
    "車：直線走多遠都可以。炮：走法和車一樣，但吃子時必須剛好隔一個棋子，哪一方的都可以。",
    "兵、卒：向前走一步，過河後也可以橫走，但不能後退。",
    "同樣的局面出現三次算和棋。但如果其中一方在這期間每一步都將軍（長將），那一方就輸了。",
    "雙方各走 60 步都沒有吃子也算和棋。正式比賽也禁止長捉，這裡則算和棋。",
    "按「ABC」可以把棋子改成字母，按「漢字」就會改回來。"],
};
const ja = {
  ...CHESS.ja, intro: "中国の将棋。川をはさんで、相手の将を詰ませます。", levels: "赤が先手です。ゲームごとに交代で赤を持ちます。",
  side0: "赤", side1: "黒",
  name1: "将（帥）", name2: "士（仕）", name3: "象（相）", name4: "馬", name5: "車", name6: "砲（炮）", name7: "卒（兵）",
  how1: "九宮の中で、縦か横に1つ。", how2: "九宮の中で、斜めに1つ。", how3: "斜めに2つ。途中に駒があると動けず、川も渡れません。",
  how4: "縦か横に1つ、続けて外側へ斜めに1つ。最初の1つに駒があると動けません。", how5: "縦と横に好きなだけ。", how6: "縦と横に好きなだけ。取るときは、ちょうど1つの駒を飛び越えます。", how7: "前に1つ。川を渡ると横にも動けます。",
  end_quiet: "お互いに60手、駒を取りませんでした。",
  how: ["駒は線の交わる点に置きます。自分の駒を選び、印のついた点を選んで動かします。相手の駒がある点に動くと、その駒を取れます。",
    "王手かどうかに関係なく、相手の動かせる手がなくなれば勝ちです。自分の将が取られる状態になる手は指せません。",
    "将・帥（G）：九宮（斜線のある四角）の中で、縦か横に1つ。両方の将が、間に駒がないまま同じ縦の列で向かい合ってはいけません。",
    "士・仕（A）：九宮の中で斜めに1つ。象・相（E）：斜めにちょうど2つ。駒を飛び越えたり川を渡ったりはできません。",
    "馬（H）：縦か横に1つ、続けて外側へ斜めに1つ。すぐ隣に駒があると、その方向へは動けません。",
    "車（R）：縦と横に好きなだけ。砲・炮（C）：動き方は車と同じですが、取るときは敵味方どちらかの駒をちょうど1つ飛び越えます。",
    "卒・兵（S）：前に1つ。川を渡ると横にも動けますが、後ろには下がれません。",
    "同じ局面が3回現れると引き分けです。ただし、その間ずっと王手を続けていた側は負けになります。",
    "お互いに60手ずつ駒を取らなかった場合も引き分けです。公式戦では駒を追い続けることも禁止ですが、ここでは引き分けになります。",
    "「ABC」を押すと駒がアルファベットに、「漢字」を押すと元に戻ります。"],
};
export const TEXT = withCommon("xiangqi", { en, zh, ja });
