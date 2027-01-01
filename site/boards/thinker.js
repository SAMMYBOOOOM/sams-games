// Runs the xiangqi and shogi computer players away from the page, so it stays smooth while they think.
onmessage = async ({ data: { id, game, state, level } }) => {
  const { choose } = await import(`./${game}/computer.js`);
  if (state) postMessage({ id, move: choose(state, level) });
};
