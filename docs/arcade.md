# The arcade

`/arcade/` has two games, with one card each. The ways to play are picture tabs inside each game, as Sam asked on 1 January (`.plays` in `rooms.css`). Hold Till Dawn has [a page of its own](dawn.md). This one is about Rowdy Blocks: falling jelly monsters, in real time. Sam approved the plan, the name and its own look on 1 January 2027, and asked for it to be made mainly for PCs, with keys on the screen for phones.

## Why it doesn't look like Tetris

In *Tetris Holding v. Xio* (2012) a US court said the rules of Tetris are free to use but its look is not. It named the piece shapes and their style, the board of 10 by 20, the landing shadow, the queue of next pieces, junk rows, pieces changing colour when they land, and squares filling the board at the end. The Tetris Company has had fan games taken down.

So keep these as they are: a board of 9 by 16, pieces of 2 to 5 squares drawn as whole monsters, lights where a piece will land, monsters that fall asleep, stone rows, and our own name and sounds. Don't add the Tetris tune. This lowers the risk but doesn't remove it. The credit is under "How to play" and in the README.

## Ways to play

| Where | What |
| --- | --- |
| Against the computer | 1 to 5 computers, four levels |
| On your own | Endless, a race to 40 rows, or two minutes |
| Daily challenge | Two minutes with the same pieces and powers for everyone |
| Boss ladder | Eight bosses, each with a rule of their own (`BOSSES` in `computer.js`, `twist` in `rules.js`) |
| Two on one keyboard | Player 1 on the left side, player 2 on the right |
| Online | 2 to 6, with computers in empty places |

Battle, Casual, Competitive and Tug of war are sets of rules (`STYLES`), and each rule can be changed. Best results, the ladder, powers and keys are kept in the browser.

## Powers and events

- 26 powers, each costing 1 to 3 points. A player brings 2 to 4 of them for up to 6 points.
- A power comes back with time. Each row takes 2 seconds off, but never below half the time.
- Anything sent gives 1.3 seconds' warning, so it can still be blocked.
- 11 events, about every 38 seconds, the same for everyone.
- After 2.5 minutes stone rows come up for everybody, so a round can't go on for ever.

**Balance:** `scripts/balance-rowdy.mjs` lets computers play with random powers and shows how often each was on the winning side. On 1 January 2027, in about 2,500 rounds, every power was between 36% and 59%. At first Settle won 88%. Computers can't judge tricks on the eyes, such as Fog: they only get slower and clumsier. So people need to try those.

## Parts

| File in `site/arcade/rowdy/` | What it does |
| --- | --- |
| `rules.js` | The rules, for the page, the computers and the server |
| `computer.js` | The computer players, their sets of powers, and the bosses |
| `hand.js` | Keys, sliding, and moving the piece in play |
| `stage.js` | Draws the boards and what happens on them |
| `art.js` | The monsters, icons and pictures, all drawn in code |
| `rowdy.js` | Menus, settings, games on this device, and online rooms |
| `words.js` | The wording in every language |
| `card-server/arcade.mjs` | Online rooms, built on `rooms.mjs` |

## How online play stays quick and fair

1. A page makes its player's moves at once, so nothing waits for the connection. It sends each landed piece and each power, with a number.
2. The server makes the same move with the same rules. It checks that the piece could really get there and that the power was ready.
3. What others send has a number too. Each move says which of those the page had seen and which were due, so both sides work out the same position.
4. With each move the page sends a short sum of its position. If the server's is different, the page gets the server's position instead.
5. Everyone is sent what has changed about 11 times a second.

Someone offline for 4 seconds, or sending nothing for 30, is played for by a computer until they are back. If nobody is connected, the match stands still, and ends after a minute. Matches are saved, so restarting the server doesn't end them.

A page can work out which pieces come next, because it makes its own moves ahead of the server. So a cheat could look further ahead than the four that are shown. What others have in their pockets is never sent.

**Load:** on 1 January 2027 the live server ran eight rooms of six at once, with computers on the top level in every place but one. About 93% of the processor stayed free, and 95% of messages were at most 5 ms later than the quickest.

## Changing things

- **A new power:** add it to `POWERS`, what it does to `use()` or `LAND` in `rules.js`, its words to `words.js`, its icon to `MARKS` in `art.js`, and when a computer uses it to `wants()` in `computer.js`. Then run the tests and the balance script.
- **Speed of falling:** `pace()` and `levelOf()` in `rules.js`.
- **Computer levels:** `LEVELS` in `computer.js`.
