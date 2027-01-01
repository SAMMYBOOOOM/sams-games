// The wording xiangqi and shogi share. It goes over the wording in text.js, which speaks of rounds.
export const CHESS = {
  en: {
    clock: "60 seconds a move", clockAbout: "The clock starts after the first move. Running out loses the game.",
    round: "Game {0}", next: "Next game", youWin: "You win!", youLose: "You lost.", wins: "{0} wins!", draw: "A draw.",
    x: "Player 1", o: "Player 2", resign: "Resign", resignSure: "Resign this game?", useLetters: "Show letters on the pieces", useCharacters: "Show Chinese characters on the pieces",
    choosePiece: "Tap one of your pieces.", notThere: "That piece can't go there.", noMoves: "That piece can't move now.", stillCheck: "You are in check, and that piece can't help.", inCheck: "Check!",
    end_mate: "Checkmate.", end_stuck: "There was no allowed move left.", end_resign: "The game ended by resignation.", end_repeat: "The same position kept coming back.", end_chase: "Giving check again and again loses.",
  },
  zh: {
    clock: "每步限時 60 秒", clockAbout: "第一步之後開始計時，超時就輸掉這一局。",
    round: "第 {0} 局", next: "下一局", youWin: "你贏了！", youLose: "你輸了。", wins: "{0}贏了！", draw: "和棋。",
    x: "玩家一", o: "玩家二", resign: "認輸", resignSure: "這一局要認輸嗎？", useLetters: "棋子顯示字母", useCharacters: "棋子顯示漢字",
    choosePiece: "點選自己的一個棋子。", notThere: "這個棋子不能走到那裡。", noMoves: "這個棋子現在不能走。", stillCheck: "你正被將軍，走這個棋子解不了。", inCheck: "將軍！",
    end_mate: "將死。", end_stuck: "已經沒有合法的走法。", end_resign: "其中一方認輸。", end_repeat: "同樣的局面一再出現。", end_chase: "一直重複將軍的一方判負。",
  },
  ja: {
    clock: "1手60秒", clockAbout: "最初の1手のあとから計ります。時間切れになると、そのゲームは負けです。",
    round: "第 {0} 局", next: "次の対局へ", youWin: "あなたの勝ちです！", youLose: "あなたの負けです。", wins: "{0}の勝ちです！", draw: "引き分けです。",
    x: "プレイヤー1", o: "プレイヤー2", resign: "投了", resignSure: "この対局を投了しますか？", useLetters: "駒をアルファベットで表示", useCharacters: "駒を漢字で表示",
    choosePiece: "自分の駒を選んでください。", notThere: "その駒はそこには動けません。", noMoves: "その駒は今は動けません。", stillCheck: "王手がかかっています。その駒では防げません。", inCheck: "王手！",
    end_mate: "詰みです。", end_stuck: "指せる手がなくなりました。", end_resign: "投了により終局です。", end_repeat: "同じ局面が繰り返されました。", end_chase: "王手を繰り返した側の負けです。",
  },
};
