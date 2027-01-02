#!/usr/bin/env bash
# Uploads the built site, the card room server and the Caddy config.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/config.sh"
# One connection for everything: it is quicker, and the server sometimes refuses one of many in a row.
SSH="ssh -i $SSH_KEY -o ControlMaster=auto -o ControlPath=/tmp/sams-games-%C -o ControlPersist=60 -o ConnectTimeout=20"
for try in 1 2 3 4 5; do $SSH "$SERVER" true && break; [ $try = 5 ] && exit 1; sleep 15; done
[ -d "$OUT/puzzles/play" ] || { echo "No site in $OUT. Run build-site.sh first." >&2; exit 1; }
cp -r "$here/../site/." "$OUT/"
rsync -az --delete --chmod=D755,F644 -e "$SSH" "$OUT/" "$SERVER:$REMOTE_DIR/"
# Card rooms are saved to disk, so restarting the server does not end anyone's game.
[ -d "$here/../card-server/node_modules/ws" ] || { echo "Run npm ci in card-server first." >&2; exit 1; }
rsync -az --delete --chmod=D755,F644 --exclude=test -e "$SSH" "$here/../card-server/" "$SERVER:/srv/card-server/"
# The board game rules and computer players are shared with the page, so the server needs a copy in the same place next to it.
(cd "$here/../site" && tar -c --mode=u=rw,go=r assets/name-words.js boards/*/rules.js boards/*/computer.js boards/search.js boards/clock.js poker/cards.js poker/think.js poker/*/rules.js poker/*/computer.js arcade/*/rules.js arcade/*/computer.js arcade/dawn/data.js arcade/dawn/maps.js arcade/dawn/pack.js arcade/dawn/starter.json ghost/rules.js ghost/computer.js ghost/names.js ghost/starter/night.json schnauzer/pen.js schnauzer/dogs.js schnauzer/things.js schnauzer/outside.js schnauzer/more.js schnauzer/scenes.js schnauzer/hide.js schnauzer/rules.js schnauzer/computer.js schnauzer/starter.json party/boards.js party/data.js party/rules.js party/computer.js party/motion.js party/minis.js party/minis-all.js party/minis-sides.js party/host.js party/rent/core.js party/rent/board.js party/rent/rules.js party/rent/duck.js party/rent/deal.js party/rent/games.js party/rent/computer.js party/rent/host.js) | $SSH "$SERVER" 'sudo mkdir -p /srv/site && sudo tar -x --no-same-owner -C /srv/site'
$SSH "$SERVER" 'cat > /tmp/cards.service.new
  sudo install -m 644 /tmp/cards.service.new /etc/systemd/system/cards.service &&
  sudo systemctl daemon-reload && sudo systemctl enable --quiet cards && sudo systemctl restart cards' < "$here/../deploy/cards.service"
# The night's work: daily puzzles and game reviews.
for unit in nightly.service nightly.timer; do
  $SSH "$SERVER" "cat > /tmp/$unit && sudo install -m 644 /tmp/$unit /etc/systemd/system/$unit" < "$here/../deploy/$unit"
done
$SSH "$SERVER" 'sudo systemctl daemon-reload && sudo systemctl enable --quiet --now nightly.timer'
# The painter of The 2 A.M. Ghost: Python with two libraries, in a folder of its own. Installed once.
$SSH "$SERVER" 'sudo install -d -o ubuntu -g ubuntu /srv/painter /srv/painter-venv'
rsync -az --delete --chmod=D755,F644 --exclude=__pycache__ --exclude=test -e "$SSH" "$here/../painter/" "$SERVER:/srv/painter/"
$SSH "$SERVER" 'set -e
  id -u painter >/dev/null 2>&1 || sudo useradd --system --no-create-home --shell /usr/sbin/nologin painter
  if ! cmp -s /srv/painter/requirements.txt /srv/painter-venv/installed.txt; then
    dpkg -s python3-venv >/dev/null 2>&1 || sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq python3-venv >/dev/null
    python3 -m venv /srv/painter-venv && /srv/painter-venv/bin/pip install --quiet --no-cache-dir --only-binary :all: -r /srv/painter/requirements.txt && cp /srv/painter/requirements.txt /srv/painter-venv/installed.txt
  fi'
for unit in painter.service painter.timer; do
  $SSH "$SERVER" "cat > /tmp/$unit && sudo install -m 644 /tmp/$unit /etc/systemd/system/$unit" < "$here/../deploy/$unit"
done
$SSH "$SERVER" 'sudo systemctl daemon-reload && sudo systemctl enable --quiet --now painter.timer'
# The maps of Hold Till Dawn, made by the same user.
for unit in forge.service forge.timer; do
  $SSH "$SERVER" "cat > /tmp/$unit && sudo install -m 644 /tmp/$unit /etc/systemd/system/$unit" < "$here/../deploy/$unit"
done
$SSH "$SERVER" 'sudo systemctl daemon-reload && sudo systemctl enable --quiet --now forge.timer'
# The pictures of Sit. Stay. Hide., by the same user again.
for unit in pictures.service pictures.timer; do
  $SSH "$SERVER" "cat > /tmp/$unit && sudo install -m 644 /tmp/$unit /etc/systemd/system/$unit" < "$here/../deploy/$unit"
done
$SSH "$SERVER" 'sudo systemctl daemon-reload && sudo systemctl enable --quiet --now pictures.timer'
$SSH "$SERVER" 'cat > /tmp/Caddyfile.new
  caddy validate --adapter caddyfile --config /tmp/Caddyfile.new &&
  sudo install -m 644 /tmp/Caddyfile.new /etc/caddy/Caddyfile &&
  sudo systemctl reload caddy' < "$here/../deploy/Caddyfile"
echo "Deployed."
