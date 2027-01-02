# The card games

The host picks one of two games in the lobby.

**Classic:** a bluffing game for 2 to 6 players with 21 cards. You hold one card, draw one and play one. The full rules are on the page under "How to play", and as comments at the top of `card-server/game.mjs`.

## Parts

| File | What it does |
| --- | --- |
| `card-server/game.mjs` | The rules, with no networking |
| `card-server/deep.mjs` | The rules of Letters from the Deep |
| `card-server/rooms.mjs` | Rooms, seats, reconnecting, saving to disk |
| `card-server/cardbot.mjs` | The computer players, for both games |
| `card-server/server.mjs` | WebSocket connections and limits |
| `site/cards/cards.js` | The page, including the table and its movement |
| `site/cards/text.js` | All wording in every language, and the card names for each theme |
| `site/cards/art.js` | The card pictures, drawn as SVG |

## Letters from the Deep

This is Lovecraft Letter, designed by Seiji Kanai and published by Alderac Entertainment Group in 2017. The card names are the original ones. The title is our own because "Lovecraft Letter" is the publisher's product name, so "How to play" shows both and gives the full credits. Keep those credits. All pictures and wording are our own.

It has 25 cards. Nine are insanity cards with a second, stronger effect, and using them means a sanity check at the start of each turn. `deep.mjs` explains the cards and lists our choices where the rulebook leaves room. The rulebook gives only the totals of 16 normal and 9 insanity cards. The number of copies of each is worked out from that and from the game it is based on.

Cards are numbered 1 to 8, plus 10 for insanity cards, so 13 is the insanity card with number 3. Its names and copies are in `DEEP` in `text.js`, and it has one fixed look.

A turn can go on after a card is played: the insane effects of 12 and 15 mean playing again, and 16 moves to a `deal` phase where the player shares out the others' cards.

## How it stays fair

The server holds the deck and checks every move. Browsers are only sent what `viewFor` in `game.mjs` returns for their own seat. A test plays hundreds of random matches and checks that scrambling the hidden cards never changes what a player is sent.

## The table and its movement

Seats go around the table clockwise in playing order, with this player at the bottom. `theTable` draws it.

The server sends the whole table after every move, and each event in the log has a number. `moving` picks out the new events and `perform` acts them out on a copy of the old table called `stage`: a card flies out, the caption and arrow show who it is aimed at, the result shows, and the next player draws. Then the real table is shown. Nothing secret is needed for this, so the browser is never told more than before.

- Moves that arrive meanwhile wait their turn and are played faster.
- After a break in the connection, or in a hidden tab, it goes straight to the present.
- Tapping the table skips ahead. The Motion button chooses normal, fast (the default) or off, and is remembered. If the device asks for reduced motion, the steps still show but nothing flies.
- When adding a card effect, add its event to `perform`. `check-cards.mjs` fails if the acted-out table differs from the real one.

## Computer players

Sam asked for them on 2 January 2027. The host adds them in the lobby, up to 6 players in all, and chooses easy, normal or hard for all of them. "Play against computers" on the first page makes a private room with three. They run on the server, in `think()` in `rooms.mjs`.

- **They don't cheat.** `choose()` is given `viewFor()` of its own seat, the same as a person's browser. `beliefs()` works out from it what the others can hold. A test plays 300 matches and checks that a card it is sure of is really there, and that the real card is never ruled out.
- **Levels:** easy often plays any card that isn't plainly silly. Normal counts the cards on the table. Hard also remembers every card it has seen, and what wrong guesses and plays say about a hand.
- Who wins, from `node scripts/balance-cards.mjs 1500` (a few seconds), two players: in Classic, hard beats normal 65% and easy 76% of the time. In Letters from the Deep it is 56% and 67%, as luck counts for more there. Run it again after changing a card or the computers.
- A move takes about 0.02 milliseconds to work out. They wait 1.3 seconds and a little more for everything that just happened, so that people can follow, and less once all the people are out of the round.
- They don't count as players in the open lobby. When someone joins a full room, a computer gives up its seat. With no people left, the room ends.

## Rooms

- Rooms are private unless the host makes them public: see [open-lobby.md](open-lobby.md).
- Codes have five letters. Nobody can join once a game has started.
- Each seat has a private token kept in that browser, which is how a refresh gets back in.
- The playing order is shuffled at the start of each match, or set by the host in the lobby. A random player starts the first round, and each later round starts with the next player along.
- The host role passes on if the host is away for a minute. Rooms with nobody connected are deleted after an hour.

## Adding a language

Add its wording to `TEXT` and its card names to every theme in `site/cards/text.js`. `npm test` checks that nothing is missing. For the rest of the site, add it to `NAMES`, `TAGS` and `at` in `site/assets/lang.js`, and to every entry in `words.js` and `rules.js`. `tests/check-languages.mjs` finds what was missed.

## Adding a theme

1. Add an entry to `THEMES` in `site/cards/text.js`, with ten names in each language.
2. Add ten pictures and a palette to `site/cards/art.js`.
3. Add its id to `THEMES` in `card-server/rooms.mjs`, and its colours to `site/cards/cards.css`.
