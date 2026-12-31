# The board games

`/boards/` lists the board games. There is one so far: Endless Tic-Tac-Toe, at `/boards/endless/`.

## Endless Tic-Tac-Toe

Each player keeps three marks, and placing a fourth removes the oldest. Three in a row wins. The idea of a three-mark limit is shared by several games online. The code, name and look here are our own.

**The square being left can't be used in the same move.** We worked out every position (about 73,000). If it could be used, good players could always block and a game might never end. Without it, the first player can force a win by starting on a side square, in at most 7 of their own moves. That is why players take turns to start.

| File | What it does |
| --- | --- |
| `site/boards/endless/rules.js` | The rules and the computer player, used by both the page and the server |
| `site/boards/endless/endless.js` | The page |
| `site/boards/endless/text.js` | All wording in every language |
| `site/boards/endless/art.js` | The marks and the small boards on the menus |
| `card-server/boards.mjs` | Online rooms, built on `rooms.mjs` |
| `site/assets/client.js`, `rooms.css` | Shared with the card room: connecting, storage, panels and buttons |

**The computer.** Every level uses the same worked-out positions. Easy looks two moves ahead and often misses what it sees, medium looks three ahead, and perfect sees everything. Change `LEVELS` in `rules.js` to adjust them.

**Online.** Two seats and a five-letter code. The game starts when the second player joins. If one leaves, the other keeps the room and someone new can join. The optional clock gives 15 seconds a move, starting after the first move of a round. Running out loses the round. The server sends its own time with each message, so a phone that has been asleep still shows the time really left.

`deploy.sh` copies `rules.js` to `/srv/site/` as well, because the room server imports it from there.

## Adding another board game

1. Make a folder in `site/boards/` with its page, and add a tile to `site/boards/index.html`.
2. Add its name and description to `site/assets/words.js`.
3. For online play, add a room class like `BoardRooms` and give it its own path in `server.mjs` and `deploy/Caddyfile`.
4. If the server imports files from `site/`, copy them in `deploy.sh` too.
