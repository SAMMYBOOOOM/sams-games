// The wording of shogi, in English, Traditional Chinese and Japanese. The rest is in ../text.js and ../chess-text.js.
import { withCommon } from "../text.js";
import { CHESS } from "../chess-text.js";

const en = {
  ...CHESS.en, intro: "Japanese chess: pieces you capture join your side.", levels: "You take turns to move first.",
  side0: "First player", side1: "Second player", handBelow: "Pieces held by the player below", handAbove: "Pieces held by the player above",
  name1: "Pawn", name2: "Lance", name3: "Knight", name4: "Silver", name5: "Bishop", name6: "Rook", name7: "Gold", name8: "King", name9: "Promoted pawn", name10: "Promoted lance", name11: "Promoted knight", name12: "Promoted silver", name13: "Promoted bishop", name14: "Promoted rook",
  how1: "one square forward.", how2: "any distance forward.", how3: "jumps two forward and one to the side.", how4: "one square forward or diagonally.", how5: "any distance diagonally.", how6: "any distance in a straight line.", how7: "one square in any direction except diagonally back.", how8: "one square in any direction.",
  how9: "moves like a gold.", how10: "moves like a gold.", how11: "moves like a gold.", how12: "moves like a gold.", how13: "like a bishop, or one square straight.", how14: "like a rook, or one square diagonally.",
  promote: "Promote", keep: "Don't promote", promoteAsk: "Promote this piece?", declare: "Claim win",
  end_long: "500 moves were played.", end_declare: "Won on points with the king in the far rows.",
  how: ["Tap one of your pieces, then a marked square. Your pieces point away from you. You win by checkmate: the other king can't escape capture.",
    "A piece you capture is yours. Instead of moving, you can drop one on any empty square: tap it beside the board, then tap the square. It always comes back unpromoted.",
    "When a move starts or ends in the three rows furthest from you, the piece can promote. Pawns, lances, knights and silvers then move like a gold. A rook can also step diagonally, and a bishop straight. Kings and golds don't promote.",
    "You can't have two unpromoted pawns in one column, drop a pawn to give checkmate, or put a piece where it could never move again.",
    "The same position four times is a draw. But if one side gave check with every move in between, that side loses. 500 moves is also a draw.",
    "Claim win appears if your king reaches the three far rows, isn't in check, has ten other pieces of yours there, and you have enough points: 28 for the first player, 27 for the second. Rooks and bishops count 5 and the rest 1, both there and in hand.",
    "The 漢字 button shows the traditional characters, and ABC shows letters with marks for how each piece moves: a dot is one step, a bar is any distance."],
};
const zh = {
  ...CHESS.zh, intro: "日本將棋：吃掉的棋子會變成自己的。", levels: "雙方每局輪流先走。", inCheck: "王手！", stillCheck: "你正被王手，走這個棋子解不了。", end_chase: "一直重複王手的一方判負。",
  side0: "先手", side1: "後手", handBelow: "下方玩家的持駒", handAbove: "上方玩家的持駒",
  name1: "步兵", name2: "香車", name3: "桂馬", name4: "銀將", name5: "角行", name6: "飛車", name7: "金將", name8: "玉將", name9: "と金", name10: "成香", name11: "成桂", name12: "成銀", name13: "龍馬", name14: "龍王",
  how1: "向前走一格。", how2: "向前走多遠都可以。", how3: "跳到前方兩格、再往旁邊一格的位置。", how4: "向前或斜向走一格。", how5: "斜向走多遠都可以。", how6: "直線走多遠都可以。", how7: "走一格，斜後方除外。", how8: "往任何方向走一格。",
  how9: "走法和金將一樣。", how10: "走法和金將一樣。", how11: "走法和金將一樣。", how12: "走法和金將一樣。", how13: "和角行一樣，也可以直走一格。", how14: "和飛車一樣，也可以斜走一格。",
  promote: "升變", keep: "不升變", promoteAsk: "要升變嗎？", declare: "宣告勝利",
  end_long: "已經走了 500 步。", end_declare: "玉將進入敵陣，以點數獲勝。",
  how: ["先點自己的棋子，再點有標示的格子。自己的棋子尖端朝向對方。讓對方的玉將無路可逃（詰）就贏了。",
    "吃掉的棋子會變成自己的持駒。輪到你時，可以不走棋，改把持駒打入任何空格：先點棋盤旁的棋子，再點格子。打入時一定是未升變的狀態。",
    "棋子走進、走出敵陣（離自己最遠的三列）或在裡面移動時，可以升變。步、香、桂、銀升變後走法和金將一樣；飛車可以多斜走一格，角行可以多直走一格。玉將和金將不能升變。",
    "同一直行不能有自己的兩個未升變的步兵（二步），不能打步兵直接將死對方（打步詰），也不能把棋子放在再也動不了的位置。",
    "同樣的局面出現四次算和棋。但如果其中一方在這期間每一步都王手，那一方就輸了。走滿 500 步也算和棋。",
    "玉將進入敵陣、沒有被王手、敵陣內還有自己的十個其他棋子，而且點數足夠時（先手 28 點，後手 27 點），會出現「宣告勝利」。飛車和角行各 5 點，其他各 1 點，只算敵陣內的棋子和持駒。",
    "按「漢字」會顯示傳統的棋子，按「ABC」會顯示字母和走法標記：圓點是一格，長條是多遠都可以。"],
};
const ja = {
  ...CHESS.ja, intro: "取った駒を自分の駒として使える、日本の将棋です。", levels: "対局ごとに先手を交代します。",
  end_repeat: "千日手です。", end_chase: "連続王手の千日手は、王手をかけた側の負けです。",
  side0: "先手", side1: "後手", handBelow: "手前のプレイヤーの持ち駒", handAbove: "奥のプレイヤーの持ち駒",
  name1: "歩兵", name2: "香車", name3: "桂馬", name4: "銀将", name5: "角行", name6: "飛車", name7: "金将", name8: "玉将", name9: "と金", name10: "成香", name11: "成桂", name12: "成銀", name13: "竜馬", name14: "竜王",
  how1: "前に1マス。", how2: "前に好きなだけ。", how3: "前に2マス、横に1マスの所へ跳びます。", how4: "前か斜めに1マス。", how5: "斜めに好きなだけ。", how6: "縦と横に好きなだけ。", how7: "斜め後ろ以外に1マス。", how8: "どの方向にも1マス。",
  how9: "金将と同じ動きです。", how10: "金将と同じ動きです。", how11: "金将と同じ動きです。", how12: "金将と同じ動きです。", how13: "角行の動きに加えて、縦と横にも1マス。", how14: "飛車の動きに加えて、斜めにも1マス。",
  promote: "成る", keep: "成らない", promoteAsk: "成りますか？", declare: "入玉宣言",
  end_long: "500手に達しました。", end_declare: "入玉宣言による勝ちです。",
  how: ["自分の駒を選び、印のついたマスを選んで動かします。自分の駒は相手のほうを向いています。相手の玉を詰ませば勝ちです。",
    "取った駒は持ち駒になります。駒を動かす代わりに、盤の横の持ち駒を選んで空いたマスに打てます。打つときは必ず成っていない状態です。",
    "敵陣（奥の3段）に入るとき、出るとき、中で動くときに成れます。歩・香・桂・銀は金将と同じ動きになります。飛車は斜めに、角行は縦横にも1マス動けるようになります。玉将と金将は成れません。",
    "二歩、打ち歩詰め、行き所のない駒は禁じ手なので指せません。",
    "同じ局面が4回現れると千日手で引き分けです。ただし、その間ずっと王手を続けていた側は負けになります。500手に達した場合も引き分けです。",
    "玉が敵陣に入り、王手がかかっておらず、敵陣に玉以外の自分の駒が10枚以上あり、点数が足りていれば（先手28点、後手27点）「入玉宣言」が表示されます。飛車と角行は5点、ほかは1点で、敵陣の駒と持ち駒だけを数えます（27点法）。",
    "「漢字」を押すと普通の駒に、「ABC」を押すとアルファベットと動き方の印になります。点は1マス、棒は好きなだけ動けることを表します。"],
};
export const TEXT = withCommon("shogi", { en, zh, ja });
