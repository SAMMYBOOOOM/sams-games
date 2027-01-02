# Testing

    node tests/check-live.mjs

It needs Node 22 or newer and Edge or Chrome, with no packages to install. Set `BROWSER_PATH` if the browser isn't found.

It checks the certificate, the HTTP to HTTPS redirect, the homepage, the manual and the licence. Then it opens every game linked from the homepage in a headless browser and checks that:

- nothing fails to load and there are no script errors
- a board is drawn
- day mode redraws it on a lighter background, and the page fits a phone screen
- a click, drag or key press makes a move, and Undo reverses it
- New game starts a different puzzle

It does not check that a puzzle can be solved to the end, or how the games feel on a phone.

Run it a second time as a phone, using taps, holds, drags and the on-screen keypads:

    node tests/check-live.mjs --touch

This also checks, on a screen with a phone's fractional pixel ratio, that Mines flags around a number, that sliding a zoomed Mines board plays nothing, that pinching zooms the board, and that dragging in Guess leaves no marks.

Test the card game. The first command checks the rules and rooms. The second plays a whole match in several browser pages at once, either on your PC or on the live site:

    cd card-server && npm test
    node tests/check-cards.mjs
    node tests/check-cards.mjs https://sams-games.duckdns.org --players=6
    node tests/check-cards.mjs --game=deep

It starts with one person against three computers, with a name from the dice. One player in that test has movement on, sped up ten times. It fails if a table that was acted out ever differs from the real one.

Test the board games against the computer, with two on one device, and online, and the open lobby. `ONLY=endless`, `ONLY=new`, `ONLY=chess`, `ONLY=more` or `ONLY=extras` runs part of it, which is easier on the PC:

    node tests/check-boards.mjs
    node tests/check-boards.mjs https://sams-games.duckdns.org

Test the poker games, with the computer and online. `ONLY=computer`, `ONLY=online`, `ONLY=safe` (Safecrackers) or `ONLY=last` (Last Card) runs a part, which is easier on the PC:

    node tests/check-poker.mjs
    node tests/check-poker.mjs https://sams-games.duckdns.org

Play Sea Battle and its variations on one phone, against the computer and online. It also checks that no page is ever sent the other player's ships:

    node tests/check-sea.mjs
    node tests/check-sea.mjs https://sams-games.duckdns.org

Play The 2 A.M. Ghost on a phone, on a PC as the ghost, tonight's case, every strange event, and online with an accomplice. It also checks that no page is ever sent the answers. `ONLY=menus`, `daily`, `investigator`, `ghost`, `events` or `online` runs a part, and they can run side by side. `events` only works locally:

    node tests/check-ghost.mjs
    node tests/check-ghost.mjs https://sams-games.duckdns.org

Play Sit. Stay. Hide. with real touches: sliding, pinching and every clumsy touch must cost nothing. Then whole pictures, a race, hide and seek with the computer and with one phone, and all three ways online. `mouse` zooms and drags with a real wheel after finding some, and compares the picture with the same moment painted on a clean sheet. `behind` checks that nothing in front of a half-hidden one is painted over. `ONLY=menus`, `touch`, `mouse`, `behind`, `classic`, `race`, `seek`, `pass` or `online` runs a part, and two can run side by side:

    node tests/check-schnauzer.mjs
    node tests/check-schnauzer.mjs https://sams-games.duckdns.org
    ONLY=speed node tests/check-schnauzer.mjs               # on its own: how smooth it is on a slow phone

After changing a card, how well they hide or the computers, see who wins. The three can run side by side, and take a few seconds:

    node scripts/balance-schnauzer.mjs race 360
    node scripts/balance-schnauzer.mjs people 150
    node scripts/balance-schnauzer.mjs seek 60

See new drawings on one sheet:

    node scripts/look-schnauzer.mjs OUT.png pictures bedroom:5:normal laundry:7:hard:book

Play The House Always Moves: the menus, the board at four sizes, every minigame with a finger, the end of a party in every mode, and online with someone who loses the connection, someone who joins in the middle, and a big screen with two phones. `ONLY=menus`, `board`, `sizes`, `two`, `minis1` to `minis3`, `ends` to `ends3`, `daily`, `online` or `screen` runs a part. It makes the waiting shorter, or a party would take ten minutes:

    node tests/check-party.mjs
    node tests/check-party.mjs https://sams-games.duckdns.org
    ONLY=speed node tests/check-party.mjs                   # on its own: how long a picture takes

After changing a rule, a minigame or the computers, see who wins, and how long it takes:

    node scripts/balance-party.mjs minis 100 jam,crackers
    node scripts/balance-party.mjs board 1000 fair          # or skill, or modes
    node scripts/balance-party.mjs tune 200 popcorn         # looks for fair values

Play Rent Is Due: the menus, every question of all seven ways to play at four sizes, whole games by clicking to the table at the end, two on one device, online, and a big screen with two phones. Also the Party games page and the old links to `/party/`. `ONLY=menus`, `folder`, `pc`, `phone`, `small`, `wide`, `play1` to `play3`, `two`, `online` or `screen` runs a part, and `--shots=FOLDER` keeps a picture of each question:

    node tests/check-rent.mjs
    node tests/check-rent.mjs https://sams-games.duckdns.org
    ONLY=speed node tests/check-rent.mjs                    # on its own: how long a picture takes

After changing a rule or the computers, see who wins, and how long it takes:

    node scripts/balance-rent.mjs classic 300 skill         # or fair, or size; all for every way to play

Play Rowdy Blocks with the keyboard, with the keys on a phone's screen, two on one keyboard, and online. `ONLY=menus`, `keys`, `phone`, `modes` or `online` runs a part. They don't need each other, so they can run side by side:

    node tests/check-arcade.mjs
    node tests/check-arcade.mjs https://sams-games.duckdns.org

Play Hold Till Dawn with keys and a mouse, with thumbs on three sizes of phone, two on one PC, along the road, and online with someone who finds the game in the arcade's list and joins in the middle. `looks` draws everything there is in every place, and checks that a new weapon doesn't change what someone is holding. `ONLY=menus`, `looks`, `keys`, `phone`, `same`, `road` or `online` runs a part, or several with commas:

    node tests/check-dawn.mjs
    node tests/check-dawn.mjs https://sams-games.duckdns.org

After changing a weapon, an enemy or a wave, see how far crews of computers get. It takes a way to play, a level, the size of the crew and how many games:

    node scripts/balance-dawn.mjs night normal 4 6
    for f in 0 2 4 6 8 10; do node scripts/balance-dawn.mjs night hard 4 2 $f & done; wait    # 12 nights side by side

After changing a power in Rowdy Blocks, see how often each one wins. It plays for as many seconds as you say:

    node scripts/balance-rowdy.mjs medium 60

Check that switching between tabs never shows an empty page. Run it on its own, as a busy browser may skip loading pages ahead:

    node tests/check-tabs.mjs
    node tests/check-tabs.mjs https://sams-games.duckdns.org

Check the sounds: that each one makes a noise, that the games play the right ones, and that the switch covers the whole site. It can't tell whether they sound nice. Run it on its own:

    node tests/check-sounds.mjs
    node tests/check-sounds.mjs https://sams-games.duckdns.org

Check that no English is left on any page, menu or settings box in the other languages:

    node tests/check-languages.mjs

`ONLY=site` checks only the pages outside the puzzles and the arcade, `ONLY=arcade` only the arcade page and Rowdy Blocks, and `ONLY=dawn` only Hold Till Dawn.

## Which tests a change needs

    bash tests/all.sh changed                                      # what the changes since the last push can reach
    bash tests/all.sh changed https://sams-games.duckdns.org       # the same on the live site, after deploying and before pushing
    node tests/check-open.mjs                                      # every game opens and its room server answers, 10 to 20 seconds

Testing every game after every change isn't needed. Each game keeps to its own folder, so a change in one can't reach another. `tests/affected.mjs` has the whole list:

| Changed | Tests |
| --- | --- |
| One game's folder in `site/`, or its file in `card-server/` | That game, the languages, and the sounds |
| `rooms.mjs`, `game.mjs`, `server.mjs`, the Caddyfile or `deploy.sh` | One online part of every game |
| `site/assets/` except the two below, or the test tools | Everything |
| `site/assets/words.js`, `site/assets/sound.js` | The languages, or the sounds |
| `docs/`, the README, scripts for measuring or drawing | Nothing |
| A file it doesn't know | Everything |

`check-open.mjs` always runs too. A mistake in one game's server file stops the room server for every online game, and that takes seconds to see. For the same reason `npm test` checks that every shared file the server needs is in the upload list. Run everything when a shared file changes, or if a browser update makes you doubt it.

## Everything at once

Two lanes side by side, then the two that must run alone. In Git Bash:

    bash tests/all.sh                                       # this folder, about 7 minutes
    bash tests/all.sh https://sams-games.duckdns.org        # the live site, with the puzzles too
    ONLY_SUITES="schnauzer languages" bash tests/all.sh     # only some, by the start of their names

It shows each suite's exit code, so one that was cut off doesn't look like a pass, and says where the details are. Don't run `npm test` beside it, or deploy while it runs on the live site. On this folder the two "Manual" lines of `languages-site` always fail, because the manual is only in the built site. Put a new suite, or a new part of one, in `tests/all.sh` too.

On the live site some online parts can fail this way, as two did on 1 January, because the server lets one address make or join only 30 rooms a minute. Wait a minute, and run each of those again on its own.

## Options

- Only some games: `ONLY=net,mines node tests/check-live.mjs`. All 40 with `--touch` sometimes need more than the 100 seconds the test allows, and it then says "gave up". Two halves side by side took 12 and 23 seconds
- A local build: `node tests/check-live.mjs ~/site`
- Another site: `node tests/check-live.mjs https://example.org`
- Through an SSH tunnel, when port 443 can't be reached from outside:

      ssh -N -L 8443:127.0.0.1:443 -i ~/.ssh/sam-games.key ubuntu@sams-games.duckdns.org
      node tests/check-live.mjs --via=127.0.0.1:8443

## When a test fails

1. Run that suite again on its own, two or three times. Give it time to finish, and look at its exit code: a suite that was cut off shows no failures either.
2. If it still fails now and then, don't just blame a busy PC. Find the line that failed and work out what it was waiting for. Print the real values before changing anything.
3. Compare with the previous commit if the cause isn't clear.
4. Fix the cause, in the game or in the test. Don't loosen what is checked.
5. For an online part, look at what the page itself says before anything else. "Too many tries" stood on the page while the PC and the connection were being measured.
6. If a different thing fails each time, ask for the same thing many times in a small script and count the answers. That showed why one random picture was "missing" on the live site on 1 January: the test opened 80 connections in the same moment, and about 1 in 300 never connected. With 6, as a browser has, all 960 did.

If many suites say "gave up", see how fast the PC is before looking for faults. The line below takes about 190 ms on our PC. On 1 January it took 1,700 for a while: the processor had dropped to about a quarter of its base speed. Measured the same day, that happens when every core is busy, and it ends when they aren't. We don't know why it drops so far. So `npm test` runs only 4 files at once, which takes no longer, and never beside the browser suites. `PATIENCE=3` before a browser suite gives it three times as long to finish. What it checks stays the same.

    node -e 'for (let r = 0; r < 3; r++) { const t = performance.now(); let x = 0.1; for (let i = 0; i < 3e8; i++) x += 1e-9; console.log(Math.round(performance.now() - t), "ms", x > 0) }'

Known causes:

| What you see | Why |
| --- | --- |
| "The page did not load" or "could not join", live only | A lost connection. On 1 January 2027, 1 of 150 and 4 of 75 game connections from our PC never opened, while all 300 made on the server did. `client.js` now tries again after 4 seconds |
| Two "Manual" lines fail in `check-languages.mjs site` | Expected: the manual is only in the built site |
| A sound measures as silent, noted in the output | **Not explained.** It happened a few times, mostly on a busy PC, and couldn't be repeated on purpose. The test tries once more |
| No frames for up to 2 seconds at the start of Rowdy Blocks | The browser's graphics are starting. Players have the countdown then. `soon()` in `check-arcade.mjs` waits for it |
| "With a finger, a wild asks for a colour" failed in `check-poker.mjs` | No wild came up in 100 seconds, in 2 of 3 games measured on the live site. It now deals again until the first hand has one: 35 of 35 games finished |
| `check-poker.mjs` gives up after 150 seconds with `ONLY=last` | **Probably** a long online round. Three took 10, 36 and 68 seconds, and a few go over 100 |
| `reading 'state'` in `check-boards.mjs` with `ONLY=more` | **Probably** a busy PC: making the puzzles has a time limit, and a game was left with none. It happened once beside another suite, and passed alone and live |
| The game on the page stands still, and nothing has failed | The test browser stops drawing a window that has been behind for a while: on 1 January it drew 0 pictures in half a second, and went on after `Page.bringToFront`. `document.hidden` still says false. Bring the page to the front while waiting, as `waitFor` in `check-party.mjs` does |
| A test with two pages stops for good at a touch, after about 30 seconds | The browser marks the page behind as hidden and stops giving it touches. An empty page does the same. `Emulation.setFocusEmulationEnabled` prevents it, as in `check-schnauzer.mjs` |
| "the game can be played to the end" failed in `check-ghost.mjs`, live only | A game alone took 39 to 83 seconds in 17 live games, all finished, and the test allowed 70. It now allows 120 |
| "shogi puzzles" failed in `npm test` after 25 seconds | A slow processor: the search stops after 25 seconds. With every core busy the PC drops to about 28% of its base speed, and then too few puzzles are found. At full speed they take 1 to 5 seconds. `npm test` now runs 4 files at once. The same goes for the chess and xiangqi puzzles and "the night's work" |
| "its lobby connects once it is shown" failed in `check-tabs.mjs`, live only | **Not explained.** Once in 9 runs on 1 January. 60 of 60 connections made the same way opened in under 0.2 seconds. The test now prints what the lobby showed |
| "a tap builds" failed in `check-dawn.mjs` on 1 January | A real fault. A tap had to be shorter than 260 ms by the page's own clock, and a page that is busy drawing hears of it late: 42 of 42 taps did nothing in a browser without a graphics card. Now the finger's own time counts, and it may be longer |
| Online parts fail on the live site, such as "a code typed at the other game still works" or "one tap from there goes straight into the game" | The server lets one address make or join 30 rooms a minute, and then says "Too many tries". Every test page comes from our one address, so suites run one after the other reach it. Wait a minute and run that suite alone |
| "the page's copy is the same" failed in `npm test` | The test compared the page with the server at the same moment, but the page shows enemies 0.3 seconds late on purpose, and a runner covers 1.5 squares in that time. It now compares with where they were then |
| "the hand score agrees" failed in `npm test` | The test drew cards with doubles, and very rarely too few were left. It now draws seven different ones |
| "a click builds" failed in `check-dawn.mjs` | **Not proven.** Once, and then never in 30 tries. A computer teammate may have taken the square first. The test looks again before each of up to three clicks, and prints why one built nothing |
| A tab isn't loaded ahead | The browser may skip it when busy, and always does while a test tool is attached (`away()` in `browser.mjs` lets go) |

## Writing a test that doesn't fail by chance

Most of the false failures on 1 January came from these:

- **Wait for the result, not for a time.** Use `waitFor`, with longer than the slowest normal case, such as one connection retry.
- **Measure before choosing a limit.** A simulation showed that a quarter of quick Last Card rounds take over 100 seconds with effects on. Use short rules for a test that must finish a round.
- **Things move between looking and tapping.** A computer player can take the chip you aimed at, and new cards drop in from above. Wait until it is still, look again, and retry a few times.
- **Don't wait for luck.** If a test needs a certain card, deal again until it is there.
- **Work with a time limit finds less on a busy PC,** such as making puzzles. Give it plenty: it stops as soon as it has enough.
- **Look at screenshots too.** Every Sea Battle test passed while rows with marks were taller than empty ones.
