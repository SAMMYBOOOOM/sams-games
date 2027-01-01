// The wording of the game reviews, in English, Traditional Chinese and Japanese.
export const TEXT = {
  en: {
    title: "Game review", intro: "Every night the server looks through the chess, xiangqi and shogi games played online here, and finds each player's biggest mistakes.",
    code: "Game code", open: "Open", yours: "Your games on this device", noGames: "Online games you play on this device will be listed here.", versus: "{0} against {1}",
    missing: "There is no saved game with that code. Games are kept for 30 days, and only if they had at least 10 moves.", offline: "The game couldn't be loaded. Please try again later.",
    waiting: "This game hasn't been reviewed yet. The server starts at 2 am US Central time. You can step through the moves already.", failed: "This game couldn't be reviewed, but you can step through its moves.",
    mistakes: "Biggest mistakes", clean: "No big mistakes were found. Well played!", mistake: "Move {0}, {1}", cost: "Chance of winning: down about {0} points", position: "After move {0} of {1}", start: "The start", chances: "Chance of winning, as the computer sees it: {0} {1}%, {2} {3}%",
    played: "Red: the move played. Green: a better one.", dropPlayed: "Played: drop a {0}.", dropBetter: "Better: drop a {0}.", promoteBetter: "Better: promote.",
    first: "To the start", back: "Back", forward: "Forward", last: "To the end", won: "{0} won.", draw: "It was a draw.", unfinished: "The game wasn't finished.",
    about: "The computer plays well but not perfectly, so treat its opinion as a hint. Anyone who has a game's code can see the game and the names in it.",
  },
  zh: {
    title: "對局檢討", intro: "伺服器每晚會分析在這裡線上對戰的西洋棋、象棋和日本將棋，找出雙方最大的失誤。",
    code: "對局代碼", open: "開啟", yours: "這台裝置上的對局", noGames: "在這台裝置上進行的線上對局會列在這裡。", versus: "{0} 對 {1}",
    missing: "找不到這個代碼的對局。對局會保留 30 天，而且至少要走 10 步才會保存。", offline: "無法載入對局，請稍後再試。",
    waiting: "這一局還沒分析。伺服器從美國中部時間凌晨 2 點開始分析，現在可以先逐步回顧。", failed: "這一局無法分析，但可以逐步回顧。",
    mistakes: "最大的失誤", clean: "沒有發現重大失誤，下得很好！", mistake: "第 {0} 步，{1}", cost: "勝率大約下降 {0} 個百分點", position: "第 {0} 步之後，共 {1} 步", start: "開局", chances: "電腦估計的勝率：{0} {1}%，{2} {3}%",
    played: "紅色是實際的走法，綠色是更好的走法。", dropPlayed: "實際走法：打入{0}。", dropBetter: "更好的走法：打入{0}。", promoteBetter: "更好的走法：升變。",
    first: "回到開頭", back: "上一步", forward: "下一步", last: "跳到最後", won: "{0}獲勝。", draw: "和棋。", unfinished: "這一局沒有下完。",
    about: "電腦下得不錯，但並不完美，它的意見僅供參考。任何有代碼的人都能看到對局內容和雙方的名字。",
  },
  ja: {
    title: "対局の振り返り", intro: "ここでオンライン対戦したチェス、シャンチー、将棋をサーバーが毎晩分析し、それぞれの大きなミスを見つけます。",
    code: "対局コード", open: "開く", yours: "この端末での対局", noGames: "この端末でオンライン対戦した対局がここに並びます。", versus: "{0} 対 {1}",
    missing: "そのコードの対局はありません。対局は10手以上のものだけを30日間保存します。", offline: "対局を読み込めませんでした。後でもう一度お試しください。",
    waiting: "この対局はまだ分析されていません。サーバーは米国中部時間の午前2時に分析を始めます。手順は今でも見られます。", failed: "この対局は分析できませんでしたが、手順は見られます。",
    mistakes: "大きなミス", clean: "大きなミスは見つかりませんでした。お見事です！", mistake: "{0}手目、{1}", cost: "勝つ見込みが約{0}ポイント下がりました", position: "{0}手目のあと（全{1}手）", start: "開始局面", chances: "コンピューターの見た勝つ見込み：{0} {1}%、{2} {3}%",
    played: "赤は実際の手、緑はより良い手です。", dropPlayed: "実際の手：{0}を打つ。", dropBetter: "より良い手：{0}を打つ。", promoteBetter: "より良い手：成る。",
    first: "最初へ", back: "戻る", forward: "進む", last: "最後へ", won: "{0}の勝ちです。", draw: "引き分けです。", unfinished: "最後まで指されませんでした。",
    about: "コンピューターは強いですが完璧ではないので、参考としてご覧ください。コードを知っている人は誰でも、対局の内容と名前を見られます。",
  },
};
