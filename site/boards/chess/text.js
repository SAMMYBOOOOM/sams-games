// The wording of chess, in English, Traditional Chinese and Japanese. The rest is in ../text.js and ../chess-text.js.
import { withCommon } from "../text.js";
import { CHESS } from "../chess-text.js";

const en = {
  ...CHESS.en, intro: "International chess, with the full rules.", levels: "White moves first. You take turns to be white.",
  side0: "White", side1: "Black", name1: "Pawn", name2: "Knight", name3: "Bishop", name4: "Rook", name5: "Queen", name6: "King",
  how1: "one square forward, or two from its start. It captures diagonally.", how2: "two squares straight and one to the side, jumping over pieces.", how3: "any distance diagonally.", how4: "any distance in a straight line.", how5: "any distance in any direction.", how6: "one square in any direction. To castle, move it two squares towards a rook.",
  promoteAsk: "What should the pawn become?",
  end_stalemate: "Stalemate: no allowed move, but no check.", end_few: "Neither side has enough pieces left to win.", end_quiet: "50 moves each with no capture or pawn move.",
  how: ["Tap one of your pieces, then a marked square. Checkmate wins: the king is attacked and can't escape.",
    "King: one square any way. Queen: any distance any way. Rook: any distance straight. Bishop: any distance diagonally.",
    "Knight: two squares straight and one to the side. It is the only piece that jumps over others.",
    "Pawn: one square forward, or two from where it starts. It captures one square diagonally forward. On the last row it becomes a queen, rook, bishop or knight.",
    "Castling: if neither the king nor the rook has moved and nothing is between them, move the king two squares towards the rook, which jumps to its other side. The king can't be in check, or pass through or land on an attacked square.",
    "En passant: if a pawn goes two squares and lands beside yours, your pawn can take it as if it had gone only one. You must do it straight away.",
    "It is a draw if the player to move has no allowed move but isn't in check, if the same position comes up three times, after 50 moves each with no capture or pawn move, or when nobody has enough pieces to win."],
};
const zh = {
  ...CHESS.zh, intro: "西洋棋，採用完整規則。", levels: "白方先走，雙方每局輪流執白。", end_mate: "將死。", inCheck: "將軍！", stillCheck: "你正被將軍，走這個棋子解不了。", end_chase: "一直重複將軍的一方判負。",
  side0: "白方", side1: "黑方", name1: "兵", name2: "騎士", name3: "主教", name4: "城堡", name5: "皇后", name6: "國王",
  how1: "向前走一格，第一步可以走兩格，吃子時斜走。", how2: "直走兩格再橫走一格，可以越過其他棋子。", how3: "斜向走多遠都可以。", how4: "直線走多遠都可以。", how5: "往任何方向走多遠都可以。", how6: "往任何方向走一格。入堡時往城堡的方向走兩格。",
  promoteAsk: "兵要升變成什麼？",
  end_stalemate: "逼和：沒有合法的走法，但沒有被將軍。", end_few: "雙方剩下的棋子都不足以將死對方。", end_quiet: "雙方各走了 50 步，沒有吃子也沒有動兵。",
  how: ["先點自己的棋子，再點有標示的格子。國王被攻擊又無法逃脫就是將死，將死對方就贏了。",
    "國王：往任何方向走一格。皇后：往任何方向走多遠都可以。城堡：直線走多遠都可以。主教：斜向走多遠都可以。",
    "騎士：直走兩格再橫走一格，是唯一可以越過其他棋子的棋子。",
    "兵：向前走一格，從起始位置可以走兩格。吃子時向斜前方走一格。走到最後一列就升變成皇后、城堡、主教或騎士。",
    "入堡：國王和城堡都沒動過，中間也沒有棋子時，國王往城堡的方向走兩格，城堡則跳到國王的另一側。國王不能正被將軍，也不能經過或停在被攻擊的格子。",
    "吃過路兵：對方的兵一次走兩格，停在你的兵旁邊時，你的兵可以當它只走了一格，把它吃掉。必須在下一步馬上吃。",
    "輪到的一方沒有合法走法但沒有被將軍、同樣的局面出現三次、雙方各走 50 步沒有吃子也沒有動兵，或雙方的棋子都不足以將死對方時，都算和棋。"],
};
const ja = {
  ...CHESS.ja, intro: "国際ルールのチェスです。", levels: "白が先手です。ゲームごとに交代で白を持ちます。", inCheck: "チェック！", stillCheck: "チェックされています。その駒では防げません。", end_mate: "チェックメイトです。", end_chase: "チェックを繰り返した側の負けです。",
  side0: "白", side1: "黒", name1: "ポーン", name2: "ナイト", name3: "ビショップ", name4: "ルーク", name5: "クイーン", name6: "キング",
  how1: "前に1マス。最初の位置からは2マスも可。取るときは斜め前です。", how2: "縦か横に2マス、そこから横へ1マス。駒を飛び越えます。", how3: "斜めに好きなだけ。", how4: "縦と横に好きなだけ。", how5: "どの方向にも好きなだけ。", how6: "どの方向にも1マス。キャスリングはルークのほうへ2マス動かします。",
  promoteAsk: "ポーンを何に変えますか？",
  end_stalemate: "ステイルメイトです。チェックではありませんが、動かせる手がありません。", end_few: "どちらも、勝つための駒が足りません。", end_quiet: "お互いに50手、駒を取らずポーンも動きませんでした。",
  how: ["自分の駒を選び、印のついたマスを選んで動かします。キングが攻撃されて逃げられなくなるとチェックメイトで、かけた側の勝ちです。",
    "キング：どの方向にも1マス。クイーン：どの方向にも好きなだけ。ルーク：縦と横に好きなだけ。ビショップ：斜めに好きなだけ。",
    "ナイト：縦か横に2マス、そこから横へ1マス。ほかの駒を飛び越えられるのはナイトだけです。",
    "ポーン：前に1マス。最初の位置からは2マスも進めます。取るときは斜め前に1マスです。一番奥の段に着くと、クイーン、ルーク、ビショップ、ナイトのどれかに変わります。",
    "キャスリング：キングもルークも動いておらず、間に駒がなければ、キングをルークのほうへ2マス動かせます。ルークはキングの反対側に移ります。チェックされているときや、攻撃されているマスを通る、またはそこに止まる場合はできません。",
    "アンパッサン：相手のポーンが2マス進んで自分のポーンの隣に来たら、1マスだけ進んだものとして取れます。すぐ次の手でだけ可能です。",
    "チェックされていないのに動かせる手がない、同じ局面が3回現れる、お互いに50手ずつ駒を取らずポーンも動かさない、どちらも勝つための駒が足りない。このどれかになると引き分けです。"],
};
export const TEXT = withCommon("chess", { en, zh, ja });
