// The wording of banqi, in English, Traditional Chinese and Japanese. The rest is in ../text.js and ../chess-text.js.
import { withCommon } from "../text.js";
import { CHESS } from "../chess-text.js";

const en = {
  ...CHESS.en, howFlip: "turn it over to see whose it is. Nobody knows until then.", moveOne: "Every piece moves one square up, down, left or right. These pictures show what it takes.",
  clock: "30 seconds a move", intro: "Every piece starts face down. Flip, hunt and gamble.", levels: "The computer can't see the face-down pieces either.",
  side0: "Red", side1: "Black", name1: "General", name2: "Advisor", name3: "Elephant", name4: "Horse", name5: "Rook", name6: "Cannon", name7: "Soldier",
  how1: "takes anything except soldiers.", how2: "takes anything except the general.", how3: "takes elephants, rooks, horses, cannons and soldiers.", how4: "takes horses, cannons and soldiers.", how5: "takes rooks, horses, cannons and soldiers.", how6: "moves one square, and takes anything by jumping over exactly one piece.", how7: "takes soldiers and the general.",
  hidden: "face down", taken: "Taken", none: "none", firstFlip: "Turn over any piece. Its colour will be yours.", youRed: "You are red. Move a piece or turn one over.", youBlack: "You are black. Move a piece or turn one over.",
  choosePiece: "Tap one of your pieces, or a face-down one.", end_all: "Every piece of one side was taken.", end_quiet: "50 moves with nothing turned over or taken.",
  how: ["All 32 pieces are shuffled face down. On your turn, turn one over, or move one of your own face-up pieces one square up, down, left or right.",
    "The first piece turned over decides the colours: whoever turned it over gets that colour.",
    "A piece takes others of its own rank or lower by moving onto them. From the top: General (G), Advisor (A), Elephant (E), Rook or chariot (R), Horse (H), Cannon (C), Soldier (S).",
    "One exception: a soldier can take the general, and the general can't take soldiers.",
    "The cannon takes differently: it jumps along a straight line over exactly one piece, face up or down, and takes whatever it lands on, whatever the rank. It can't take the piece next to it.",
    "Face-down pieces can't be taken. You win by taking all 16 of the other side's pieces, or by leaving them no move.",
    "50 moves in a row with nothing turned over or taken is a draw, and so is the same position three times. House rules differ. These are common in Taiwan."],
};
const zh = {
  ...CHESS.zh, howFlip: "翻開才知道是誰的棋子。", moveOne: "每個棋子都往上下左右走一格。圖中是它能吃的棋子。",
  clock: "每步限時 30 秒", intro: "所有棋子蓋著開始，翻棋、追捕、賭運氣。", levels: "電腦也看不到蓋著的棋子。",
  side0: "紅方", side1: "黑方", name1: "將（帥）", name2: "士（仕）", name3: "象（相）", name4: "馬", name5: "車", name6: "包（炮）", name7: "卒（兵）",
  how1: "除了兵卒都能吃。", how2: "除了將帥都能吃。", how3: "能吃象、車、馬、包、卒。", how4: "能吃馬、包、卒。", how5: "能吃車、馬、包、卒。", how6: "走一格。剛好隔一個棋子時，什麼都能吃。", how7: "能吃兵卒和將帥。",
  hidden: "蓋著的棋子", taken: "被吃掉的棋子", none: "沒有", firstFlip: "翻開任何一個棋子，它的顏色就是你的顏色。", youRed: "你是紅方。走一步，或翻一個棋子。", youBlack: "你是黑方。走一步，或翻一個棋子。",
  choosePiece: "點選自己的棋子，或蓋著的棋子。", end_all: "其中一方的棋子全部被吃掉了。", end_quiet: "連續 50 步沒有翻棋也沒有吃子。",
  how: ["32 個棋子洗勻後全部蓋著。輪到你時，可以翻開一個棋子，或把自己已翻開的棋子往上下左右走一格。",
    "第一個翻開的棋子決定顏色，翻開的人就用那個顏色。",
    "棋子走到同級或較低級的對方棋子上就能吃掉它。由大到小是：將帥（G）、士仕（A）、象相（E）、車俥（R）、馬傌（H）、包炮（C）、卒兵（S）。",
    "唯一的例外：兵卒可以吃將帥，將帥不能吃兵卒。",
    "包、炮的吃法不同：沿直線剛好跳過一個棋子（翻開或蓋著都可以），不論大小都能吃掉落點的棋子，但不能吃緊鄰的棋子。",
    "蓋著的棋子不能吃。吃光對方 16 個棋子，或讓對方無棋可走，就贏了。",
    "連續 50 步沒有翻棋也沒有吃子算和棋，同樣的局面出現三次也算和棋。各地規則不同，這裡採用台灣常見的玩法。"],
};
const ja = {
  ...CHESS.ja, howFlip: "めくるまで、だれの駒かわかりません。", moveOne: "どの駒も上下左右に1マス動きます。絵は取れる駒です。",
  clock: "1手30秒", intro: "すべての駒を裏返して始める、運と読みの中国将棋です。", levels: "コンピューターにも、裏返しの駒は見えていません。",
  side0: "赤", side1: "黒", name1: "将（帥）", name2: "士（仕）", name3: "象（相）", name4: "馬", name5: "車", name6: "砲（炮）", name7: "卒（兵）",
  how1: "卒・兵以外のすべてを取れます。", how2: "将・帥以外のすべてを取れます。", how3: "象・車・馬・砲・卒を取れます。", how4: "馬・砲・卒を取れます。", how5: "車・馬・砲・卒を取れます。", how6: "1マス動きます。ちょうど1つの駒を飛び越えれば、何でも取れます。", how7: "卒・兵と将・帥を取れます。",
  hidden: "裏返しの駒", taken: "取られた駒", none: "なし", firstFlip: "好きな駒をめくってください。その色があなたの色になります。", youRed: "あなたは赤です。駒を動かすか、1つめくります。", youBlack: "あなたは黒です。駒を動かすか、1つめくります。",
  choosePiece: "自分の駒か、裏返しの駒を選んでください。", end_all: "一方の駒がすべて取られました。", end_quiet: "50手続けて、めくりも取りもありませんでした。",
  how: ["32個の駒を混ぜて、すべて裏返しに並べます。自分の番には、駒を1つめくるか、表になっている自分の駒を上下左右に1マス動かします。",
    "最初にめくった駒で色が決まります。めくった人がその色を使います。",
    "同じ位か下の位の相手の駒は、そこへ動いて取れます。強い順に、将・帥（G）、士・仕（A）、象・相（E）、車（R）、馬（H）、砲・炮（C）、卒・兵（S）です。",
    "例外が1つあります。卒・兵は将・帥を取れますが、将・帥は卒・兵を取れません。",
    "砲・炮の取り方は特別です。縦か横にちょうど1つの駒（表でも裏でも可）を飛び越えて、着いた所の駒を位に関係なく取ります。隣の駒は取れません。",
    "裏返しの駒は取れません。相手の16個の駒をすべて取るか、相手の動かせる手をなくせば勝ちです。",
    "50手続けてめくりも取りもない場合と、同じ局面が3回現れた場合は引き分けです。ルールは地域で異なります。ここでは台湾でよく使われるものを採用しています。"],
};
export const TEXT = withCommon("banqi", { en, zh, ja });
