# What has been done so far

As of 1 January 2027. This is the overview; each part has its own page in this folder.

## Where things stand

- **Live:** https://sams-games.duckdns.org has everything below.
- **Waiting:** moving to Cloudflare has been planned, but nothing has been built.

## What the site has

| Part | What is in it | More |
| --- | --- | --- |
| Puzzles | 40 games by Simon Tatham, with previews, touch controls and a night mode | [look.md](look.md) |
| Card room | Bluffing games for 2 to 6, online or with computers at three levels: a classic one with four themes, and Letters from the Deep | [card-game.md](card-game.md) |
| Board games | Chess, xiangqi, shogi, banqi, and three kinds of Tic-Tac-Toe (Endless, Ultimate, Matryoshka), and Sea Battle (a fan version of Battleship) with Salvo and Ship Powers, with clocks, undo and hints | [board-games.md](board-games.md) |
| Poker games | Big 2, Dou Dizhu, Safecrackers, and Last Card (a fan version of UNO) | [poker-games.md](poker-games.md) |
| Sit. Stay. Hide. | Find the Schnauzers hidden in a picture, in colour or as a colouring book. Classic, a picture of the day, a race with tricks, hide and seek, or together. 24 new pictures every night | [schnauzer.md](schnauzer.md) |
| The House Always Moves | A 3D party board game for 1 to 8 in the spirit of Super Mario Party: 5 boards that keep changing, 31 minigames, 16 allies, 26 items and 25 events. Everyone for themselves, teams, against the Host, only minigames, or tonight's party. Alone, two on one keyboard, online, or phones as controllers for a big screen | [party.md](party.md) |
| Rent Is Due | A 3D fan game based on Monopoly for 1 to 8, in seven ways: Classic, Big Town, Sticky Fingers, Tower Race, Quick Deal, No Mercy, and our own The Landlord Is a Duck. Five places with their own boards, by day, evening and night. Computers, one shared device, online, or a big screen with phones | [rent.md](rent.md) |
| The 2 A.M. Ghost | A fan version of Mysterium for 1 to 7: read a silent ghost's pictures. Three ways to play, a new case each day, and about 320 new pictures every night | [ghost.md](ghost.md) |
| Arcade | Rowdy Blocks, a real-time fan game based on Tetris, with 26 powers and 11 events: alone, against computers or eight bosses, two on one keyboard, or 2 to 6 online | [arcade.md](arcade.md) |
| Hold Till Dawn | A fan game in the spirit of BoxHead for 1 to 4: hold out until dawn, and build between the waves. 24 weapons, 14 final forms, 34 enemies and bosses, 21 things to build, 8 kinds of place, and medals with hats. One night, endless, a roguelite road, daily and weekly challenges, computers, two on one PC, or online, where people can join in the middle | [dawn.md](dawn.md) |
| Daily puzzles | The server searches for new checkmate problems each night, in 1 to 4 moves, giving people a reason to come back | [nightly.md](nightly.md) |
| Game review | After an online game, the server finds each player's biggest mistakes overnight | [nightly.md](nightly.md) |
| Open lobby | Hosts can make a room public, so anyone can join without a code | [open-lobby.md](open-lobby.md) |
| Languages | English, Traditional Chinese and Japanese everywhere | [look.md](look.md) |
| Sounds | Made in the browser for every game except the puzzles, with real barks in Sit. Stay. Hide., with one switch for the whole site | [look.md](look.md) |

Fan versions of published games have their own names, pictures and wording, and a credit in the README.

## Why the server works at 2 am

Oracle can reclaim a free server that sits idle. For ours, idle means under 20% processor use at the 95th percentile over 7 days, together with low network use. People playing hardly use the processor at all, so the work at night does two jobs: it makes something new for every morning, and it keeps the server busy. It starts every day at 2 am US Central time, when few people play, at the lowest priority.

| Measured on 1 January 2027 | Processor in use |
| --- | --- |
| Daytime | 1 to 2% |
| During the nightly work | About 24% by our own programs. Another 28% was time the machine waited for Oracle |

- **Oracle holds the machine at 25%.** One busy program and two gave the same 25%, and with two each did only 38% as much. So the night's jobs run one after the other, never together.
- The rule needs about 72 busy minutes a day. The pictures for The 2 A.M. Ghost take about an hour and a half, the puzzles half an hour, the maps for Hold Till Dawn an hour after that, and the pictures for Sit. Stay. Hide. 40 minutes.
- 24% is not far above 20%, and it isn't known whether Oracle counts the waiting time. **Check it:** on the instance's page in the Oracle website, look at **CPU utilization** under **Metrics** after a week.
- That measurement was 10 minutes into the work, on one night. There is no full week of figures yet.
- If Oracle sends a warning email, raise the hours as [server.md](server.md) says, or move to another host.

## Lessons

How to go about the next change, and what is worth improving, is in [developing.md](developing.md), and notes for a new game in [new-game.md](new-game.md).

- **Look behind a failing test.** One that seemed to be about tabs showed that a lost connection left players on "Connecting…" with no time limit. Steps and known causes are in [testing.md](testing.md).
- **Grids:** rows of `1fr` grow with what is in them. For equal squares use `minmax(0, 1fr)`.
- **Hidden information:** the server must leave out what a player may not know, not only the page. Test what is sent, as the Sea Battle tests do.
- **Names that clash:** the room server once sent a turn `limit` that replaced Safecrackers' own alarm `limit`, and online games drew 30,000 alarms. A test now checks every poker game for this.
- **Held keys:** count the time from the press itself. A stall just before a key press was once counted as holding it, and the piece flew to the wall.
- **Fairness can be measured.** Thousands of rounds between computers showed one power winning 88% of the time, which nobody would have guessed from its description.
- **Look at the screen, not only the test results.** Every phone test passed while the sideways board was too small to play on.
- **A cache needs a limit.** Finished dogs were all remembered, which just fitted until new poses and clothes made five times as many. Then the night's picture run ran out of memory on the server, though every test on the PC passed. How to see this on the PC in a minute is in [nightly.md](nightly.md).
- **A canvas remembers its settings.** In Sit. Stay. Hide. the fading confetti left the brush see-through, so after the first find the picture was dim and left trails. Every test passed, and the screenshots showed it, but nobody noticed until Sam did. Set what a frame needs at its start, and compare a played picture with a clean one.
- **Browser tests** are heavy. Run at most two at once, and the unit tests on their own.
