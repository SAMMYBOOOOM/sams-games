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

One player in that test has movement on, sped up ten times. It fails if a table that was acted out ever differs from the real one.

Test the board games against the computer, with two on one device, and online, and the open lobby. `ONLY=endless`, `ONLY=new`, `ONLY=chess`, `ONLY=more` or `ONLY=extras` runs part of it, which is easier on the PC:

    node tests/check-boards.mjs
    node tests/check-boards.mjs https://sams-games.duckdns.org

Test the poker games, with the computer and online. `ONLY=computer`, `ONLY=online`, `ONLY=safe` (Safecrackers) or `ONLY=last` (Last Card) runs a part, which is easier on the PC:

    node tests/check-poker.mjs
    node tests/check-poker.mjs https://sams-games.duckdns.org

Play Sea Battle and its variations on one phone, against the computer and online. It also checks that no page is ever sent the other player's ships:

    node tests/check-sea.mjs
    node tests/check-sea.mjs https://sams-games.duckdns.org

Check that switching between tabs never shows an empty page. Run it on its own, as a busy browser may skip loading pages ahead:

    node tests/check-tabs.mjs
    node tests/check-tabs.mjs https://sams-games.duckdns.org

Check the sounds: that each one makes a noise, that the games play the right ones, and that the switch covers the whole site. It can't tell whether they sound nice. Run it on its own:

    node tests/check-sounds.mjs
    node tests/check-sounds.mjs https://sams-games.duckdns.org

Check that no English is left on any page, menu or settings box in the other languages:

    node tests/check-languages.mjs

## Options

- Only some games: `ONLY=net,mines node tests/check-live.mjs`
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

Known causes:

| What you see | Why |
| --- | --- |
| "The page did not load" or "could not join", live only | A lost connection. On 1 January 2027, 1 of 150 and 4 of 75 game connections from our PC never opened, while all 300 made on the server did. `client.js` now tries again after 4 seconds |
| Two "Manual" lines fail in `check-languages.mjs site` | Expected: the manual is only in the built site |
| A sound measures as silent, noted in the output | **Not explained.** It happened a few times, mostly on a busy PC, and couldn't be repeated on purpose. The test tries once more |
| A tab isn't loaded ahead | The browser may skip it when busy, and always does while a test tool is attached (`away()` in `browser.mjs` lets go) |

## Writing a test that doesn't fail by chance

Most of the false failures on 1 January came from these:

- **Wait for the result, not for a time.** Use `waitFor`, with longer than the slowest normal case, such as one connection retry.
- **Measure before choosing a limit.** A simulation showed that a quarter of quick Last Card rounds take over 100 seconds with effects on. Use short rules for a test that must finish a round.
- **Things move between looking and tapping.** A computer player can take the chip you aimed at. Look again and retry a few times.
- **Work with a time limit finds less on a busy PC,** such as making puzzles. Give it plenty: it stops as soon as it has enough.
- **Look at screenshots too.** Every Sea Battle test passed while rows with marks were taller than empty ones.
