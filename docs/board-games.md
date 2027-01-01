# The board games

`/boards/` has ten games: chess, xiangqi, banqi, shogi, Endless Tic-Tac-Toe, Matryoshka, Ultimate Tic-Tac-Toe, and Sea Battle with its variations Salvo and Ship Powers. Some share one tile and have tabs (`FAMILIES` in `text.js`): banqi is with xiangqi, and the three Tic-Tac-Toe games are together. Each menu then shows a card for every game in the family, with its picture from `pictures.js` and a line from `ABOUT`. Each can be played against the computer, by two people on one device, or online.

| File | What it does |
| --- | --- |
| `site/boards/shell.js` | Everything around the board, for every game: menu, computer's turn, online rooms, players, clock, result |
| `site/boards/text.js` | The wording the games share, and their titles |
| `site/boards/boards.css` | The look of all the boards |
| `site/boards/GAME/rules.js` | The rules and the computer player, used by both the page and the server |
| `site/boards/GAME/GAME.js` | Draws that game's board and handles taps |
| `site/boards/GAME/text.js`, `art.js` | That game's own wording and pictures |
| `site/boards/chess.js`, `play-chess.js`, `chess-text.js` | What the chess, xiangqi and shogi pages share: moving pieces, captured pieces, wording. Each game's `board.js` describes it to them |
| `site/boards/clock.js` | Chess clocks, for the page and the server |
| `site/boards/moves.js` | The pictures of each piece in "How to play". Each game's `board.js` lists its pieces |
| `site/boards/brush.js`, `fonts/` | The lettering on the pieces, with its licences |
| `site/boards/GAME/computer.js` | For chess, xiangqi, shogi and banqi: how the computer judges a position |
| `site/boards/daily/`, `review/`, `studies.js` | The daily puzzles and game reviews: see [nightly.md](nightly.md) |
| `site/boards/search.js`, `thinker.js` | How they look ahead, and running that in the background |
| `card-server/boards.mjs` | Online rooms, built on `rooms.mjs` |
| `site/assets/lobby.js` | The open lobby, shared with the card room (see [open-lobby.md](open-lobby.md)) |
| `site/assets/client.js`, `rooms.css` | Shared with the card room: connecting, storage, panels and buttons |

## Sea Battle

A fan version of Battleship, approved by Sam on 1 January 2027. The three games are one set of files in `sea/`; `salvo/` and `powers/` only choose the variant.

| Game | What is different |
| --- | --- |
| Classic | One shot a turn on 10 by 10 squares, with ships of 5, 4, 3, 3 and 2 |
| Salvo | A shot for each ship still afloat. Optional: only the number of hits is told |
| Ship Powers | Each ship has a power: shield, double shot, cross, sonar, repair. The uses are in `POWERS` in `sea/rules.js` |

"Sunk in silence" can be turned on in all three.

- **Hidden ships:** `view()` in `rules.js` leaves out what a player may not know. The server sends only that, and the page draws only that.
- **One phone:** a cover hides everything until the next player presses "I'm ready". After a shot the result stays until "Hide and pass". A new round starts covered.
- **The clock** (30 seconds, online only) doesn't run while ships are placed or before the first shot.
- **The computer** counts how many ways the remaining ships could lie on each square (`chart` in `computer.js`). Hard always uses that, medium sometimes, and easy mostly shoots at random. It is given only what `view()` shows.

In `shell.js`, such games use `canAct`, `actor`, `untimed`, `options` and `status`, described at the top of that file.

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

For these three, change `LEVELS` in `rules.js` to adjust the computer.

## Xiangqi and shogi

Both have the full rules. `card-server/test/chess.test.mjs` counts the ways to play the first moves and compares them with the published numbers, which catches almost any mistake in how pieces move.

- **Who starts:** players take turns to move first. Each player's own side is at the bottom of the screen. With two on one device, that is player 1.
- **Pieces:** characters, or letters for people who can't read them. English starts with letters. The choice is remembered.
- **Xiangqi, simplified:** the same position three times is a draw, and giving check for ever loses. Chasing a piece for ever, which tournaments forbid, is a draw here because its rules are long and differ between organisations. 60 moves each with no capture is a draw.
- **Shogi:** the same position four times is a draw here. In official games it is replayed. 500 moves is a draw, and a king in the far rows can win by the 27-point rule.
- **Pictures:** `scripts/make-textures.py` draws the wood, metal and stone as WebP files. Run it again after changing it.

## Time, undo, hints and draws

These are for chess, xiangqi and shogi.

- **Time:** none, 60 seconds a move, or a chess clock: bullet, blitz, rapid, classical, or your own minutes and added seconds. The choices are `PRESETS` in `clock.js`. It applies to the computer, one device and online, and starts after the first move. Running out loses, but in chess it is a draw if the other side has only a king. The computer thinks faster when its own clock is short.
- **Undo:** against the computer it goes back to your last turn, and with two players one move. Online the other player has to agree, and the time used stays used. After a no, you can ask again once someone has moved.
- **Hint:** the hard computer thinks for 1.2 seconds and draws an arrow. There are no hints online.
- **Draw:** online, either player can offer one.

**The computer** searches ahead: two moves on easy, three on medium, and on hard for 2 seconds (xiangqi) or 2.5 (shogi), which is often nine or ten in the opening on a PC and fewer on a phone. Easy and medium sometimes choose a slightly worse move. Change `LEVELS` in each `computer.js`. It is good enough for casual players, not for strong ones. It thinks in a web worker, so the page stays smooth. The server uses `computer.js` only for the nightly work.

## Chess

The full rules, with castling, en passant and a choice when promoting. The same position three times, or 50 moves each with no capture or pawn move, is a draw at once. In tournaments a player has to claim those. `card-server/test/western.test.mjs` compares the number of possible moves with published figures for five tricky positions.

## Banqi

The rules usually played in Taiwan, which differ from place to place. 50 moves in all with nothing turned over or taken is a draw.

**What lies face down is secret.** The server keeps it in `secret` and never sends it, and the computer player isn't given it either. With two on one device or against the computer, the page itself has to hold it, so someone who reads the page's memory could look.

**The computer** looks ahead at the pieces it can see, and averages what could be under a face-down one. Games between good players are often drawn. The clock gives 30 seconds a move.

## Online

Two seats and a five-letter code. The game starts when the second player joins. If one leaves, the other keeps the room and someone new can join. A code typed on the wrong game's page opens the right one.

The optional clock gives 15 seconds a move, 30 in banqi, or the time chosen for chess, xiangqi and shogi, starting after the first move of a round. Running out loses the round. The server sends its own time with each message, so a phone that has been asleep still shows the time really left.

`deploy.sh` copies every `rules.js` and `computer.js`, `search.js` and `clock.js` to `/srv/site/` as well, because the room server imports them from there.

## Adding another board game

1. Make a folder in `site/boards/` with `index.html`, `rules.js`, `text.js`, `art.js` and the page's script. The top of `shell.js` lists what a game provides.
2. Add its title to `TITLES` in `site/boards/text.js`, a tile to `site/boards/index.html` or a place in `FAMILIES`, and its name and description to `site/assets/words.js`.
3. Add its rules to `GAMES` in `card-server/boards.mjs`. Rooms, the clock and the open lobby then work.
4. Add it to `tests/check-boards.mjs` and `tests/check-languages.mjs`.
