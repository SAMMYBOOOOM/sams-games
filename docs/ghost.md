# The 2 A.M. Ghost

`/ghost/` is a fan version of Mysterium. A ghost who can't speak sends strange pictures, and everyone works out which suspect, place and object they mean before dawn. Sam approved the plan, the name, the style of the pictures and all three ways to play on 1 January 2027, and asked for new pictures every night, many of them, with as little repetition as possible.

## Ways to play

| Where | What |
| --- | --- |
| Play now | As an investigator or as the ghost, with 1 to 6 computers |
| Tonight's case | One case a day, the same for everyone, alone with the computer ghost. The result is kept in the browser and can be shared without giving anything away |
| Online | 2 to 7 people, with computers in any empty seat, the ghost's too. Private or in the open lobby |

| Kind | What |
| --- | --- |
| Classic | Everyone wins or loses together |
| Restless Night | From the second round on, something strange happens: 11 events, such as fog, a wandering keyhole, or two people getting each other's dreams |
| The Accomplice | 4 or more players. One investigator secretly helps the culprit and slips in false dreams |

There is no free chat. People choose from sentences, emoji and about 100 words to put together, and point at a spot in a picture. Everyone reads it in their own language. A limit of two minutes for each step is an option, off at first.

## Parts

| File | What it does |
| --- | --- |
| `site/ghost/rules.js` | The rules, for the page, the computers and the server. `view(G, p)` is all a player may know |
| `site/ghost/computer.js` | The computer ghost and investigators |
| `site/ghost/names.js` | Every idea, suspect, place and object in three languages |
| `site/ghost/words.js` | The rest of the wording |
| `site/ghost/ghost.js`, `ghost.css` | The page |
| `site/ghost/starter/` | A small set of pictures for a new server and for tests |
| `card-server/ghost.mjs` | Rooms, built on `rooms.mjs`. Even a game alone runs on the server, so the answers never reach the page |
| `card-server/dreams.mjs` | Finds the newest finished night |
| `painter/` | Makes the pictures: see below |

## The pictures

`painter.timer` starts `painter/night.py` at 2 am US Central time. The puzzle search waits until it is done. It makes 320 pictures and 72 cards: 24 suspects, 24 places and 24 objects out of 134. They are kept for 30 days in `/var/lib/dreams/<day>/`, and a game uses the newest night.

1. **Plan** (`plan.py`): chooses one of 29 ways to build a picture, such as a theatre, a cabinet, a sea chart or one thing growing out of another. Then it chooses what goes in it, the colours and the finish, such as oil paint or chalk.
2. **Sketch** (`paint.py`): paints the plan very small. It does this for 80 minutes, which should be some 30,000 sketches, and keeps the best 12,000.
3. **Choose** (`night.py`): takes sketches that are clear and not too dark or empty, each as different as possible from those already taken. A drawing, a painting or a way of building can only come up a few times a night, and what was used on the last four nights comes up less.
4. **Paint** the chosen ones large, and the cards (`cards.py`).

Each picture has a list of what is in it, such as "bird, sea, night, red", from `library.json` and from its colours. The computer players use it, and so does the album at the end, which says what the computer ghost meant. `night.json` holds these lists and is written last, so an unfinished night is never used. Caddy doesn't serve it, nor the one of the starter set.

**What they are made of:** 566 engravings given to Wikimedia Commons by Pearson Scott Foresman, and 251 paintings and prints from the Art Institute of Chicago, all in the public domain or CC0. `painter/SOURCES.md` lists them. Don't add anything with another licence, and no pictures made by AI services.

## How hard it is

Computers playing each other, 80 games of each kind and size with the server's first night of pictures, on 1 January 2027:

| | 1 to 3 investigators | 6 investigators |
| --- | --- | --- |
| Easy | 100% | 100% |
| Normal | 96 to 100% | 64% classic, 85% Restless Night |
| Hard | 70 to 90% | 49% classic, 57% Restless Night |
| With an accomplice, the ghost's side | 73 to 80% | 66 to 79% |

People see less than the computers in a list of ideas, so for them it is harder. The board size is `cardsFor`, the ghost's swaps `SWAPS`, and the accomplice's false dreams `FORGES` in `rules.js`. `SLIPS` in `computer.js` is how often computers are wrong.

At first the accomplice hardly ever won. Now, if they aren't caught before the last vote, one of the last three dreams is false and their vote counts twice.

## Trying it

    python painter/check.py

checks in a few seconds that everything can be painted, that no two places look the same, and that every file has a source.

    python painter/night.py OUT --pictures 20 --cards 4 --minutes 0.2 --width 300

needs the two libraries in `painter/requirements.txt`. On the server, to paint today's again:

    sudo rm -r /var/lib/dreams/2027-01-02      # the day
    sudo systemctl start painter --no-block
    sudo journalctl -u painter -n 20

`MINUTES` and `PICTURES` in `deploy/painter.service` set how long it sketches and how many pictures it paints. The load shown by `uptime` leaves the painter out, so use `top` to see whether it is working.

**To add a drawing:** put it in `painter/parts/` as a WebP of at most 600 pixels with a clear background, add its ideas to `parts` in `library.json`, and its source to `SOURCES.md`. Ideas starting with `_` say how it may be used: `_flock` small and many, `_in` things can be inside it, `_lift` it can carry something, `_base` it can stand at the bottom, `_thin` long and thin, `_text` it has letters or a clock face, so it is never mirrored, `_sea` under water. A new suspect, place, object or idea also needs its name in `names.js`. A test checks that nothing is missing.

## Measured

The first run on the server, on 1 January 2027, sketched for 12 minutes instead of 80: 4,770 sketches, then 320 pictures in 11½ minutes and 72 cards in 1½. So a whole night should take about 95 minutes. The files take 29 MB a night, or about 900 MB for 30 nights.

It used 262 MB of memory and may use 380. Keeping 12,000 sketches instead of that day's 3,821 should add about 23 MB, measured on a PC. An early version ran out of memory because it kept 24 whole paintings. Sketches now use small copies.
