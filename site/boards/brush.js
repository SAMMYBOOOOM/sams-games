// The brush lettering on shogi and xiangqi pieces: Yuji Boku and LXGW WenKai TC, cut down to the
// characters used here. Their open licences are in fonts/.
const names = { shogi: "SamShogi", xiangqi: "SamXiangqi" }, loaded = new Set();
export function brush(game) {
  if (globalThis.document?.fonts && globalThis.FontFace && !loaded.has(game)) {
    loaded.add(game);
    document.fonts.add(new FontFace(names[game], `url(/boards/fonts/${game}.woff2)`, { display: "swap" }));
  }
  return names[game];
}
