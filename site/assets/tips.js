// A switch for the messages that pop up during a game. Each game remembers its own, on this device.
// Hold Till Dawn has three steps and keeps them with its other settings.
const WORDS = { en: "Pop-up messages", zh: "跳出訊息", ja: "お知らせ" }, STATE = { en: ["off", "on"], zh: ["關", "開"], ja: ["オフ", "オン"] };
export function popups(game) {
  const key = "messages." + game, lang = () => (WORDS[window.I18N?.lang] ? I18N.lang : "en");
  let on = true;
  try { on = localStorage.getItem(key) !== "off"; } catch {}
  return {
    get on() { return on; },
    flip() { on = !on; try { localStorage.setItem(key, on ? "on" : "off"); } catch {} return on; },
    words: () => `${on ? "💬" : "🔕"} ${WORDS[lang()]}: ${STATE[lang()][+on]}`,
  };
}
