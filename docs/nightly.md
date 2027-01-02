# Daily puzzles and game reviews

The pictures for The 2 A.M. Ghost are painted first, which takes about an hour and a half: see [ghost.md](ghost.md). The puzzles start when that is done, then come the maps for Hold Till Dawn, which take an hour: see [dawn.md](dawn.md). The pictures for Sit. Stay. Hide. are last and take 40 minutes: see [schnauzer.md](schnauzer.md).

Every night after 2 am US Central time the server makes checkmate puzzles for `/boards/daily/`, then reviews the chess, xiangqi and shogi games that were played online, for `/boards/review/`.

| File | What it does |
| --- | --- |
| `deploy/nightly.timer`, `nightly.service` | Start it at 2:02 am, at the lowest priority, so games being played come first |
| `card-server/nightly.mjs` | The night's work, and clearing out old files |
| `card-server/puzzles.mjs`, `mate.mjs` | Finding puzzles, and proving that each one works |
| `card-server/review.mjs` | Finding the biggest mistakes in a game |
| `card-server/archive.mjs` | The saved files, and `/boards/api/`, where the pages read them |

## The puzzles

Each game gets six a day: one mate in 1, two in 2, two in 3 and one in 4. Shogi problems are counted the Japanese way, with both sides' moves, so those are 1, 3, 5 and 7. A short night can give fewer.

The computer plays itself, and the last moves of each game are searched for a forced mate. Every possible move is tried, so it is certain that the mate can't be stopped, that there is no quicker one, and that only one first move works. In shogi every move must also give check, as is usual.

It looks for 30 minutes, 10 for each game, and keeps the best: those that give a piece up, start with a quiet move, or come from a position that isn't already won. The server needs 1 to 2 minutes for a whole day's six, and 7 at worst (measured on 1 January 2027). It was 2 hours at first, to keep the server busy, but Sam had it cut once there was enough other work at night. Puzzles are kept for 60 days and never repeat in that time. The page remembers what was solved on that device.

## The reviews

Every online game gets a code such as `ABCDE-1`: the room's code, then the number of the game in that room. The page shows it at the end and remembers it on that device. The game can be stepped through at once, and the review is added overnight.

- **Kept for 30 days,** if it had at least 10 moves, even if someone left.
- **Not private.** Anyone with the code can see the moves and both names. Codes can't be listed, and each address can ask 60 times a minute.
- **How:** the computer looks at every position, then more carefully at the worst moves. It shows up to three for each player, where the chance of winning fell by 10 points or more. That chance is an estimate.
- If there are more games than one night allows, the oldest go first and the rest wait.

Banqi isn't reviewed, since so much of it is luck.

## Adding or changing a night job

Oracle holds the server at 25%, so the jobs run one after the other. On 1 January 2027 the plan was:

| Job | Takes about | Ends near | More |
| --- | --- | --- | --- |
| `painter` | 95 minutes | 3:35 am | [ghost.md](ghost.md) |
| `nightly` | 30 minutes, and the reviews | 4:10 am | this page |
| `forge` | 60 minutes | 5:10 am | [dawn.md](dawn.md) |
| `pictures` | 40 minutes | 5:50 am | [schnauzer.md](schnauzer.md) |

Only about 72 busy minutes a day are needed (see [server.md](server.md)), so a new job should be there because it makes something worth having. Stop searching when more time no longer makes it better: measure how long a full set takes, as was done for the puzzles.

- A new one needs a `.service` and a `.timer` in `deploy/`, `After=` all the others, its files in `scripts/deploy.sh`, and a place in Caddy if pages read what it makes. Copy `pictures.service`.
- **Try it on the PC with the server's memory limit first.** The PC has plenty, so nothing looks wrong without this. On 1 January the picture job ran out of memory on the server though every test had passed. With that fault put back in, this line shows it within a minute:

      MINUTES=1 PICTURES_DIR=SOME_EMPTY_FOLDER node --max-old-space-size=200 card-server/pictures.mjs

- **Then once on the server, for a few minutes, before the night comes:**

      sudo systemctl edit --runtime pictures   # Environment=MINUTES=8
      sudo systemctl start --no-block pictures
      cat /sys/fs/cgroup/system.slice/pictures.service/memory.peak   # while it runs, in bytes
      sudo journalctl -u pictures -n 5
      sudo systemctl revert pictures           # or the next night is short too

## Changing the puzzles

`ZONE`, `HOURS` and `PUZZLE_HOURS` are in `deploy/nightly.service`, and the starting time in `deploy/nightly.timer`. If you change the time, change the wording in `site/boards/text.js`, `daily/text.js` and `review/text.js` too. `PER_DAY` in `puzzles.mjs` sets how many puzzles there are. The time also matters for keeping the server: see [server.md](server.md).
