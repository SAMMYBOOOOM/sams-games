# The card game

A bluffing game for 2 to 6 players with 21 cards. You hold one card, draw one and play one. The full rules are on the page under "How to play", and as comments at the top of `card-server/game.mjs`.

## Parts

| File | What it does |
| --- | --- |
| `card-server/game.mjs` | The rules, with no networking |
| `card-server/rooms.mjs` | Rooms, seats, reconnecting, saving to disk |
| `card-server/server.mjs` | WebSocket connections and limits |
| `site/cards/cards.js` | The page, including the table and its movement |
| `site/cards/text.js` | All wording in every language, and the card names for each theme |
| `site/cards/art.js` | The card pictures, drawn as SVG |

## How it stays fair

The server holds the deck and checks every move. Browsers are only sent what `viewFor` in `game.mjs` returns for their own seat. A test plays hundreds of random matches and checks that scrambling the hidden cards never changes what a player is sent.

## The table and its movement

Seats go around the table clockwise in playing order, with this player at the bottom. `theTable` draws it.

The server sends the whole table after every move, and each event in the log has a number. `moving` picks out the new events and `perform` acts them out on a copy of the old table called `stage`: a card flies out, the caption and arrow show who it is aimed at, the result shows, and the next player draws. Then the real table is shown. Nothing secret is needed for this, so the browser is never told more than before.

- Moves that arrive meanwhile wait their turn and are played faster.
- After a break in the connection, or in a hidden tab, it goes straight to the present.
- Tapping the table skips ahead. The Motion button chooses normal, fast (the default) or off, and is remembered. If the device asks for reduced motion, the steps still show but nothing flies.
- When adding a card effect, add its event to `perform`. `check-cards.mjs` fails if the acted-out table differs from the real one.

## Rooms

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
