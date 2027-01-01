// The wording of the daily puzzles, in English, Traditional Chinese and Japanese.
export const TEXT = {
  en: {
    title: "Daily puzzles", intro: "New checkmate puzzles every night, in chess, xiangqi and shogi. Find the moves that force checkmate.",
    day: "Day", mate: "Mate in {0}", mateBoth: "{0}-move mate", solved: "solved", days: "Days in a row: {0}", none: "There are no puzzles yet. New ones are made every night from 2 am US Central time.", offline: "The puzzles couldn't be loaded. Please try again later.",
    goal: "{0} to play. Force checkmate in {1}.", goalOne: "{0} to play. Give checkmate in one move.", goalShogi: "Force checkmate in {0} moves, counting both sides. Every move of yours must give check.", goalShogiOne: "Give checkmate in one move.",
    good: "Right! Keep going.", wrong: "That doesn't force checkmate in time. Try again.", wrongShogi: "That doesn't force checkmate in time. Remember that every move must give check.", done: "Checkmate! You solved it.", shown: "That is the solution.",
    hint: "Hint", solution: "Show solution", again: "Start again", next: "Next puzzle", hinted: "Move the marked piece.", hintedDrop: "Drop a {0}.",
    about: "The server makes these puzzles by playing against itself, then checks by trying everything that the checkmate can't be stopped and that only one first move works. Your solved puzzles are remembered on this device.",
  },
  zh: {
    title: "每日棋題", intro: "每晚更新西洋棋、象棋和日本將棋的殺棋題。找出能強制將死對方的走法。",
    day: "日期", mate: "{0} 步殺", mateBoth: "{0} 手詰", solved: "已解開", days: "連續天數：{0}", none: "目前還沒有題目。伺服器每晚從美國中部時間凌晨 2 點開始出新題。", offline: "無法載入題目，請稍後再試。",
    goal: "輪到{0}，在 {1} 步內強制將死對方。", goalOne: "輪到{0}，一步將死對方。", goalShogi: "在 {0} 手內詰住對方（雙方的步數都算）。你的每一步都必須是王手。", goalShogiOne: "一步詰住對方。",
    good: "正確！繼續。", wrong: "這樣無法及時將死對方，再試一次。", wrongShogi: "這樣無法及時詰住對方。記得每一步都必須是王手。", done: "將死！你解開了。", shown: "這就是解答。",
    hint: "提示", solution: "看解答", again: "重新開始", next: "下一題", hinted: "走有標示的棋子。", hintedDrop: "打入{0}。",
    about: "伺服器會自己和自己下棋來出題，再試遍所有走法，確認對方無法避免被將死，而且第一步只有一個正解。解開的題目會記在這台裝置上。",
  },
  ja: {
    title: "今日の詰め問題", intro: "チェス、シャンチー、将棋の詰め問題を毎晩出題します。必ず詰む手順を見つけてください。",
    day: "日付", mate: "{0}手メイト", mateBoth: "{0}手詰", solved: "正解済み", days: "連続日数：{0}", none: "まだ問題がありません。毎晩、米国中部時間の午前2時から新しい問題を作ります。", offline: "問題を読み込めませんでした。後でもう一度お試しください。",
    goal: "{0}の番です。自分の手で{1}手以内に必ず詰ませてください。", goalOne: "{0}の番です。1手で詰ませてください。", goalShogi: "{0}手で詰ませてください。自分の手は必ず王手にします。", goalShogiOne: "1手で詰ませてください。",
    good: "正解です！続けてください。", wrong: "その手では手数以内に詰みません。もう一度考えてみましょう。", wrongShogi: "その手では手数以内に詰みません。毎手、王手をかけてください。", done: "詰みです！正解しました。", shown: "これが正解の手順です。",
    hint: "ヒント", solution: "正解を見る", again: "最初から", next: "次の問題", hinted: "印のついた駒を動かします。", hintedDrop: "{0}を打ちます。",
    about: "サーバーが自分と対局して問題を作り、すべての手を調べて、必ず詰むことと、最初の正解が1つだけであることを確かめています。解いた問題はこの端末に記録されます。",
  },
};
