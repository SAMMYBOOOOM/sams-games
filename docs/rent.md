# Rent Is Due

`/party/rent/` is a 3D fan game based on Monopoly and five of its variations, for 1 to 8. Sam approved the name, the plan and the look on 2 January 2027, and asked for one more way to play of our own. The guests are those of The House Always Moves. The names, boards, places, cards, pictures, wording and code are our own, and the credit is in the README and under "How to play".

Both games are in the folder **Party games**, `/party/`. The House Always Moves moved from there to `/party/house/`. Old invitations (`/party/#CODE`) and the party of the day (`/party/?daily`) are sent on.

## Ways to play

| Tab | After | Players | What |
| --- | --- | --- | --- |
| Classic | Monopoly | 2 to 8 | Streets, huts, rent. The richest after 10, 20 or 30 rounds wins, or the last one left |
| Big Town | Mega | 2 to 8 | 52 spaces, a third die, bus tickets, skyscrapers and depots |
| Sticky Fingers | Cheaters Edition | 2 to 8 | Five of eight cheats are possible in each game. Happy sniffs some out |
| Tower Race | Empire | 2 to 6 | Brands stack up into a tower. The first to the flag wins |
| Quick Deal | Deal | 2 to 5 | Cards: three full sets win |
| No Mercy | Deal No Mercy | 2 to 5 | The same, nastier, with debt chips |
| The Landlord Is a Duck | our own | 2 to 8 | Everyone plans at the same time, and a giant duck stomps after whoever is richest |

Alone against computers, up to four on one device, online, or a big screen with phones as controllers. Five places (house, seaside, snow, cake shop, moon), each with its own names, rides, huts and onlookers, by day, evening or night.

## The Landlord Is a Duck

1. Everyone secretly picks a step card from 1 to 6 (they come back when all are used), perhaps a trick, and one hut. Nobody waits for a turn.
2. It all happens from the smallest step to the largest. Landing on someone bumps them on and takes 30.
3. The duck walks towards the richest, takes a floor off every hut on the way, and swallows whoever stands where it stops: a fifth of their money goes into a golden egg, for whoever finds it.
4. The poorest gets a trick and rides the duck, and chooses who it chases.

Each round has an event, and each place has a disaster of its own on the side of the board that is marked red. Nobody can go out.

## Where the rules differ from the official ones

- **Auctions** are one secret bid each, and the highest pays just over the second. Calling out bids one after another is slow online.
- **Length.** Games end after 20 rounds unless the host chooses otherwise. With "until one is left", rents double every five rounds from round 25. Before that, careful players never finished.
- **Rents** follow one formula (`rents` in `rules.js`), and are near the official ones, not the same.
- **Sticky Fingers.** The eight cheats and the clues are ours. The board game leaves cheating to people's hands, which a screen can't.
- **Tower Race.** The full official rules were not found. Ours are: 800 to start, how tall the towers must be (18, 15, 13, 11 or 10 floors for 2 to 6 players), the 14 sneaky cards, and a spare floor for 400.
- **No Mercy.** Bulldozer takes the card that helps you most, and Bailiff leaves the most valuable one and spreads the rest: the game picks them, so that nobody waits.
- House rules are switches: auctions, a jackpot on the resting corner, double pay for landing exactly on Pay Day, two streets each at the start (three in Big Town, and they are paid for), and a small power for each guest. All but auctions are off at first.

## The files

In `site/party/rent/`. No file with rules has any page code, so the page, the computers and the server use the same ones.

| File | What is in it |
| --- | --- |
| `board.js` | The four boards, as lists of spaces |
| `core.js` | Luck from a seed, questions, and the list of what happens next |
| `rules.js`, `duck.js`, `deal.js` | The rules: the four boards after Monopoly, the duck, and the two card games |
| `games.js` | One door to all seven: `newGame`, `act`, `view`, options, sizes, lengths |
| `computer.js` | The computers: `decide()` |
| `host.js` | `Host` runs a game: time limits, computers, people who are away |
| `session.js` | `Local` and `Online`, which look the same to the page |
| `show.js`, `table.js` | The game on the screen, and the card table on the same frame. They act out what happened, then ask |
| `page.js`, `rent.css` | The menu, the waiting room, and how it looks |
| `town.js`, `themes.js`, `things.js`, `print.js`, `actors.js` | The board in 3D, the five places, the things in them, what is printed on the spaces, and the duck, egg, wave and towers |
| `names.js`, `words.js`, `pictures.js` | The names of the spaces in each place, all wording, and small pictures |
| `places.webp` | Pictures of the places, made by `node scripts/places-rent.mjs` |

A game is plain data: `ask` is the open question, `todo` what comes after it, `log` what happened. `act(S, p, m)` answers, and returns false for anything not allowed. `view(S, p)` is what one player may know: hands, cheats and other people's money stay out of it.

## Online

`card-server/rent.mjs` builds on the rooms of The House Always Moves: people come in the middle, a computer takes over from whoever leaves or is away, and a big screen is a seat that doesn't play. Games are saved in `rent.json`, so a restart doesn't end them.

## Checking

    cd card-server && node --test test/rent.test.mjs test/rentrooms.test.mjs
    node tests/check-rent.mjs                       # see testing.md
    node scripts/balance-rent.mjs all 300 fair      # or skill, or size

Measured on 2 January 2027 on Sam's PC, in the test browser: 5.4 to 6.7 ms a picture at 1366x768, and 5.3 ms at a phone's size. Against three Normal computers, one Champion wins 25 to 37% of games, where 25% would be equal. Against one Easy computer it wins 52 to 69%. Luck matters, as it does in the originals.

**Adding a cheat:** its name in `CHEATS`, what it does in `rules.js`, when a computer uses it in `computer.js`, and its words. **A trick or event of the duck:** `TRICKS` or `EVENTS` in `duck.js`, the same way. **A place:** `themes.js`, `names.js` and `PLACES`, then run `places-rent.mjs`. Tests check that everything is named in three languages.

`scripts/look-rent/` is the private page on which Sam judged the look, with `clash.js`, which counts who walks through whom. To use it, copy the two `look` files into `site/party/rent/`, and take them out again before deploying.
