#!/usr/bin/env bash
# One-time server setup: firewall, Caddy and the web folder. Safe to run again.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/config.sh"
ssh -i "$SSH_KEY" "$SERVER" 'bash -s' < "$here/../deploy/setup-server.sh"
