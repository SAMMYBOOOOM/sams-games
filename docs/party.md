# The House Always Moves

`/party/house/` is a 3D party board game for 1 to 8, in the spirit of Super Mario Party. Sam approved the plan, the name and the look on 1 January 2027. The guests are things from around the house, and the board keeps changing. Its characters, pictures, wording and code are our own, and the credit is in the README and under "How to play".

## Ways to play

| Tab | What |
| --- | --- |
| Classic | Everyone for themselves. Most crowns win, and coins decide a tie |
| Teams | Two teams of 2, 3 or 4, or pairs. Partners share their coins for crowns, and may walk in either direction |
| Against the House | Together against the Host, who walks the board and takes crowns too. How many crowns are needed depends on the players, rounds and level (`goalOf`) |
| Minigame cup | Only minigames, for points |
| Square grab | Win minigames to take squares on a grid, and trap other people's |
| Tonight's party | The same board and dice for everyone on that day, against three hard computers. The first result counts, and can be copied |

Alone, two at one keyboard, or online. Computers can sit in any seat, at five levels. Like you learns from who wins the minigames. Casual has more chaos. Competitive has less luck: no lucky or unlucky tiles, no buried crown, and a choice of gifts.

## A round

1. Everyone chooses a die and perhaps an item, all at the same time. Besides the plain die, each guest has one of their own.
2. Everyone walks. Walking past a crown with 20 coins buys it, and it goes somewhere else.
3. A minigame, for coins and for the order of the next round.
4. About a quarter of the tiles change. They shine one round before. Each board also has a part that moves: a tray, a bath that fills, the hands of a clock, a train, a stage.

At the end come the bonus crowns. Which ones are possible is in the menu from the start.

**Fairness.** Dice come from a shuffled set, so over six rolls everyone gets the same numbers. A crown never lies where nobody can get to, as the moving part is then. The Host's helpers for whoever is behind are only in Casual.

## The files

No file with rules has any page code, so the page, the computers and the server all use the same ones.

| File | What is in it |
| --- | --- |
| `boards.js` | The five boards: tiles, ways, and the moving part |
| `data.js` | Guests and their dice, 16 allies, 26 items, 25 events, prizes |
| `rules.js` | The rules. A game is plain data. `act()` is an answer, `view()` what one player may see, `log` what happened |
| `computer.js` | The computers on the board: `decide()` |
| `motion.js`, `minis.js`, `minis-all.js`, `minis-sides.js` | The 31 minigames, at 30 steps a second, each with its own computer player (`bot`) |
| `host.js` | `Host` runs a party: time limits, computers, minigames. `Ahead` lets a page play ahead of the server, so your own guest moves at once |
| `session.js` | `Local` and `Online`: the two places a party can be played, which look the same to the page |
| `play.js` | The game on the screen: acts out what happened, asks, and has the controls |
| `party.js`, `party.css` | The menu, the waiting room, and how it looks |
| `stage.js`, `places.js`, `paper.js` | The board in 3D, the five places, and what is printed on them |
| `arena.js` | How every minigame looks, and the podium |
| `guests.js`, `kit.js`, `light.js`, `hand.js` | The guests, allies and Host, and the tools they are modelled with |
| `icons.js`, `qr.js`, `words.js` | Small pictures, the QR code of the big screen, and all wording in three languages |
| `three.js` | The parts of three.js that are used. `scripts/build-three.sh EMPTY_FOLDER` makes it |
| `faces.webp`, `boards.webp` | Pictures for the menus, made by `node scripts/faces-party.mjs` |

## Online

`card-server/party.mjs` runs the whole party, minigames too. Pages send sticks and buttons, never where they are. About 11 times a second the server sends how the minigame is, 1 to 3 KB, and each page plays ahead from there.

- **The big screen** is a seat that doesn't play. It shows the code and a QR code. Phones are then only controllers, and a button in the menu shows the board there too.
- **Coming and going:** whoever joins in the middle takes over from a computer. A computer takes over from whoever leaves, is offline for 7 seconds, or misses two answers, and gives the place back at the first touch.
- **Limits:** 24 parties at once, and only those with somebody there count. One costs under 0.1% of the processor of the PC it was measured on, and about 10 KB a second for each person. Time stands still when nobody is.
- Parties are saved in `party.json`, so a restart doesn't end them. A minigame then starts again.

## Keeping devices cool

- One lamp, plain colours, and no effects on the whole picture. The shadows of the board are drawn once, and the guests have a round spot.
- It draws on every second or third refresh of the screen: about 50 a second when something moves, and 24 when waiting. Uneven gaps look like stumbling, so it is always a whole number of refreshes.
- `gauge()` makes the picture smaller if drawing takes over 7 ms.

Sam measured the second look on 1 January: 8.6 ms on the PC, 5.2 ms on the phone, which didn't get warm.

## Adding something

- **A minigame:** its rules and its `bot` in `minis-all.js` or `minis-sides.js`, its look in `SETS` in `arena.js`, and its name, explanation and button in `words.js`. Then `node scripts/balance-party.mjs minis 100 ID` shows how long it takes, and whether seats and skill matter as they should.
- **An item, ally or event:** `data.js`, what it does in `rules.js`, when computers use it in `computer.js`, a picture in `icons.js` or a model in `guests.js` (then run `faces-party.mjs`), and `words.js`. Then `node scripts/balance-party.mjs board 600`.
- **A board:** `boards.js`, `places.js` and `words.js`, then run `faces-party.mjs`.
- The unit tests check every name in all three languages, every board for dead ends, and every minigame for 1 to 8 players.

`node scripts/look-party.mjs OUT.png guests|allies|film|board|arena` draws any of it to look at.

## Measured on 1 January 2027, computers only

| What | Result |
| --- | --- |
| Four equal computers, by seat | 24 to 26% each (1,000 games) |
| By guest | 22 to 29% |
| Whoever had a certain ally, or used a certain item | 25 to 34%, and 21 to 37% |
| The best of four computers | wins 55% |
| Two players, the better one | wins 73% in Casual, 83% in Competitive |
| One against the rest in the minigames | usually wins 25 to 45%, depending on the minigame and how many there are |
| Crowns each in 9 rounds | 2.2 to 2.5 on each board |
| Against the House, for 1, 2, 4 and 8 hard computers | easy 85 to 92%, normal 52 to 75%, hard 44 to 66%, champion 35 to 71% are won |

More shots from the popcorn machine don't mean more hits, as whoever is hit can't be hit again for 38 steps. So its timing was searched for, not reasoned out: `balance-party.mjs tune`.
