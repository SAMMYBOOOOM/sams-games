# The board games

`/boards/` lists three games: Endless Tic-Tac-Toe, Matryoshka and Ultimate Tic-Tac-Toe. Each can be played against the computer, by two people on one device, or online.

| File | What it does |
| --- | --- |
| `site/boards/shell.js` | Everything around the board, for every game: menu, computer's turn, online rooms, players, clock, result |
| `site/boards/text.js` | The wording the games share, and their titles |
| `site/boards/boards.css` | The look of all the boards |
| `site/boards/GAME/rules.js` | The rules and the computer player, used by both the page and the server |
| `site/boards/GAME/GAME.js` | Draws that game's board and handles taps |
| `site/boards/GAME/text.js`, `art.js` | That game's own wording and pictures |
| `card-server/boards.mjs` | Online rooms, built on `rooms.mjs` |
| `site/assets/lobby.js` | The open lobby, shared with the card room (see [open-lobby.md](open-lobby.md)) |
| `site/assets/client.js`, `rooms.css` | Shared with the card room: connecting, storage, panels and buttons |

## Endless Tic-Tac-Toe

Each player keeps three marks, and placing a fourth removes the oldest. Three in a row wins. The idea of a three-mark limit is shared by several games online. The code, name and look here are our own.

**The square being left can't be used in the same move.** We worked out every position (about 73,000). If it could be used, good players could always block and a game might never end. Without it, the first player can force a win by starting on a side square, in at most 7 of their own moves. That is why players take turns to start.

**The computer.** Every level uses the same worked-out positions. Easy looks two moves ahead and often misses what it sees, medium looks three ahead, and perfect sees everything.

## Matryoshka

This is Gobblet Gobblers, designed by Thierry Denoual and published by Blue Orange Games. The title is our own because the original is a product name, so "How to play" gives the original name and credits. Keep those. The pictures and wording are our own.

Each player has two dolls of each of three sizes. A turn places a new one or moves one already on the board, and bigger dolls cover smaller ones.

- **Uncovering a line:** if moving a doll uncovers the other player's line and the doll doesn't land on that line, the other player wins, even if the move also made a line.
- **Our addition:** the same position three times is a draw, because otherwise a round could go on for ever.
- A player can put a doll down again without moving it. The strict table rule is that a doll you touch must be moved.

**The computer** looks ahead: one move on easy, two on medium, and on hard as far as it can in 0.8 seconds. Going first is a very big advantage, so medium often beats hard when it starts.

## Ultimate Tic-Tac-Toe

Nine small boards make one big one, and the square chosen decides the small board the other player must use next. The rules are those on [Wikipedia](https://en.wikipedia.org/wiki/Ultimate_tic-tac-toe): being sent to a won or full board gives a free choice, and a full board with no winner counts for nobody.

**The computer** plays many quick random games from each position and favours the moves that do well. The level sets how many games, with a limit of 0.7 seconds.

For all three, change `LEVELS` in `rules.js` to adjust the computer.

## Online

Two seats and a five-letter code. The game starts when the second player joins. If one leaves, the other keeps the room and someone new can join. A code typed on the wrong game's page opens the right one.

The optional clock gives 15 seconds a move, starting after the first move of a round. Running out loses the round. The server sends its own time with each message, so a phone that has been asleep still shows the time really left.

`deploy.sh` copies every `rules.js` to `/srv/site/` as well, because the room server imports them from there.

## Adding another board game

1. Make a folder in `site/boards/` with `index.html`, `rules.js`, `text.js`, `art.js` and the page's script. The top of `shell.js` lists what a game provides.
2. Add its title to `TITLES` in `site/boards/text.js`, a tile to `site/boards/index.html`, and its name and description to `site/assets/words.js`.
3. Add its rules to `GAMES` in `card-server/boards.mjs`. Rooms, the clock and the open lobby then work.
4. Add it to `tests/check-boards.mjs` and `tests/check-languages.mjs`.
