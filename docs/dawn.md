# Hold Till Dawn

`/arcade/dawn/` is a fan game in the spirit of BoxHead: up to four people hold a generator against crowds of the dead, and build between the waves. Sam approved the plan and the name on 1 January 2027, asked for it not to look childish, and wanted as much variety as possible so that it doesn't get repetitive. It is made for PCs first, with sticks on the screen for phones.

## Ways to play

| Where | What |
| --- | --- |
| One night | Ten waves, from 8 pm to sunrise, with bosses at midnight and before dawn. It can go on afterwards |
| Endless | The sun never comes up |
| Road to Dawn | The roguelite mode, an idea from Vermintide 2's Chaos Wastes: three districts of a city, choosing the way on a map. Fights with six kinds of goal, cursed fights, a black market, shrines, campfires, unknown stops and a boss. Relics and curses last the whole run |
| Daily challenge | Six waves on one of tonight's maps. The same place, waves and bad rules for everyone |
| Weekly challenge | Eight waves with three strange rules, new every Monday |

All of them can be played alone, with computers, by two people on one PC, or online. Results, keys and the daily and weekly bests are kept in the browser.

## What is in it

24 weapons, 12 changes to them, 16 things to build, 22 enemies with 8 traits, 6 bosses, 8 roles with a skill each, 36 upgrades, 14 relics, 25 rules that change an hour (21 bad or odd, 4 good), 12 random events, 9 kinds of wave, 4 jobs in the middle of a wave, 6 kinds of place, and as many maps as the server draws.

- **Kills in a row** fill a bar, and each time it is full the whole crew gets a new weapon.
- **Scrap** pays for building and mending. Whoever picks it up, everyone gets the same.
- **The generator** powers the lamps, turrets and other machines. If it breaks, it is dark until someone starts it again.
- **Things work together:** wet enemies take double from lightning, frozen ones shatter in a blast, oil burns, trains run over everyone, and enemies can be knocked off a roof.
- **At no health** people go down but can still shoot. A friend beside them gets them up, and the dead come back after the wave.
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
| `starter.json` | 18 maps for before the first night, and for a PC |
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

## Changing things

- **A weapon, enemy, upgrade or rule:** add it to its table in `data.js`, its words to all three languages in `words.js`, and its picture to `art.js` (`SHAPES` for weapons, `FOE_LOOKS` for enemies, `MARKS` for icons). Something that works in a new way also needs code in `rules.js`. `npm test` says if a name is missing.
- **How hard it is:** `LEVELS` in `data.js`, and `scaleOf()` and `startWave()` in `rules.js`. Then run `node scripts/balance-dawn.mjs`. On 1 January a crew of four computers won 6 of 6 nights on Calm and on Normal, 3 of 6 on Hard and none of 6 on Nightmare.
- **After changing how maps are drawn,** make new starter maps.
