// The wording of Sea Battle and its two variations, in English, Traditional Chinese and Japanese. The rest is in ../text.js.
import { withCommon } from "../text.js";

const SHARED = {
  en: {
    x: "Player 1", o: "Player 2", clock: "30 seconds a turn", clockAbout: "The clock starts after the first shot. Running out loses the round.", localAbout: "Pass the phone between turns. A cover hides each player's ships.",
    options: "Rules", silent: "Sunk in silence", silentAbout: "Nobody is told when a ship sinks.", hidden: "Only count the hits", hiddenAbout: "After a salvo you hear how many shots hit, but not which ones.",
    s0: "carrier", s1: "battleship", s2: "destroyer", s3: "submarine", s4: "patrol boat", comma: ", ",
    place: "Place your ships", placeHow: "Drag a ship to move it, or tap it to turn it.", shuffle: "Shuffle", done: "Ready", waitPlace: "Waiting for the other player's ships", shipAt: "{0}, row {1}, column {2}. Arrow keys move it, Enter turns it.",
    passTo: "Pass to {0}", passAbout: "{0}, press the button when only you can see the screen.", imReady: "I'm ready", hide: "Hide and pass", hideHow: "Look at the result, then hide the board and pass the phone.",
    enemy: "Their sea", own: "Your sea", fleet: "Their ships", unknown: "Not told", aim: "Choose a square.", aimMany: "Choose {0} squares.", fire: "Fire", fireCount: "Fire ({0} of {1})", use: "Use",
    hit: "Hit!", miss: "Miss.", blocked: "Blocked by a shield.", count: "{0} of {1} shots hit.", sank: "You sank the {0}!", theyHit: "They hit you.", theyMiss: "They missed.", theyCount: "{0} of their {1} shots hit you.", theyBlocked: "Your shield blocked them.", theySank: "They sank your {0}!",
    sonarIs: "Sonar: {0} ship squares in that area.", theySonar: "They used sonar on you.", shieldUp: "Shield up for their next turn. Now fire.", theyShield: "They have a shield up somewhere.", repaired: "Repaired. Now fire.", theyRepair: "They repaired a hit. You can fire there again.",
    allSunk: "The whole fleet is sunk.", salvoes: "Salvoes with doubt", salvoIs: "Salvo {0}: {1} of {2} hit", mHit: "hit", mMiss: "miss", mAim: "target", mUnsure: "salvo {0}", mShip: "ship", shieldTag: "Shield up",
    powers: "Ship powers", p_shield: "Shield", p_double: "Double", p_cross: "Cross", p_sonar: "Sonar", p_repair: "Repair", left: "{0} left",
    a_shield: "Choose the middle of a 3 by 3 area of your sea. Shots there are blocked for one turn.", a_double: "Choose 2 squares.", a_cross: "Choose the middle of a cross of 5 squares.", a_sonar: "Choose the middle of a 3 by 3 area, to count the ship squares in it.", a_repair: "Choose a hit on one of your ships to repair.",
  },
  zh: {
    x: "玩家 1", o: "玩家 2", clock: "每回合限時 30 秒", clockAbout: "第一次開火之後開始計時，超時就輸掉這一局。", localAbout: "每回合把手機傳給對方，遮蔽畫面會藏住各自的船。",
    options: "規則", silent: "靜默擊沉", silentAbout: "船被擊沉時不會通知任何人。", hidden: "只報命中數", hiddenAbout: "齊射之後只知道有幾發命中，不知道是哪幾發。",
    s0: "航空母艦", s1: "戰艦", s2: "驅逐艦", s3: "潛水艇", s4: "巡邏艇", comma: "、",
    place: "布置你的船", placeHow: "拖曳可以移動船，點一下可以轉向。", shuffle: "隨機排列", done: "準備好了", waitPlace: "正在等對方布置船隻", shipAt: "{0}，第 {1} 列第 {2} 行。用方向鍵移動，按 Enter 轉向。",
    passTo: "請傳給{0}", passAbout: "{0}，確定只有你看得到畫面後再按下按鈕。", imReady: "我準備好了", hide: "遮住並傳給對方", hideHow: "看完結果後，遮住棋盤並把手機傳給對方。",
    enemy: "對方海域", own: "你的海域", fleet: "對方的船", unknown: "不會通知", aim: "請選一格。", aimMany: "請選 {0} 格。", fire: "開火", fireCount: "開火（{0}／{1}）", use: "使用",
    hit: "命中！", miss: "沒打中。", blocked: "被護盾擋下了。", count: "{1} 發中有 {0} 發命中。", sank: "你擊沉了{0}！", theyHit: "你被打中了。", theyMiss: "對方沒打中。", theyCount: "對方 {1} 發中有 {0} 發命中。", theyBlocked: "你的護盾擋下了攻擊。", theySank: "對方擊沉了你的{0}！",
    sonarIs: "聲納：那個區域有 {0} 格是船。", theySonar: "對方對你使用了聲納。", shieldUp: "護盾已啟動，持續到對方下回合結束。現在請開火。", theyShield: "對方在某處啟動了護盾。", repaired: "修好了。現在請開火。", theyRepair: "對方修好了一處損傷，你可以再打那一格。",
    allSunk: "整支艦隊都沉了。", salvoes: "還不確定的齊射", salvoIs: "第 {0} 次齊射：{2} 發中 {1} 發", mHit: "命中", mMiss: "沒打中", mAim: "目標", mUnsure: "第 {0} 次齊射", mShip: "船", shieldTag: "護盾啟動中",
    powers: "艦艇技能", p_shield: "護盾", p_double: "雙發", p_cross: "十字", p_sonar: "聲納", p_repair: "維修", left: "剩 {0} 次",
    a_shield: "選擇你的海域中 3×3 區域的中心，那裡會擋下一回合的攻擊。", a_double: "請選 2 格。", a_cross: "選擇十字形 5 格的中心。", a_sonar: "選擇 3×3 區域的中心，得知裡面有幾格是船。", a_repair: "選擇你船上的一處損傷來修理。",
  },
  ja: {
    x: "プレイヤー1", o: "プレイヤー2", clock: "1ターン30秒", clockAbout: "最初の攻撃のあとから計ります。時間切れになると、そのラウンドは負けです。", localAbout: "ターンごとに端末を渡します。目隠し画面でお互いの船を隠します。",
    options: "ルール", silent: "静かな撃沈", silentAbout: "船が沈んでも知らされません。", hidden: "命中数だけ知らせる", hiddenAbout: "一斉射撃のあと、何発当たったかだけが分かり、どれが当たったかは分かりません。",
    s0: "空母", s1: "戦艦", s2: "駆逐艦", s3: "潜水艦", s4: "哨戒艇", comma: "、",
    place: "船を配置してください", placeHow: "ドラッグで移動、タップで向きを変えます。", shuffle: "シャッフル", done: "準備完了", waitPlace: "相手の配置を待っています", shipAt: "{0}、{1} 行 {2} 列。矢印キーで移動、Enterで向きを変えます。",
    passTo: "{0}に渡してください", passAbout: "{0}さん、ほかの人に画面が見えないことを確かめてからボタンを押してください。", imReady: "準備できました", hide: "隠して渡す", hideHow: "結果を見たら、盤を隠して相手に渡してください。",
    enemy: "相手の海", own: "自分の海", fleet: "相手の船", unknown: "知らされません", aim: "マスを1つ選んでください。", aimMany: "マスを{0}つ選んでください。", fire: "発射", fireCount: "発射（{0}/{1}）", use: "使う",
    hit: "命中！", miss: "はずれ。", blocked: "シールドに防がれました。", count: "{1}発中{0}発が命中。", sank: "{0}を沈めました！", theyHit: "命中されました。", theyMiss: "相手ははずしました。", theyCount: "相手の{1}発中{0}発が命中。", theyBlocked: "シールドが防ぎました。", theySank: "あなたの{0}が沈められました！",
    sonarIs: "ソナー：その範囲に船のマスが{0}つあります。", theySonar: "相手がソナーを使いました。", shieldUp: "相手の次のターンまでシールドが有効です。続けて攻撃してください。", theyShield: "相手がどこかにシールドを張りました。", repaired: "修理しました。続けて攻撃してください。", theyRepair: "相手が1か所修理しました。そこはもう一度攻撃できます。",
    allSunk: "艦隊がすべて沈みました。", salvoes: "まだ不明な一斉射撃", salvoIs: "{0}回目：{2}発中{1}発命中", mHit: "命中", mMiss: "はずれ", mAim: "目標", mUnsure: "{0}回目の射撃", mShip: "船", shieldTag: "シールド中",
    powers: "艦の特技", p_shield: "シールド", p_double: "2連射", p_cross: "十字", p_sonar: "ソナー", p_repair: "修理", left: "残り{0}回",
    a_shield: "自分の海で3×3の中心を選びます。そこへの攻撃を1ターン防ぎます。", a_double: "マスを2つ選んでください。", a_cross: "十字形5マスの中心を選んでください。", a_sonar: "3×3の中心を選ぶと、中にある船のマスの数が分かります。", a_repair: "自分の船の損傷を1つ選んで修理します。",
  },
};
const CREDIT = {
  en: "The game began as a pencil-and-paper game around the First World War. This is an unofficial fan version of Battleship, published by Hasbro. It isn't made or endorsed by them, and has its own name and pictures.",
  zh: "這個遊戲源自第一次世界大戰前後的紙筆遊戲。這是 Battleship（Hasbro 發行）的非官方同人版，並非由他們製作或認可，名稱和圖案都是我們自己的。",
  ja: "第一次世界大戦のころの紙とペンの遊びが始まりです。これはBattleship（Hasbro発売）の非公式ファン版で、同社が制作や公認をしたものではなく、名前と絵は独自のものです。",
};
const BASE = {
  en: ["Each player hides five ships on 10 by 10 squares: 5, 4, 3, 3 and 2 squares long. They can touch, but not overlap.", "Sink every ship of the other fleet to win the round. A ship sinks when all its squares are hit."],
  zh: ["雙方各在 10×10 的海域藏五艘船，長度是 5、4、3、3 和 2 格。船可以相鄰，但不能重疊。", "擊沉對方所有的船就贏得這一局。一艘船的每一格都被打中就會沉沒。"],
  ja: ["お互いに10×10のマスに5隻の船を隠します。長さは5、4、3、3、2マスです。隣り合ってもかまいませんが、重ねることはできません。", "相手の船をすべて沈めると、そのラウンドの勝ちです。船は全部のマスに命中すると沈みます。"],
};
const OWN = {
  sea: {
    en: { intro: "Find and sink the other fleet, one shot at a time.", levels: "Hard works out where your ships are most likely to be.", how: ["Take turns to fire one shot. You are told whether it hit, and when a ship sinks.", "With \"Sunk in silence\", sinking isn't announced, so keep track of the lengths yourself."] },
    zh: { intro: "一次一發，找出並擊沉對方的艦隊。", levels: "「困難」會推算你的船最可能在哪裡。", how: ["雙方輪流發射一發。你會知道有沒有命中，以及船何時沉沒。", "使用「靜默擊沉」時不會通知船沉了，要自己記住長度。"] },
    ja: { intro: "1発ずつ撃って、相手の艦隊を見つけて沈めます。", levels: "「難しい」は船のいそうな場所を計算します。", how: ["交互に1発ずつ撃ちます。命中したか、船が沈んだかが知らされます。", "「静かな撃沈」では沈んでも知らされないので、長さを自分で考えます。"] },
  },
  salvo: {
    en: { intro: "Fire one shot for every ship you still have, all at once.", levels: "Hard works out where your ships are most likely to be.", how: ["Choose a square for each of your ships still afloat, then fire them together. Losing ships means fewer shots.", "With \"Only count the hits\", squares in doubt show the number of their salvo, and a list under the sea shows how many of that salvo hit."] },
    zh: { intro: "你還有幾艘船，就能一次齊射幾發。", levels: "「困難」會推算你的船最可能在哪裡。", how: ["每艘還沒沉的船可以選一格，然後一起發射。船越少，能打的發數就越少。", "使用「只報命中數」時，不確定的格子會顯示是第幾次齊射，海域下方會列出那次命中幾發。"] },
    ja: { intro: "残っている船の数だけ、一度に撃てます。", levels: "「難しい」は船のいそうな場所を計算します。", how: ["浮いている船1隻につき1マスを選び、まとめて発射します。船が減ると撃てる数も減ります。", "「命中数だけ知らせる」では、不明なマスに何回目の射撃かが表示され、海の下の一覧で命中数が分かります。"] },
  },
  powers: {
    en: { intro: "Every ship has a power you can use while it is afloat.", levels: "Medium and hard use the powers well.", how: ["On your turn, fire one shot or use a power. A ship that sinks takes its power with it.", "Carrier, 2 uses: a shield blocks shots at a 3 by 3 area of your sea for one turn, and you still fire.", "Battleship, 2 uses: fire two shots.", "Destroyer, 1 use: fire at a cross of 5 squares.", "Submarine, 2 uses: sonar counts the ship squares in a 3 by 3 area, including ones already hit. It takes the place of your shot.", "Patrol boat, 1 use: repair one hit on a ship that hasn't sunk, and still fire. The other player sees which square."] },
    zh: { intro: "每艘船在沉沒前都有一種技能可用。", levels: "「中等」和「困難」會善用技能。", how: ["輪到你時，可以發射一發或使用技能。船沉了，技能也跟著消失。", "航空母艦，2 次：護盾擋下自己海域 3×3 區域一回合的攻擊，而且你還能開火。", "戰艦，2 次：連發兩發。", "驅逐艦，1 次：攻擊十字形的 5 格。", "潛水艇，2 次：聲納會說出 3×3 區域裡有幾格是船，已命中的也算。使用後這回合不能開火。", "巡邏艇，1 次：修好一艘未沉船隻的一處損傷，而且你還能開火。對方會看到是哪一格。"] },
    ja: { intro: "どの船にも、浮いている間だけ使える特技があります。", levels: "「ふつう」と「難しい」は特技を上手に使います。", how: ["自分の番には、1発撃つか特技を使います。船が沈むと、その特技は使えなくなります。", "空母（2回）：自分の海の3×3への攻撃を1ターン防ぎます。続けて攻撃もできます。", "戦艦（2回）：2発撃ちます。", "駆逐艦（1回）：十字形の5マスを攻撃します。", "潜水艦（2回）：ソナーで3×3の中にある船のマスの数が分かります。命中済みも数えます。その番は撃てません。", "哨戒艇（1回）：沈んでいない船の損傷を1つ直します。続けて攻撃もできます。相手にはどのマスか分かります。"] },
  },
};
export const textFor = (id) => withCommon(id, Object.fromEntries(["en", "zh", "ja"].map((l) => [l, { ...SHARED[l], ...OWN[id][l], how: [...BASE[l], ...OWN[id][l].how, CREDIT[l]] }])));
export const TEXT = textFor("sea");
