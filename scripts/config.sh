# Shared settings. Any of them can be overridden from the environment.
SERVER="${SERVER:-ubuntu@sams-games.duckdns.org}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/sam-games.key}"
REMOTE_DIR="${REMOTE_DIR:-/srv/puzzles}"
WORK="${WORK:-$HOME}"            # holds the puzzles source, emsdk and the built site
OUT="${OUT:-$WORK/site}"
PUZZLES_COMMIT="${PUZZLES_COMMIT:-0cc7c85a25335955aa13cce7b52df2e99e9d6ac9}"
EMSDK_VERSION="${EMSDK_VERSION:-3.1.54}"
