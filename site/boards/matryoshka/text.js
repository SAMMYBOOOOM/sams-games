// The wording of Matryoshka, in English, Traditional Chinese and Japanese. The rest is in ../text.js.
import { withCommon } from "../text.js";

const en = {
  intro: "Three in a row wins, and big dolls cover small ones.", levels: "Whoever goes first has a big advantage, so you take turns to start.",
  x: "Orange", o: "Blue", size0: "small", size1: "medium", size2: "large", trayX: "Orange's dolls", trayO: "Blue's dolls",
  chooseDoll: "Tap one of your dolls, in your tray or on the board.", choosePlace: "Tap where it should go.", tooSmall: "That doll is too small to go there.", repeated: "The same position came up three times.",
  how: ["Each player has six dolls: two small, two medium and two large. Three of yours in a row, column or diagonal wins the round.",
    "On your turn, put a new doll on the board, or move one of your dolls that is already there to any other square.",
    "A doll can go on an empty square, or cover any smaller doll, yours or the other player's. A covered doll can't move and doesn't count.",
    "Remember what is underneath. If moving a doll uncovers the other player's line, they win, unless the doll lands on that line and covers it again.",
    "If the same position comes up three times, the round is a draw.",
    "Based on Gobblet Gobblers, designed by Thierry Denoual and published by Blue Orange Games. This is an unofficial fan version, not made or endorsed by them. The pictures and wording here are our own."],
};
const zh = {
  intro: "三個連成一線就贏，而且大娃娃可以蓋住小娃娃。", levels: "先手非常有利，所以雙方每局輪流先下。",
  x: "橘色", o: "藍色", size0: "小", size1: "中", size2: "大", trayX: "橘色的娃娃", trayO: "藍色的娃娃",
  chooseDoll: "點選自己的一個娃娃，可以選還沒上場的，也可以選棋盤上的。", choosePlace: "點選要放的格子。", tooSmall: "這個娃娃太小，不能放在那裡。", repeated: "同樣的局面出現了三次。",
  how: ["每人有六個娃娃：小、中、大各兩個。自己的三個娃娃連成橫線、直線或斜線，就贏得這一局。",
    "輪到你時，可以把一個新的娃娃放上棋盤，或把棋盤上自己的一個娃娃移到任何其他格子。",
    "娃娃可以放在空格，也可以蓋住任何比它小的娃娃，不論是自己的還是對方的。被蓋住的娃娃不能移動，也不算數。",
    "要記住底下有什麼。如果移開娃娃後露出對方的連線，對方就贏了，除非這個娃娃又落在那條線上，把它蓋住。",
    "同樣的局面出現三次，這一局就算平手。",
    "改編自 Gobblet Gobblers，由 Thierry Denoual 設計，Blue Orange Games 發行。這是非官方的同好版本，並非由他們製作或認可。這裡的圖片和文字都是我們自己的。"],
};
const ja = {
  intro: "3つ並べれば勝ち。大きい人形は小さい人形にかぶせられます。", levels: "先手がとても有利なので、ラウンドごとに先手を交代します。",
  x: "オレンジ", o: "青", size0: "小", size1: "中", size2: "大", trayX: "オレンジの人形", trayO: "青の人形",
  chooseDoll: "自分の人形を選んでください。手元の人形でも、盤の上の人形でもかまいません。", choosePlace: "置く場所を選んでください。", tooSmall: "その人形は小さいので、そこには置けません。", repeated: "同じ局面が3回現れました。",
  how: ["人形は1人6個で、小・中・大が2個ずつあります。自分の人形が縦・横・斜めのどれかに3つ並べば、そのラウンドの勝ちです。",
    "自分の番には、新しい人形を盤に置くか、盤にある自分の人形を別の好きなマスに動かします。",
    "人形は空いたマスに置くか、自分のでも相手のでも、より小さい人形にかぶせられます。かぶせられた人形は動かせず、数にも入りません。",
    "下に何があるか覚えておきましょう。人形を動かして相手の列が現れると、相手の勝ちです。ただし、その人形を同じ列に置いて隠し直せば続けられます。",
    "同じ局面が3回現れると、そのラウンドは引き分けです。",
    "Gobblet Gobblers（デザイン：Thierry Denoual、発行：Blue Orange Games）をもとにしています。これは非公式のファン版で、制作者や発行元が作ったり認めたりしたものではありません。絵と文章は独自のものです。"],
};
export const TEXT = withCommon("matryoshka", { en, zh, ja });
