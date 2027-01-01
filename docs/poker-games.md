# The poker games

`/poker/` has Big 2, Dou Dizhu, Safecrackers and Last Card. All can be played against the computer or online. There is no "two players, one device", since hands are hidden.

| File | What it does |
| --- | --- |
| `site/poker/cards.js` | The pack, turns and passing, and what one player may see |
| `site/poker/GAME/rules.js` | Combinations, what beats what, bidding, scoring, and every play a hand has. Used by the page and the server |
| `site/poker/GAME/computer.js` | How good a hand and a play look to the computer |
| `site/poker/think.js`, `thinker.js` | The levels and looking ahead, and running that in the background |
| `site/poker/table.js` | The pages: menu, rooms, table, hand, results, "How to play" |
| `site/poker/art.js`, `text.js`, `poker.css` | The card pictures, the wording and the look |
| `site/poker/safecrackers/safecrackers.js`, `words.js` | Safecrackers' own menu, table, results and wording, since it has no turns |
| `site/poker/lastcard/lastcard.js`, `effects.js`, `art.js`, `words.js`, `lastcard.css` | Last Card's own menu, table, cards, wording and look, since people act out of turn |
| `card-server/poker.mjs` | Online rooms, built on `rooms.mjs` |

## Rules

They follow pagat.com: [Big Two](https://www.pagat.com/climbing/bigtwo.html) and [Dou Dizhu](https://www.pagat.com/climbing/doudizhu.html). House rules differ a lot. The choices made here:

- **Big 2:** the three of diamonds starts. Suits from low to high: diamonds, clubs, hearts, spades. Flushes and threes of a kind are allowed, and a flush's suit counts before its cards. 2-3-4-5-6 and A-2-3-4-5 are the lowest straights, and J-Q-K-A-2 isn't one.
- **Dou Dizhu:** bids of 1, 2 or 3. If nobody bids, the cards are dealt again. Each bomb, the rocket and a spring double the score. Four with two takes two different single cards or two different pairs.
- In both, a player who passed may play again later in the same round.

## Safecrackers

An unofficial fan version of The Gang, by John Cooper and Kory Heath (Kosmos), with our own name, pictures and wording. It follows the [printed rules](https://thamesandkosmos.com/products/the-gang), with all four modes, 10 challenge cards ("obstacles") and 10 specialist cards ("helpers"). They have the same numbers as in the printed game. Differences:

- A round ends when everyone has a chip **and** has pressed Ready. Any change of chips means everyone presses it again.
- A helper that needs a choice is suggested by one player, and used when all agree. Computers always agree.
- The special cards are shuffled for every game. The printed rules suggest going through them in order the first time.
- Laser Tripwires is unclear in the printed game: the card and the rulebook say opposite things. This uses the rulebook: it applies when there is **no** J, Q or K.
- Teams are 3 to 6. The host sets the size and mode in the waiting room, and computers fill the empty seats.

The computer teammates guess what each player may hold from the chips they took, and compare that with their own cards. Playing only with each other they win about half of the basic games as a team of four, three quarters as three, and far fewer as six or in Master mode.

## Last Card

An unofficial fan version of UNO (Mattel), with our own name, pictures and wording, for 2 to 10 players. Each colour also has its own shape, for people who can't tell the colours apart. Every choice is in `OPTIONS` at the top of `rules.js`, with its wording under `o_` in `words.js`:

| Choice | What it does |
| --- | --- |
| Scoring | Rounds won, first to 200 or 500, or lowest score when someone reaches 200 |
| Cards | Classic (108), extra (skip everyone, throw a colour, mix all hands, swap hands) or merciless (draw six and ten) |
| Cards each | 5, 7 or 10. Above 70 cards dealt, two decks are used |
| Stacking | Off, the same kind, or any draw card |
| Not saying "Last card!" | Nothing, 2 or 4 cards |
| On or off | Challenging a draw four, jumping in, sevens and zeros, drawing until you can play, having to play if you can, finishing on a number, the mercy rule (25 cards), partners |

Classic, Quick, House party and Merciless are ready-made sets (`PRESETS`). Where UNO's rules leave room, or this differs:

- The first card turned up is always a number.
- Only a wild draw four played on its own can be challenged, not one stacked on another draw card.
- You can be caught until the next player moves. Getting down to one card by swapping hands doesn't count.
- Jumping in needs the same colour and symbol. Wild cards can't be used for it, and neither can anything while cards are waiting to be drawn.
- If every card is in someone's hand and nobody can play, the lowest hand wins the round. The same happens after 150 turns for each player, since some mixes of rules could go on for ever.

Online, the host sets the rules in the waiting room. The computers use the chosen level, and there can be a time limit for each turn. Hard's numbers (`WEIGHTS` in `computer.js`) came from playing many thousands of rounds. Luck matters a lot: alone against three medium players, hard wins about 30% of classic rounds instead of 25%.

### Effects

Each action is acted out before the next move: a stop sign on whoever is skipped, arrows for a reverse, a big number and flying cards for draw cards, and the new colour spreading over the table. `rules.js` lists what an action set off in `fx`, and how long each effect lasts in `LASTS`. The computers wait for that, online too. `effects.js` draws them in a layer above the page.

- **Speed:** the button above the table gives normal (about a second each), fast (half) or off. Online, the computers always wait for the normal speed, as the players may have chosen differently.
- Your own move is sent when the effects end. Jumping in, saying "Last card!" and catching someone go at once, because those are races.

## The computer

In Big 2 and Dou Dizhu it is given only its own view, never another hand. **Easy** often plays whatever comes to hand. **Medium** judges each play by how many more turns the rest of the hand would take. **Hard** also deals the unseen cards out at random, many times in about a second, and plays its better ideas to the end to see which does best.

## Online

- 2 to 4 people can play Big 2, and 2 or 3 Dou Dizhu. Medium computer players fill the seats that are left. Places are random.
- The server sends each player only their own hand until the deal is over.
- The computer plays for anyone who leaves, and for anyone who has been offline for 15 seconds when it is their turn. They can come back to the same hand.
- With "30 seconds a turn", the computer plays a turn that runs out.
- The waiting times are in `TIMES` in `card-server/poker.mjs`.
