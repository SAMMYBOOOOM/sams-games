# Look and night mode

Night mode is the default. The button at the top right switches to day mode, and the browser remembers the choice.

| File in `site/assets/` | What it does |
| --- | --- |
| `site.css` | Page colours and layout, for every page |
| `game.css` | Restyles the puzzle pages |
| `theme.js` | The night/day button |
| `sound.js` | The sounds and their switch |
| `touch.js` | Touch controls |
| `names.js`, `name-words.js` | The name box with its dice, and the words it uses |
| `tips.js` | The switch for messages that pop up |
| `board.js` | Board colours for each puzzle, and fitting the board to the page |

## Touch controls

`touch.js` turns taps, holds and drags into the mouse buttons the puzzles expect, and adds the mode buttons, keypads and zoom under the board. The button names for each puzzle are in `MODES`, and the one-line help is in `HINTS`. The controls only appear on touch screens.

Most puzzles never need a drag, so sliding a finger scrolls the page or the zoomed board and never plays a move. Puzzles that are played by dragging are listed in `DRAGS`. When zoomed they need two fingers, or the Move button. Pinching the board zooms it in every puzzle. The hold time is 200 ms, or 350 ms in the dragging puzzles.

## Names and messages

- **The dice** beside every name box makes an adjective and a noun in the page's language, 1,600 pairs in each (Sam asked for it on 2 January 2027). Use `nameBox()` for a new game. `npm test` checks that every pair fits the 16 characters.
- **Computer players** take their names from the same words: `robot(code, place)` on a page, so that everyone in a room sees the same computers in their own language. In the card room the server names them, in the host's language. The guests of the two party games keep their own names.
- **Pop-up messages** can be switched off in the menu of Sit. Stay. Hide., The House Always Moves and Rent Is Due, with `popups()` in `tips.js`. Each game remembers its own. What someone needs to know still shows: whose turn it is, what to choose, and a lost connection. Hold Till Dawn has three steps of its own.

## Tabs between related games

Each tab, such as Classic and Salvo, is a page with its own address. So that switching doesn't look like a reload:

- The old page stays until the new one is drawn, then they fade (`@view-transition` in `rooms.css`). This needs `blocking="render"` on the game's script, in the page's `<head>`. Give a new game in a family the same.
- Browsers that can, load the next page in the background once its tab is pointed at or pressed (`client.js`). That copy doesn't join the lobby until it is shown.
- Browsers without these features switch as before.

## Sounds

`sound.js` makes every sound in the browser, so there are no licences to mind. Sam chose this version over recordings on 1 January 2027. The one exception is Happy, Sam's own dog, whose barks are four short files in `site/schnauzer/sounds/`. A page calls `Sound.play("card")` with a name from `MADE`.

- The switch is beside the night/day button on every page except the puzzles, which have no sounds. The choice is remembered for the whole site. Sound is on at first.
- Browsers allow no sound until the page has been touched.
- Board games: `listen()` in `shell.js` notices moves, checks and results. A game sets `sound` if it shouldn't sound like wood. Big 2 and Dou Dizhu are in `table.js`, and the other games in their own scripts. Rowdy Blocks plays its sounds from `show()` and `tidings()` in `rowdy.js`, The 2 A.M. Ghost from `happened()` in `ghost.js`, Hold Till Dawn from `tell()` in `dawn.js`, and Sit. Stay. Hide. from `news()` in `schnauzer.js`.

## Languages

The menu beside the night/day button sets the language for the whole site, and the browser remembers it. The pages are written in English, and these files in `site/assets/` translate them as they appear:

| File | What it holds |
| --- | --- |
| `lang.js` | The menu and the translating |
| `words.js` | Everything on the pages, menus, settings and status lines |
| `rules.js` | How to play each puzzle |

The card room keeps its own wording in `site/cards/text.js`, the board games in `site/boards/text.js` and each game's own `text.js`, the poker games in `site/poker/text.js`, Rowdy Blocks in `site/arcade/rowdy/words.js`, Hold Till Dawn in `site/arcade/dawn/words.js`, The 2 A.M. Ghost in `names.js` and `words.js` in `site/ghost/`, Sit. Stay. Hide. in `site/schnauzer/words.js`, The House Always Moves in `site/party/words.js`, Rent Is Due in `words.js` and `names.js` in `site/party/rent/`, and the open lobby in `site/assets/lobby.js`. The full puzzle manual is only in English.

## Board colours

The puzzles draw with a numbered palette. `board.js` swaps in night colours as they are read, so this needs no change to the puzzle source code. Each puzzle has its own list there, in the order of the `COL_` names at the top of that puzzle's C file.

In some puzzles black and white mean different things, such as the pearls in Pearl. Those keep real black and white, on a mid-toned board that shows both.

## Previews

The puzzle list shows a night and a day picture of each game. After changing board colours, retake them with the built site and the sample boards from the puzzle source:

    cp -r site/. ~/site/
    node scripts/make-previews.mjs ~/site ~/puzzles/icons

This writes to `site/puzzles/previews/`. Then deploy.
