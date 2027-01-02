# Sam's Games

A free browser games site: https://sams-games.duckdns.org

- **Puzzles:** 40 games from [Simon Tatham's Portable Puzzle Collection](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/), compiled to WebAssembly, with previews, touch controls and a night mode.
- **Sit. Stay. Hide.:** find the Schnauzers hidden in a busy picture, in colour or as a colouring book. Alone at your own pace, a picture of the day, together with friends, a race with tricks, or hide your own for the others to find. New pictures every night.
- **Party games, Rent Is Due:** a 3D game of streets, huts and rent for 1 to 8, a fan game based on Monopoly, with seven ways to play: Classic, Big Town, Sticky Fingers (cheat, but don't get caught), Tower Race, the card games Quick Deal and No Mercy, and The Landlord Is a Duck, which is all our own. Five places, by day, evening or night. Computers, one shared device, online, or phones as controllers.
- **Party games, The House Always Moves:** a 3D party board game for 1 to 8, a fan game in the spirit of Super Mario Party. A banana, a slice of toast, an egg and nine others race for crowns over a board that changes every round, with 31 minigames. For everyone, in teams, or together against the Host. A computer or TV can be the big screen with phones as the controllers.
- **Card room:** two bluffing games for 2 to 6 players, online or against computers, around a virtual table: a classic one with four themes, and Letters from the Deep, a fan version of Lovecraft Letter.
- **The 2 A.M. Ghost:** a silent ghost sends strange pictures, and everyone works out what they mean before dawn. 1 to 7 players, alone or online, a fan version of Mysterium. The server paints some 300 new pictures every night, and there is a new case each day.
- **Poker games:** Big 2 and Dou Dizhu (Fight the Landlord), against the computer or online with friends, with computer players in any empty seats; and Safecrackers, poker as a team, a fan version of The Gang; and Last Card, a fan version of UNO with a choice of house rules.
- **Board games:** Chess, xiangqi (Chinese chess) and shogi (Japanese chess), with the full rules; banqi (dark chess); Endless Tic-Tac-Toe, where your fourth mark makes your oldest disappear; Matryoshka, where big dolls cover small ones; Ultimate Tic-Tac-Toe, nine boards in one; and Sea Battle, a fan version of Battleship with two variations. Play the computer, someone beside you, or a friend online.
- **Arcade:** Rowdy Blocks, falling jelly monsters in real time, a fan game based on Tetris. Choose from 26 powers, then play alone, the computer, eight bosses, someone at the same keyboard, or up to five others online. Hold Till Dawn, a co-op fan game in the spirit of BoxHead: hold out against the night with up to three others or computers, and build between the waves. 24 weapons, most with a final form, 34 kinds of enemies and bosses, endless nights, a roguelite road, daily and weekly challenges, medals, and new maps every night.
- **Daily puzzles and game reviews:** every night the server makes new checkmate puzzles, and finds the biggest mistakes in the chess, xiangqi and shogi games played online.
- **Open lobby:** hosts can make a room public, so anyone can join it without a code.

The whole site is in English, Traditional Chinese and Japanese. There are no accounts, ads or tracking.

## What's here

| Folder | Contents |
| --- | --- |
| `site/` | Homepage, puzzle list, party games (The House Always Moves, Rent Is Due), card room, poker games, board games, arcade, The 2 A.M. Ghost, Sit. Stay. Hide., styles and night mode |
| `card-server/` | The card game's rules and the room server for every online game (Node.js), with tests |
| `painter/` | Paints the pictures for The 2 A.M. Ghost (Python), with the old drawings and paintings they are made from |
| `scripts/` | Build the puzzles, take previews, set up a server, deploy |
| `patches/` | Our two small changes to the puzzle source |
| `deploy/` | Caddy config and the setup script that runs on the server |
| `tests/` | Browser tests for the live site |
| `docs/` | How it all works and how to run it |

The compiled puzzles aren't in this repo. `scripts/build-site.sh` builds them from the original source.

## Common tasks

Build and deploy from Linux or WSL:

    bash scripts/build-site.sh
    bash scripts/deploy.sh

Test the live site (Node 22 or newer, with Edge or Chrome, after `npm ci` in `card-server/`):

    node tests/check-live.mjs
    node tests/check-live.mjs --touch
    node tests/check-languages.mjs
    node tests/check-cards.mjs https://sams-games.duckdns.org
    node tests/check-boards.mjs https://sams-games.duckdns.org
    node tests/check-poker.mjs https://sams-games.duckdns.org
    node tests/check-sea.mjs https://sams-games.duckdns.org
    node tests/check-arcade.mjs https://sams-games.duckdns.org
    node tests/check-dawn.mjs https://sams-games.duckdns.org
    node tests/check-ghost.mjs https://sams-games.duckdns.org
    node tests/check-schnauzer.mjs https://sams-games.duckdns.org
    node tests/check-party.mjs https://sams-games.duckdns.org
    node tests/check-rent.mjs https://sams-games.duckdns.org
    bash tests/all.sh https://sams-games.duckdns.org    # all of these
    bash tests/all.sh changed https://sams-games.duckdns.org    # only what the latest changes can affect
    node tests/check-open.mjs https://sams-games.duckdns.org    # every game opens, in 20 seconds
    node tests/check-tabs.mjs https://sams-games.duckdns.org
    node tests/check-sounds.mjs https://sams-games.duckdns.org

More detail: [what has been done so far](docs/progress.md), [notes for a new game](docs/new-game.md), [making the next change](docs/developing.md), [building and deploying](docs/deploying.md), [the server](docs/server.md), [testing](docs/testing.md), [look, night mode and touch controls](docs/look.md), [the card game](docs/card-game.md), [the board games](docs/board-games.md), [the poker games](docs/poker-games.md), [the arcade](docs/arcade.md), [Hold Till Dawn](docs/dawn.md), [The 2 A.M. Ghost](docs/ghost.md), [Sit. Stay. Hide.](docs/schnauzer.md), [The House Always Moves](docs/party.md), [Rent Is Due](docs/rent.md), [daily puzzles and game reviews](docs/nightly.md), [the open lobby](docs/open-lobby.md).

## Credits

Letters from the Deep is based on Lovecraft Letter, designed by Seiji Kanai (project lead Nicolas Bongiu, original art Vincent Dutrait), published by Alderac Entertainment Group in 2017. It is an unofficial fan version, not made or endorsed by them, with its own pictures and wording.

The House Always Moves is a fan-made tribute to Super Mario Party, developed by NDcube and published by Nintendo. It is not made or endorsed by them, and has its own name, characters, boards, minigames, pictures, wording and code. It is drawn with [three.js](https://threejs.org) (MIT licence, in `site/party/three-LICENSE.txt`).

Rent Is Due is a fan-made tribute to Monopoly and its variations Mega, Cheaters Edition, Empire, Deal and Deal No Mercy. MONOPOLY is a trademark of Hasbro. Rent Is Due is not made or endorsed by Hasbro, and has its own name, boards, places, cards, characters, pictures, wording and code. The Landlord Is a Duck is our own game.

Sit. Stay. Hide. is made in the spirit of the many hidden-cat picture games. Its pictures, dogs and wording are our own, drawn by the code in this repo. The barks are those of Happy, a real Schnauzer.

The 2 A.M. Ghost is based on Mysterium, designed by Oleksandr Nevskiy and Oleg Sidorenko and published by Libellud. It is an unofficial fan version, not made or endorsed by them, with its own name, pictures, cards and wording. Its pictures are collages of public domain art from the Art Institute of Chicago and of engravings that Pearson Scott Foresman gave to Wikimedia Commons. Every one is listed in `painter/SOURCES.md`.

Safecrackers is based on The Gang, designed by John Cooper and Kory Heath and published by Kosmos. It is an unofficial fan version, not made or endorsed by them, with its own name, pictures and wording.

Last Card is based on UNO, created by Merle Robbins and published by Mattel. It is an unofficial fan version, not made or endorsed by them, with its own name, pictures and wording.

Sea Battle and its two variations are based on Battleship, published by Hasbro, and the older pencil-and-paper game. It is an unofficial fan version, not made or endorsed by them, with its own name, pictures and wording.

Rowdy Blocks is based on Tetris, created by Alexey Pajitnov. It is an unofficial fan version, not made or endorsed by The Tetris Company, with its own name, pictures, pieces, board and rules.

Hold Till Dawn is inspired by the BoxHead games, created by Sean Cooper. It is an unofficial fan game, not made or endorsed by the makers of BoxHead, with its own name, pictures, maps, wording and code.

Matryoshka is based on Gobblet Gobblers, designed by Thierry Denoual and published by Blue Orange Games. It is an unofficial fan version, not made or endorsed by them, with its own pictures and wording.

The puzzles are by Simon Tatham and contributors, under the MIT licence. The site serves a copy at `/puzzles/LICENCE.txt`. Two of them, Mines and Guess, are slightly modified: see `patches/`.
