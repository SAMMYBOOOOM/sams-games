# Building and deploying

Run these in Linux or WSL, from the root of this repo.

## You need

    sudo apt install git cmake make perl python3 halibut xz-utils rsync openssh-client

You also need the server's SSH key at `~/.ssh/sam-games.key` with permissions 600. Keep it out of this repo.

## Build

    bash scripts/build-site.sh

This downloads the puzzle source and the Emscripten compiler into your home folder, builds everything, and puts the finished site in `~/site`. The previous build is kept in `~/site.old`. The puzzle commit and compiler version are fixed in `scripts/config.sh`, so a rebuild gives the same games.

The build discards any local edits to the downloaded puzzle source, then applies the files in `patches/`:

- `mines-flag-all.patch`: tapping a number flags everything around it when all of it must be mines
- `guess-drag-marks.patch`: fixes marks left behind when dragging colours on some screens

## Deploy

Once, run `npm ci` in `card-server/` to fetch its one library. Then:

    bash scripts/deploy.sh

It does everything over one connection, which takes about half a minute, and tries again if the server refuses it at first.

This copies `site/` into the build, uploads the site, updates and restarts the game server, uploads the painter for The 2 A.M. Ghost and the timers for the nightly work, checks the Caddy config and reloads Caddy. The first time, it also installs the painter's two Python libraries on the server. Card games in progress survive the restart. If the config is invalid, the running one stays in place. If you change a timer so that its time has already passed today, that job starts at once. Files that are no longer in the build are deleted from the server's web folder.

To change the homepage, puzzle list, styles or night colours, edit the files in `site/` and deploy. You only need to rebuild after changing `scripts/style-pages.py`, which adds the header and styles to each game page, or a file in `patches/`.

To try the built site on your own PC first:

    node scripts/serve.mjs ~/site

## Settings

`scripts/config.sh` holds the server address, key path and folders. Each can be overridden, for example:

    SERVER=ubuntu@example.org bash scripts/deploy.sh

If you use another domain, change it in `deploy/Caddyfile` and `deploy/cards.service` too.
