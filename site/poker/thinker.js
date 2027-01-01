// Runs the Big 2 and Dou Dizhu computer players away from the page, so it stays smooth while they think.
onmessage = async ({ data: { id, game, view, level, ms } }) => {
  const { choose } = await import(`./${game}/computer.js`);
  if (view) postMessage({ id, move: choose(view, level, ms) });
};
