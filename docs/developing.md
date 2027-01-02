# Making the next change

What would have saved time so far. Testing has its own page: [testing.md](testing.md).

## Order of work

1. **Agree on the plan first** for anything big: the name, the look, PC or phone first, and which ways to play. For Rowdy Blocks these answers changed a lot of the work.
2. **Rules before pictures.** Write `rules.js` with no page code in it, so the page, the computer players and the server all use the same file. Test it with `npm test`, which is quick.
3. **Let computers play each other** before drawing anything, if the game has powers or different sides. It shows unfair parts early, when they are cheap to change.
4. **Then the page**, with all three languages from the start.
5. **Show Sam new drawings early,** as one sheet, before building on them. In Sit. Stay. Hide. Sam marked six of the first dogs as wrong. Then **look at screenshots** yourself at these sizes: PC 1366×768, and phones 393×760, 360×640 and sideways 800×360. Tests passed while the sideways board was far too small to play on.
6. **Compare with the version before.** New content can make a game much easier, harder or slower without any test failing. Put the last commit in a folder of its own, and run the same script on both at the same time. On 1 January new weapons and other content took computer crews on Nightmare from 0 of 6 nights won to 10 of 12, and a game that looked slow turned out to be a slow PC, because the old version was just as slow:

       git archive HEAD site card-server scripts | tar -x -C SOME_EMPTY_FOLDER

7. **Finish every change, then run all the tests once,** with `bash tests/all.sh`. Each late fix means another full run.
8. **Try the night's work too,** with the server's memory limit, if anything it makes was added to: see [nightly.md](nightly.md).
9. Put it live, test the live site, check the files for secrets, and push.

## What players notice

From what Sam has said, and from faults that the tests didn't see:

- **Never change what a player is doing for them.** Sam found it annoying that a new weapon was taken in hand by itself. Put new things in an empty place, make them glow, and say which key they are on.
- **One card for each game on a list page.** The ways to play are picture tabs inside the game: `.plays` in `rooms.css` when they share a page, and `familyTabs()` in `client.js` when each has its own. On a phone keep them small, so that the start button is still on the screen.
- **Look at a picture of every kind of message,** not only the menus. The one about a new weapon was live as a box too small to read, while every test passed.
- **Search for a class name before using a new one.** That box came from `gun` being used for both the weapon buttons and the message. The same happened with `ways` the same day.
- **Time a touch by `e.timeStamp`,** not by `performance.now()` in the handler. A phone that is busy drawing hears of a touch late, and a quick tap then looks like a long one.
- **Use one size for walking and for being pushed.** With two, a push can put something where its own steps can't get out.

- **Computers should put up a fight.** Sam won races on Hard easily. Computers that are fair to each other say nothing about that, so also measure how often people of different speeds would win, as `scripts/balance-schnauzer.mjs people` does. Keep how good the computers are apart from how hard the game itself is, have a level that hardly anyone beats, and one that learns from the player: nobody knows beforehand how good someone is.
- **A trick needs something to look at.** Sam found mist over the picture weird. A pack of dogs running across does the same job.
- **The most useful button comes first.** On a phone a row of buttons runs off the right side, and the new one was there.
- **Saved games need the version they were made with.** After a change to how pictures are drawn, an unfinished one would have put the dogs in the wrong places. It is kept with its `VERSION` and left out if that is another one.

## Adding a game

A board game goes in an existing folder: see [board-games.md](board-games.md). A new folder, like the arcade, also needs these:

| Where | What |
| --- | --- |
| `site/<folder>/index.html` | Its page, with the open lobby |
| `site/index.html` | A folder on the homepage, with pictures |
| `site/assets/words.js` | Chinese and Japanese for both of those |
| `card-server/<folder>.mjs` | Online rooms, built on `rooms.mjs` |
| `card-server/server.mjs` | Its `/…/ws` address, its file for saved rooms, and saving on exit |
| `deploy/Caddyfile` | Passing that address to the room server |
| `deploy/cards.service` | Where the rooms are saved |
| `scripts/deploy.sh` | Copying its `rules.js`, `computer.js` and every file they import to the server. Without this it works on the PC but not live |
| `tests/check-languages.mjs`, `tests/check-sounds.mjs` | Its pages, and the new number of sounds |
| `tests/check-tabs.mjs` | If it has tabs to related games |
| `card-server/test/text.test.mjs` | That every name and text exists in all three languages |
| `README.md` and `docs/` | The list of games, the test command, a credit if it is a fan version, and a page of its own |

For a fast game online, copy how Rowdy Blocks does it: [arcade.md](arcade.md) explains it in five steps. That works when players act a few times a second. When everyone moves all the time, the server has to run the whole game, as in [dawn.md](dawn.md). Turn-based games need neither.

## Worth improving

Most useful first. None of these has been started.

1. **Copies of the private files.** Git ignores the server key, `notes.txt` and `HANDOFF.md`, so losing the PC could lose them. Keep a copy somewhere private.
2. **Fixed cards for tests.** Last Card and other card games are shuffled differently each time, so a test sometimes waits minutes for a card or the end of a round. If a test could choose the shuffle, it would be quicker and always the same.
3. **Only the tests a change affects.** `tests/all.sh` runs everything, or the suites you name. It could work out from `git diff` which ones those are.
4. **Unit tests on GitHub after each push.** They need no browser and no server.
5. **Shared menus and waiting rooms.** The connection (`client.js`) and the open lobby (`lobby.js`) are shared, but `cards.js`, `shell.js`, `table.js`, `rowdy.js`, `dawn.js`, `ghost.js`, `schnauzer.js` and `party.js` each have their own menus and waiting room. Compare them before writing another.
6. **Japanese checked by a native speaker.** Nobody has done this yet.
