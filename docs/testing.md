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

**Lost connections:** on 1 January 2027, about 1 in 20 to 1 in 150 game connections from our PC to the live site never opened, while 300 made on the server itself all did. So it is the line between them, not the server. `client.js` gives up after 4 seconds and tries again. A live test can still fail because of it: repeat it alone before looking for a bug.
