// Runs the chess, xiangqi, shogi and banqi computer players away from the page, so it stays smooth while they think.
onmessage = async ({ data: { id, game, state, level, ms } }) => {
  const { choose } = await import(`./${game}/computer.js`);
  if (state) postMessage({ id, move: choose(state, level, undefined, ms) });
};
