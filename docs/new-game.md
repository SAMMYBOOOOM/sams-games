# Notes for a new game

What eight games have taught, for whoever builds the next one. Changing a game that exists is in [developing.md](developing.md), and testing in [testing.md](testing.md).

## Before building

1. **Ask everything at once,** each question with a suggested answer: the name, the look, PC or phone first, the ways to play, and what makes it fun. Then wait for Sam's OK.
2. **Show the look before anything else.** The party game's look was turned down twice before any rules were written, so little was lost. Show one sheet of characters and one place, on a private page, with the milliseconds a picture takes, so that Sam can test the real thing on the PC and the phone.
3. **Choose things that suit the shapes you can make.** People built from simple shapes looked "horrible, and awkward". A banana, an ice cube and a slice of toast made from the same shapes looked right at once.

## What Sam likes

| Likes | Doesn't like |
| --- | --- |
| Plain, flat-coloured, simple drawings and 3D | Fussy rooms, glow, mist or smoke over the picture |
| Funny objects with a character of their own | Realistic people |
| Movement with squash, lean and landing. Each character moves in its own way | Feelings shown with one squeeze. Sad needs acting: the head hangs, a sigh, a tear |
| Much variety: items, events, places, and something new each day or night | The same thing twice |
| Computers that put up a fight, one very strong level, and one that learns | Winning easily on Hard |
| One card on the list page, with the ways to play as picture tabs inside | A card for each way to play |
| Choosing for themselves | The game changing what they hold or do |
| The site's own font, and a cool phone | Odd fonts, and a warm phone |

## What to copy

Look here before writing it again.

| Needed | Take it from |
| --- | --- |
| The page's frame, the three languages, sound and the theme | `site/ghost/index.html` |
| Menu with picture tabs, choices that are remembered, a waiting room | `site/party/rent/page.js`, the newest |
| A game of turns with questions, acted out one by one, on a 3D board or a card table | `show.js` and `table.js` in `site/party/rent/` |
| Every question of a game checked at four screen sizes | `asked()` in `tests/check-rent.mjs` |
| Online, taking turns | `ghost.mjs`: time limits, and computers in empty seats |
| Online, everyone acts a few times a second | Rowdy Blocks, in [arcade.md](arcade.md) |
| Online, everyone moves all the time | The server runs the game, and each page plays ahead so that your own player moves at once: `Host` and `Ahead` in `site/party/host.js`. They know nothing of the page |
| The same game on one device and online | `Local` and `Online` in `site/party/session.js` look the same to the page |
| People who come in the middle, leave, or put the phone down | `card-server/party.mjs` |
| A big screen with phones as controllers, and a QR code | `card-server/party.mjs`, `plain` in `play.js`, and `qr.js`, which works for any short address |
| A stick and a button on the phone, keys for two, gamepads | The part "Controls" in `site/party/play.js` |
| 3D | `kit.js` (modelling), `light.js`, `stage.js`, `guests.js` (movement) and `three.js` in `site/party/` |
| Something acted out on a table, step by step | `play.js`: the rules say what happened as a list, and the page acts it out one by one |
| A game of the day | `dailySet` in `party.js`: the date is the seed |
| Something new every night | [nightly.md](nightly.md) |
| Going on with an unfinished game | `keep` and `goOn` in `party.js` |

**Also shared by every game:** the name box with its dice and the names of computers (`nameBox()` and `robot()` in `names.js`), and a switch for pop-up messages (`popups()` in `tips.js`). Sam finds many messages during a game annoying, so give a new game the switch from the start. See [look.md](look.md).

## How to build it

1. **Rules first, with no page code,** as plain data that can be saved and sent. Luck comes from a seed kept in the game. Then the page, the computers, the server and the tests all use one file, and any game can be repeated.
2. **Computers next, before drawing.** They find unfair seats and powers, and dead ends. The party game played 11,799 whole games before it had a page.
3. **The page keeps two states:** what is true, and what is shown so far. Events are acted out one after another, and only then is the next question asked.
4. **Online last,** with the same `Host` as on the page.
5. **Measure the cost of a picture from the first day.** One lamp, still shadows drawn once, round spots under whatever moves, and about 50 pictures a second when moving and 24 when waiting. Aim for under 9 ms on the PC and 6 on the phone, which didn't get warm at that.

## Fairness

- **Going through players in order favours the first seat** when two want the same thing. Change the order each step (`turns()` in `motion.js`), or let the nearest win.
- **100 games aren't enough.** One seat won 15% in place of 25%, and with 1,500 games it was 24.5%. Around 25%, 100 games can be off by 9 points either way, 1,500 by about 2.
- **Search for values where reasoning fails.** More shots from the popcorn machine gave fewer hits. `balance-party.mjs tune` tries values until the result is right.
- **Computers that are fair to each other say nothing about people.** Also measure how often a better player beats a worse one.
- **Ask if a goal can always be reached.** A crown could lie where nobody could go for three rounds.

## Mistakes worth not repeating

Each of these really happened.

- **Two things with one name.** A property replaced a method (`look`), and a class for a layer stretched a face over the screen (`big`). Search for a name before using it.
- **Measuring a panel that is still sliding in** gives the wrong place. `offsetTop` ignores the movement, `getBoundingClientRect()` doesn't.
- **An old measurement told again and again.** The server repeated "your buttons came late" to someone who pressed nothing, and the page crept half a second ahead. Tell a measurement once.
- **A message a page sends by itself isn't a person.** It must not count as "I'm back".
- **A phone held sideways needs its own layout:** questions beside the board, not over it.
- **Counting and grammar:** "1 steps left". Write "Steps left: 1", which is right for every number in every language.
- **`deploy.sh` has no options.** Any call puts the site live, whatever is written after it.

## The files a new game needs

A board game goes in an existing folder: see [board-games.md](board-games.md). A new folder also needs these:

| Where | What |
| --- | --- |
| `site/<folder>/index.html` | Its page, with the open lobby |
| `site/index.html` | A folder on the homepage, with pictures |
| `site/assets/words.js` | Chinese and Japanese for both of those |
| `card-server/<folder>.mjs` | Online rooms, built on `rooms.mjs` |
| `card-server/server.mjs` | Its `/…/ws` address, its file for saved rooms, and saving on exit |
| `deploy/Caddyfile` | Passing that address to the room server |
| `deploy/cards.service` | Where the rooms are saved |
| `scripts/deploy.sh` | Copying its `rules.js`, `computer.js` and every file they import to the server. Without this it works on the PC but not live: `npm test` checks the list |
| `tests/check-open.mjs` | Its page, and its room server |
| `tests/check-<game>.mjs`, `tests/all.sh`, `tests/affected.mjs` | Its own tests, and which files ask for them |
| `tests/check-languages.mjs`, `tests/check-sounds.mjs` | Its pages, and the new number of sounds |
| `tests/check-tabs.mjs` | If it has tabs to related games |
| `card-server/test/text.test.mjs` | That every name and text exists in all three languages |
| `README.md` and `docs/` | The list of games, the test command, a credit if it is a fan version, and a page of its own |

## When it is finished

1. `npm test` in `card-server/`, on its own.
2. `bash tests/all.sh changed`: the game's own tests, and only those of other games that the change can reach.
3. Screenshots at 1366×768, 393×760, 360×640 and 800×360, and look at them.
4. Deploy, then `bash tests/all.sh changed https://sams-games.duckdns.org`. Push after that, as it compares with the last push.
5. A page in `docs/`, the README with a credit if it is a fan version, `progress.md` and the handoff.
