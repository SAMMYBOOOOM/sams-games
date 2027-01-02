# Hold Till Dawn

`/arcade/dawn/` is a fan game in the spirit of BoxHead: up to four people hold a generator against crowds of the dead, and build between the waves. Sam approved the plan and the name on 1 January 2027, asked for it not to look childish, and wanted as much variety as possible so that it doesn't get repetitive. It is made for PCs first, with sticks on the screen for phones.

## Ways to play

The arcade page has one card for the game, and its own page has a picture tab for each way to play (Sam asked for this on 1 January, as with Tic-Tac-Toe). `?play=night`, `endless`, `road`, `challenge`, `online`, `same`, `medals` or `guide` opens one.

| Tab | What |
| --- | --- |
| One night | Ten waves, from 8 pm to sunrise, with bosses at midnight and before dawn. It can go on afterwards |
| Endless | The sun never comes up |
| Road to Dawn | The roguelite mode, an idea from Vermintide 2's Chaos Wastes: three districts of a city, choosing the way on a map. Fights with six kinds of goal, cursed fights, a black market, shrines, campfires, unknown stops and a boss. Relics and curses last the whole run |
| Challenges: daily | Six waves on one of tonight's maps. The same place, waves and bad rules for everyone |
| Challenges: weekly | Eight waves with three strange rules, new every Monday |
| Medals and hats | 20 medals, 11 of them with a hat to wear. They stay on the device. Friends online see the hat |
| Guide | Everything in the game, and which change leads to which final form |

All of them can be played alone, with computers, by two people on one PC, or online. Results, keys and the daily and weekly bests are kept in the browser.

## What is in it

24 weapons, 14 of them with a final form, 12 changes to them, 21 things to build, 26 enemies with 8 traits, 8 bosses, 8 roles with a skill each, 36 upgrades, 14 relics, 25 rules that change an hour (21 bad or odd, 4 good), 15 random events, 11 kinds of wave, 4 jobs in the middle of a wave, 8 kinds of place, and as many maps as the server draws.

- **Kills in a row** fill a bar, and each time it is full the whole crew gets a new weapon. **It never changes what someone is holding:** Sam found that annoying. It goes into an empty place and glows there, and the message says which key it is on. With no empty place it waits in the rack. G goes back to the weapon before.
- **Final forms:** a weapon with its own matching change and any other one can take its final form, from the fourth hour. It comes as a golden upgrade card.
- **Pop-up messages** have three steps: all with explanations, only the big ones in a line each (the default, as Sam found them a bit annoying), or off. The button is at the top of the game, and the choice also in the pause menu and under "Keys and controls". `BRIEF` in `dawn.js` lists what counts as big.
- **Scrap** pays for building and mending. Whoever picks it up, everyone gets the same.
- **The generator** powers the lamps, turrets and other machines. If it breaks, it is dark until someone starts it again.
- **Things work together:** wet enemies take double from lightning, frozen ones shatter in a blast, oil burns, trains run over everyone, and enemies can be knocked off a roof.
- **At no health** people sink to their knees and fall, then hold themselves up on one arm. They crawl, aim, wave for help and weaken as time runs out, and rise as a friend helps (`fallen()` in `art.js`; Sam found the old one, a figure lying still, weird). They can still shoot. A friend beside them gets them up, and the dead come back after the wave.
- **Starting early** gives everyone up to 12 scrap. The Ready button shows how much.
- **Places with something of their own:** the rides at the funfair throw enemies off for 10 scrap, and in the graveyard some of them come out of the ground.
- **A stray dog** may turn up. It can't be hurt, bites what comes close and fetches scrap.
- **Crowds:** up to 300 enemies at once. They come through the gates over time, not in one moment.
- **Blood is dark ink,** as Sam agreed.

## Parts

| File in `site/arcade/dawn/` | What it does |
| --- | --- |
| `data.js` | Every weapon, enemy, thing to build, upgrade and rule, as tables of numbers |
| `maps.js` | Draws maps from a number, checks that they can be played, and works out the day's challenges |
| `rules.js` | The whole game, for the page, the computers, the server and the map maker |
| `computer.js` | The computer teammates |
| `pack.js` | Packs the game into small messages for online play |
| `stage.js`, `art.js` | Draw it. Every picture is made in code |
| `hand.js` | Keys, mouse and the sticks on the screen |
| `dawn.js`, `words.js` | Menus, the game on the page and online rooms, and the wording in every language |
| `starter.json` | 24 maps for before the first night, and for a PC |
| `card-server/dawn.mjs`, `forge.mjs` | Online rooms, and the nightly maps |

## Online

Up to 4 people, and computers can fill the other places. The server runs the whole game, 20 steps a second, and sends the pages what they need about 10 times a second. Each page moves its own player at once and shows its own bullets at once. The server checks that the player could have got there, and decides every hit.

- **Joining in the middle:** someone who joins takes over a computer's place. In a public room that is from the list, in a private one with the code. The host can lock either kind.
- **Leaving:** a computer takes over, also for someone offline for 4 seconds or sending nothing for 45.
- At most 6 games at once. On 1 January 2027 the live server, with four computers in each game and about 50 enemies, used 6% of its processor for one game, 15% for four and 30% for ten. With about 140 enemies in every game it was 19% for two, 59% for five and 78% for ten. Oracle allows 25% for long, and every other game shares it. Messages were still on time in all of these, apart from single ones up to 0.4 seconds late.
- A game with nobody in it ends after 2 minutes. Games are saved, so restarting the server doesn't end them.

## New maps every night

Sam asked for this partly so that Oracle doesn't count the server as idle. `forge.timer` starts `forge.service` just after 2 am US Central time, and it waits until the painter and the puzzles are done: Oracle holds the machine at 25%, so jobs at the same time would only slow each other down.

For an hour it draws maps, and crews of four computers play a wave of 4 on each, and a wave of 7 on the promising ones. On the live server a trial run of 6 minutes got through 54 maps and used 111 MB. Good maps give close fights that can be won, with enemies about and the crew moving around. It keeps 3 for each place, choosing ones whose walls are in different places, and gives each 1 to 3 stars for how hard the crews found it. Then it writes `/var/lib/streets/tonight.json`, which the page and the room server read. While anyone plays online it stops and waits, for 2 hours at most.

If the file is missing, the starter maps are used and the challenges come from the date, so they are still the same for everyone. To make new starter maps (4 minutes on a PC): `node card-server/forge.mjs starter`.

## Speed

Measured on 1 January 2027 in Edge: about 71 to 83 pictures a second on a PC at 1920×1080 with about 170 enemies, and 76 to 101 at phone size with the processor slowed to a quarter and 151 to 231 enemies. When a device can't keep up, the page lowers the detail by itself. **Not tried on a real phone yet.**

## How enemies find their way

Each square knows how far it is from the nearest person or the generator, and an enemy heads for the next square down (`field` and `slide()` in `rules.js`). Sam saw some get stuck at edges. Measured on 1 January with four computers on 18 maps, by looking for enemies that want to move but don't for 2.5 seconds: 1,894 seconds in all before, 21 after. What was wrong:

- Big enemies walked with a narrower body than the one they were pushed with, so a push could wedge them into a wall. Both are the same now (`girth()`).
- One that was pushed a little into a corner had every step refused. Now only steps further in are refused, and a caught corner slips round.
- Some that keep their distance walked into the wall behind them. Now they look for a free way back, or circle.
- Some stopped just out of reach of the generator.

As a last resort, one that hasn't moved for 2.5 seconds goes to the middle of its square, and after three tries it comes in again by a gate. In the old version 2 of 12 endless test games stayed in one wave until the test ended. In 24 with the new one, none did. `npm test` checks that nobody gets stuck. To look for more, which takes about half a minute and can be for one place only:

    for f in 0 4 8 12; do node scripts/stuck-dawn.mjs $f 4 & done; wait
    node scripts/stuck-dawn.mjs 0 4 roofs

## Changing things

- **A weapon, enemy, upgrade or rule:** add it to its table in `data.js`, its words to all three languages in `words.js`, and its picture to `art.js` (`SHAPES` for weapons, `FOE_LOOKS` for enemies, `MARKS` for icons). Something that works in a new way also needs code in `rules.js`. `npm test` says if a name is missing.
- **How hard it is:** `LEVELS` in `data.js`, and `scaleOf()` and `startWave()` in `rules.js`. Then run `node scripts/balance-dawn.mjs`. On 1 January a crew of four computers won 12 of 12 nights on Normal, 8 on Hard and 1 on Nightmare. Two won 11 of 12 on Normal and one alone 6. Endless on Normal mostly ended between hours 14 and 21, and on Hard between 5 and 15. `late` in `LEVELS` and `on` in `scaleOf()` are there because final forms make a crew much stronger.
- **A final form:** give it `tier: 9`, `from` and `needs` in `WEAPONS`. The cards, the guide and the computers find it from there.
- **A medal:** add it to `MEDALS` and `words.js`, its icon to `MARKS` as `m_` and its name, and call `medal()` in `dawn.js`. A new hat also needs `HATS` and a drawing in `hat2()`.
- **After changing how maps are drawn,** make new starter maps.
