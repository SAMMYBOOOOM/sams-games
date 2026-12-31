#!/usr/bin/env bash
# Uploads the built site, the card room server and the Caddy config.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/config.sh"
[ -d "$OUT/puzzles/play" ] || { echo "No site in $OUT. Run build-site.sh first." >&2; exit 1; }
cp -r "$here/../site/." "$OUT/"
rsync -az --delete --chmod=D755,F644 -e "ssh -i $SSH_KEY" "$OUT/" "$SERVER:$REMOTE_DIR/"
# Card rooms are saved to disk, so restarting the server does not end anyone's game.
[ -d "$here/../card-server/node_modules/ws" ] || { echo "Run npm ci in card-server first." >&2; exit 1; }
rsync -az --delete --chmod=D755,F644 --exclude=test -e "ssh -i $SSH_KEY" "$here/../card-server/" "$SERVER:/srv/card-server/"
# The board game rules are shared with the page, so the server needs a copy in the same place next to it.
ssh -i "$SSH_KEY" "$SERVER" 'cat > /tmp/rules.js && sudo install -D -m 644 /tmp/rules.js /srv/site/boards/endless/rules.js' < "$here/../site/boards/endless/rules.js"
ssh -i "$SSH_KEY" "$SERVER" 'cat > /tmp/cards.service.new
  sudo install -m 644 /tmp/cards.service.new /etc/systemd/system/cards.service &&
  sudo systemctl daemon-reload && sudo systemctl enable --quiet cards && sudo systemctl restart cards' < "$here/../deploy/cards.service"
ssh -i "$SSH_KEY" "$SERVER" 'cat > /tmp/Caddyfile.new
  caddy validate --adapter caddyfile --config /tmp/Caddyfile.new &&
  sudo install -m 644 /tmp/Caddyfile.new /etc/caddy/Caddyfile &&
  sudo systemctl reload caddy' < "$here/../deploy/Caddyfile"
echo "Deployed."
