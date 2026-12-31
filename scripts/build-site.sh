#!/usr/bin/env bash
# Builds the whole static site into $OUT (default ~/site). Run in Linux or WSL.
# Needs: sudo apt install git cmake make perl python3 halibut xz-utils
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/config.sh"
src="$WORK/puzzles"

if [ ! -d "$src" ]; then
  git clone https://git.tartarus.org/simon/puzzles.git "$src"
fi
# --force drops the patches from the last build, so they always go onto clean source.
git -C "$src" checkout --quiet --force "$PUZZLES_COMMIT"
git -C "$src" apply "$here"/../patches/*.patch

if [ ! -d "$WORK/emsdk" ]; then
  git clone https://github.com/emscripten-core/emsdk.git "$WORK/emsdk"
fi
"$WORK/emsdk/emsdk" install "$EMSDK_VERSION"
"$WORK/emsdk/emsdk" activate "$EMSDK_VERSION"
source "$WORK/emsdk/emsdk_env.sh"

cd "$src"
emcmake cmake -B build-emscripten .
make -C build-emscripten -j"$(nproc)"

# Build into a new folder and swap it in only once everything has worked.
new="$OUT.new"
rm -rf "$new"
mkdir -p "$new/puzzles/js" "$new/puzzles/play" "$new/puzzles/doc"
cp build-emscripten/*.js build-emscripten/*.wasm "$new/puzzles/js/"
rm -f "$new"/puzzles/js/nullgame.*

games=()
for f in html/*.html; do
  grep -q '^unfinished:' "$f" || games+=("$src/$f")
done
(cd "$new/puzzles/play" && "$src/html/jspage.pl" --jspath=../js/ /dev/null "${games[@]}")
(cd "$new/puzzles/doc" && halibut --html -Chtml-contents-filename:index.html \
  -Chtml-index-filename:docindex.html -Chtml-template-filename:%k.html \
  -Chtml-template-fragment:%k "$src/puzzles.but")
cp LICENCE "$new/puzzles/LICENCE.txt"
python3 "$here/style-pages.py" "$new"
cp -r "$here/../site/." "$new/"

rm -rf "$OUT.old"
if [ -d "$OUT" ]; then mv "$OUT" "$OUT.old"; fi
mv "$new" "$OUT"
echo "Built ${#games[@]} games in $OUT"
