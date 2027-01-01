// The wording shared by all the board games. Each game's own text.js adds its title, rules and so on.
const COMMON = {
  en: {
    computer: "Against the computer", easy: "Easy", medium: "Medium", hard: "Hard",
    local: "Two players, one device", localAbout: "Take turns on the same screen.", playLocal: "Play together",
    online: "Online with a friend", yourName: "Your name", create: "Create a room", code: "Room code", join: "Join", clock: "15 seconds a move", clockAbout: "The clock starts after the first move. Running out loses the round.",
    back: "Return to room {0}", share: "Copy invite link", copied: "Link copied", waiting: "Waiting for a friend. Send them this code or the invite link.",
    menu: "Menu", leave: "Leave", leaveSure: "Leave this room? The score will be lost.", next: "Next round", round: "Round {0}",
    you: "You", robot: "Computer", offline: "offline",
    yourTurn: "Your turn", turn: "{0} to play", thinking: "The computer is thinking",
    youWin: "You win the round!", youLose: "You lost the round.", wins: "{0} wins the round!", draw: "This round is a draw.", late: "Time ran out.",
    reconnecting: "Connection lost. Reconnecting…", elsewhere: "This seat is open in another tab or device.", useHere: "Use it here",
    square: "Row {0}, column {1}", empty: "empty", board: "Board", rules: "How to play",
    gameCode: "Game code:", reviewLater: "The review is ready after the server's next nightly check, at 2 am US Central time.",
    errors: { bad_name: "Please enter a name of up to 16 characters.", no_room: "That room doesn't exist. Check the code.", room_full: "That room is full.", name_taken: "Someone there already has that name.",
      no_seat: "Your seat in that room is no longer there.", server_full: "All rooms are in use. Please try again later.", slow_down: "Too many tries. Wait a minute and try again.", other: "That didn't work. Please try again." },
  },
  zh: {
    computer: "和電腦對戰", easy: "簡單", medium: "中等", hard: "困難",
    local: "同一台裝置雙人對戰", localAbout: "兩人輪流在同一個畫面上下棋。", playLocal: "開始對戰",
    online: "和朋友線上對戰", yourName: "你的名字", create: "建立房間", code: "房間代碼", join: "加入", clock: "每步限時 15 秒", clockAbout: "第一步之後開始計時，超時就輸掉這一局。",
    back: "回到房間 {0}", share: "複製邀請連結", copied: "已複製連結", waiting: "正在等朋友加入。把這個代碼或邀請連結傳給對方吧。",
    menu: "選單", leave: "離開", leaveSure: "要離開房間嗎？比分不會保留。", next: "下一局", round: "第 {0} 局",
    you: "你", robot: "電腦", offline: "離線",
    yourTurn: "輪到你了", turn: "輪到{0}", thinking: "電腦正在思考",
    youWin: "你贏了這一局！", youLose: "你輸了這一局。", wins: "{0}贏了這一局！", draw: "這一局平手。", late: "時間到。",
    reconnecting: "連線中斷，正在重新連線…", elsewhere: "這個座位已在其他分頁或裝置開啟。", useHere: "改在這裡使用",
    square: "第 {0} 列第 {1} 行", empty: "空格", board: "棋盤", rules: "遊戲規則",
    gameCode: "對局代碼：", reviewLater: "伺服器會在美國中部時間凌晨 2 點開始分析，完成後就能查看檢討。",
    errors: { bad_name: "請輸入 16 個字以內的名字。", no_room: "找不到這個房間，請檢查代碼。", room_full: "這個房間已經滿了。", name_taken: "房間裡已經有人用這個名字。",
      no_seat: "你在那個房間的座位已經不在了。", server_full: "目前房間已滿，請稍後再試。", slow_down: "嘗試太多次，請等一分鐘再試。", other: "操作沒有成功，請再試一次。" },
  },
  ja: {
    computer: "コンピューターと対戦", easy: "やさしい", medium: "ふつう", hard: "難しい",
    local: "1台で2人対戦", localAbout: "同じ画面で交互に打ちます。", playLocal: "2人で遊ぶ",
    online: "友だちとオンライン対戦", yourName: "あなたの名前", create: "ルームを作る", code: "ルームコード", join: "入る", clock: "1手15秒", clockAbout: "最初の1手のあとから計ります。時間切れになると、そのラウンドは負けです。",
    back: "ルーム {0} に戻る", share: "招待リンクをコピー", copied: "コピーしました", waiting: "友だちを待っています。このコードか招待リンクを送ってください。",
    menu: "メニュー", leave: "退出", leaveSure: "ルームを退出しますか？スコアは残りません。", next: "次のラウンドへ", round: "第 {0} ラウンド",
    you: "あなた", robot: "CPU", offline: "オフライン",
    yourTurn: "あなたの番です", turn: "{0}の番です", thinking: "コンピューターが考えています",
    youWin: "このラウンドはあなたの勝ちです！", youLose: "このラウンドはあなたの負けです。", wins: "{0}がこのラウンドに勝ちました！", draw: "このラウンドは引き分けです。", late: "時間切れです。",
    reconnecting: "接続が切れました。再接続しています…", elsewhere: "この席は別のタブまたは端末で開かれています。", useHere: "ここで使う",
    square: "{0} 行 {1} 列", empty: "空き", board: "盤", rules: "遊び方",
    gameCode: "対局コード：", reviewLater: "サーバーが米国中部時間の午前2時から分析します。終わると振り返りを見られます。",
    errors: { bad_name: "名前を16文字以内で入力してください。", no_room: "そのルームはありません。コードを確認してください。", room_full: "このルームは満員です。", name_taken: "同じ名前の人がすでにいます。",
      no_seat: "そのルームにあなたの席はもうありません。", server_full: "ルームがすべて使用中です。後でもう一度お試しください。", slow_down: "回数が多すぎます。1分待ってからもう一度お試しください。", other: "うまくいきませんでした。もう一度お試しください。" },
  },
};
export const TITLES = {
  endless: { en: "Endless Tic-Tac-Toe", zh: "無限井字棋", ja: "無限三目並べ" },
  matryoshka: { en: "Matryoshka", zh: "俄羅斯娃娃棋", ja: "マトリョーシカ" },
  chess: { en: "Chess", zh: "西洋棋", ja: "チェス" },
  banqi: { en: "Banqi (Dark Chess)", zh: "暗棋", ja: "バンチー（暗棋）" },
  xiangqi: { en: "Xiangqi (Chinese Chess)", zh: "象棋", ja: "シャンチー（中国象棋）" },
  shogi: { en: "Shogi (Japanese Chess)", zh: "日本將棋", ja: "将棋" },
  ultimate: { en: "Ultimate Tic-Tac-Toe", zh: "終極井字棋", ja: "アルティメット三目並べ" },
  sea: { en: "Sea Battle", zh: "海戰棋", ja: "海戦ゲーム" },
  salvo: { en: "Sea Battle: Salvo", zh: "海戰棋：齊射", ja: "海戦ゲーム：一斉射撃" },
  powers: { en: "Sea Battle: Ship Powers", zh: "海戰棋：艦艇技能", ja: "海戦ゲーム：艦の特技" },
};
// For the cards that lead from one game to another in the same family
export const SHORT = {
  xiangqi: { en: "Xiangqi", zh: "象棋", ja: "シャンチー" }, banqi: { en: "Banqi", zh: "暗棋", ja: "バンチー" },
  endless: { en: "Endless", zh: "無限井字棋", ja: "無限" }, ultimate: { en: "Ultimate", zh: "終極井字棋", ja: "アルティメット" }, matryoshka: { en: "Matryoshka", zh: "俄羅斯娃娃棋", ja: "マトリョーシカ" },
  sea: { en: "Classic", zh: "經典", ja: "基本" }, salvo: { en: "Salvo", zh: "齊射", ja: "一斉射撃" }, powers: { en: "Ship Powers", zh: "艦艇技能", ja: "艦の特技" },
};
export const ABOUT = {
  sea: { en: "One shot each, until a fleet is gone", zh: "輪流一發，直到一方全沉", ja: "1発ずつ、艦隊が沈むまで" },
  salvo: { en: "One shot for every ship you have left", zh: "剩幾艘船就能打幾發", ja: "残った船の数だけ一度に撃つ" },
  powers: { en: "Shields, sonar, double shots and repairs", zh: "護盾、聲納、雙發和維修", ja: "シールド、ソナー、2連射、修理" },
  xiangqi: { en: "The full game: trap the other general", zh: "完整規則：將死對方的將帥", ja: "本格ルール：相手の将を詰ませる" },
  banqi: { en: "Dark chess: flip pieces over and hunt", zh: "翻開蓋著的棋子，互相追捕", ja: "裏返しの駒をめくって追いかける" },
  endless: { en: "Your fourth mark removes your oldest", zh: "放第四個，最舊的就消失", ja: "4つ目で一番古い印が消える" },
  ultimate: { en: "Nine boards inside one big one", zh: "大棋盤裡有九個小棋盤", ja: "9つの盤で1つの大きな盤" },
  matryoshka: { en: "Big dolls cover small ones", zh: "大娃娃蓋住小娃娃", ja: "大きい人形を小さい人形にかぶせる" },
};
// Games that share one place in the list. Each one's menu leads to the others.
export const FAMILIES = [["xiangqi", "banqi"], ["endless", "ultimate", "matryoshka"], ["sea", "salvo", "powers"]];
export const withCommon = (id, own) => Object.fromEntries(Object.keys(COMMON).map((l) => [l, { title: TITLES[id][l], ...COMMON[l], ...own[l] }]));
