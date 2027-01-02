// Names made of an adjective and a noun, for the dice beside the name box (names.js) and for computer players.
// The server uses this too, so there is no page code in it. Every pair fits the 16 characters a name may have.
export const NAMES = {
  en: {
    first: "Sleepy Brave Fuzzy Sneaky Jolly Wobbly Mighty Dizzy Fancy Grumpy Lucky Cosmic Salty Crispy Zippy Gentle Hungry Bouncy Cheeky Velvet Golden Silent Turbo Sunny Frosty Spicy Clumsy Royal Swift Mellow Nimble Quirky Peppy Breezy Minty Rusty Snazzy Cozy Witty Lunar".split(" "),
    second: "Otter Noodle Panda Waffle Badger Pickle Wizard Muffin Falcon Turnip Penguin Biscuit Gecko Dumpling Raccoon Teapot Walrus Pancake Ferret Comet Hamster Mango Pirate Cactus Koala Pretzel Lobster Robot Beagle Avocado Yeti Toucan Donut Moose Ninja Radish Llama Kettle Puffin Cookie".split(" "),
    join: " ",
  },
  zh: {
    first: "愛睏的 勇敢的 毛茸茸的 鬼祟的 快樂的 搖晃的 強大的 頭暈的 華麗的 暴躁的 幸運的 宇宙級 鹹鹹的 酥脆的 飛快的 溫柔的 肚子餓的 彈跳的 調皮的 絲絨 金色的 安靜的 渦輪 陽光的 冰涼的 麻辣 笨手笨腳的 皇家 敏捷的 悠哉的 古怪的 元氣 薄荷 時髦的 機智的 月光 迷路的 閃亮的 圓滾滾的 神秘的".split(" "),
    second: "水獺 麵條 熊貓 鬆餅 刺蝟 酸黃瓜 巫師 瑪芬 老鷹 蘿蔔 企鵝 餅乾 壁虎 水餃 浣熊 茶壺 海象 煎餅 雪貂 彗星 倉鼠 芒果 海盜 仙人掌 無尾熊 珍珠奶茶 龍蝦 機器人 米格魯 酪梨 雪怪 大嘴鳥 甜甜圈 麋鹿 忍者 小籠包 羊駝 水壺 貓頭鷹 湯圓".split(" "),
    join: "",
  },
  ja: {
    first: "ねむい ゆうかんな ふわふわの こっそり ごきげんな ゆらゆら つよい くるくる おしゃれな ぷんぷん ラッキー うちゅうの しょっぱい サクサク すばやい やさしい はらぺこ ぴょんぴょん いたずら もちもち きんいろ しずかな ターボ ぽかぽか ひんやり ピリから うっかり ロイヤル のんびり ふしぎな げんきな ミントの かしこい つきよの まいごの きらきら まんまる ひみつの あまい てれやの".split(" "),
    second: "カワウソ うどん パンダ ワッフル ハリネズミ ピクルス まほうつかい マフィン タカ ダイコン ペンギン ビスケット ヤモリ ギョーザ アライグマ きゅうす セイウチ ホットケーキ フェレット すいせい ハムスター マンゴー かいぞく サボテン コアラ だんご ロブスター ロボット ビーグル アボカド イエティ オオハシ ドーナツ ヘラジカ にんじゃ おにぎり アルパカ やかん フクロウ たいやき".split(" "),
    join: "",
  },
};
const any = (list) => list[Math.floor(Math.random() * list.length)];
export function randomName(lang, not = "") {
  const { first, second, join } = NAMES[lang] ?? NAMES.en;
  for (;;) { const name = any(first) + join + any(second); if (name !== not) return name; }
}
// The name of the computer in one place of a game. The seed is the room's code, so that everyone there sees the
// same computers, each in their own language. Places up to 40 never share a word. "short" is only the noun.
export function robotName(seed, place, lang, short = false) {
  const { first, second, join } = NAMES[lang] ?? NAMES.en;
  let n = 7;
  for (const c of String(seed)) n = (Math.imul(n, 31) + c.codePointAt(0)) >>> 0;
  const noun = second[((n % 1009) + place * 7) % second.length];
  return short ? noun : first[((n % 1013) + place * 11) % first.length] + join + noun;
}
