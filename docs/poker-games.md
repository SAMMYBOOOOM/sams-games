# The poker games

`/poker/` has Big 2 and Dou Dizhu. Both can be played against the computer or online. There is no "two players, one device", since hands are hidden.

| File | What it does |
| --- | --- |
| `site/poker/cards.js` | The pack, turns and passing, and what one player may see |
| `site/poker/GAME/rules.js` | Combinations, what beats what, bidding, scoring, and every play a hand has. Used by the page and the server |
| `site/poker/GAME/computer.js` | How good a hand and a play look to the computer |
| `site/poker/think.js`, `thinker.js` | The levels and looking ahead, and running that in the background |
| `site/poker/table.js` | The page for both games: menu, rooms, table, hand, results, "How to play" |
| `site/poker/art.js`, `text.js`, `poker.css` | The card pictures, the wording and the look |
| `card-server/poker.mjs` | Online rooms, built on `rooms.mjs` |

## Rules

They follow pagat.com: [Big Two](https://www.pagat.com/climbing/bigtwo.html) and [Dou Dizhu](https://www.pagat.com/climbing/doudizhu.html). House rules differ a lot. The choices made here:

- **Big 2:** the three of diamonds starts. Suits from low to high: diamonds, clubs, hearts, spades. Flushes and threes of a kind are allowed, and a flush's suit counts before its cards. 2-3-4-5-6 and A-2-3-4-5 are the lowest straights, and J-Q-K-A-2 isn't one.
- **Dou Dizhu:** bids of 1, 2 or 3. If nobody bids, the cards are dealt again. Each bomb, the rocket and a spring double the score. Four with two takes two different single cards or two different pairs.
- In both, a player who passed may play again later in the same round.

## The computer

It is given only its own view, never another hand. **Easy** often plays whatever comes to hand. **Medium** judges each play by how many more turns the rest of the hand would take. **Hard** also deals the unseen cards out at random, many times in about a second, and plays its better ideas to the end to see which does best.

## Online

- 2 to 4 people can play Big 2, and 2 or 3 Dou Dizhu. Medium computer players fill the seats that are left. Places are random.
- The server sends each player only their own hand until the deal is over.
- The computer plays for anyone who leaves, and for anyone who has been offline for 15 seconds when it is their turn. They can come back to the same hand.
- With "30 seconds a turn", the computer plays a turn that runs out.
- The waiting times are in `TIMES` in `card-server/poker.mjs`.
