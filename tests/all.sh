#!/bin/bash
# Every browser test, in two lanes, then the two that must run alone. Run npm test in card-server/ on its own, not beside this.
#   bash tests/all.sh                                      this folder, about 7 minutes
#   bash tests/all.sh https://sams-games.duckdns.org       the live site, with the puzzles too
#   bash tests/all.sh changed [https://...]                only what the changes since the last push can affect (affected.mjs)
#   ONLY_SUITES="schnauzer languages" bash tests/all.sh    only some, by the start of their names
# What each one said is in the folder named at the end.
cd "$(dirname "$0")/.." || exit 1
if [ "$1" = changed ]; then
  shift; echo "Needed, and a file that asks for it:"; ONLY_SUITES=$(node tests/affected.mjs) || exit 1; [ "$ONLY_SUITES" = all ] && ONLY_SUITES=""
fi
SITE=$1; OUT=$(mktemp -d)
wanted() { [ -z "$ONLY_SUITES" ] && return 0; local w; for w in $ONLY_SUITES; do [[ $1 == "$w"* ]] && return 0; done; return 1; }
run() { local n=$1 code; shift; wanted "$n" || return 0; "$@" > "$OUT/$n.txt" 2>&1; code=$?; echo "$n: exit $code, $(grep -c ^PASS "$OUT/$n.txt") passed"; [ $code = 0 ] || echo "$n" >> "$OUT/failed"; }
part() { run "$1-$2" env ONLY="$2" node "tests/check-$1.mjs" $SITE; }
live() { [ -n "$SITE" ] && run "$@"; }
(for p in menus classic online; do part schnauzer $p; done
 for p in menus,looks road,phone; do part dawn $p; done
 for p in menus phone online; do part arcade $p; done
 for p in menus,daily investigator,events; do part ghost $p; done
 for p in computer online safe last; do part poker $p; done
 for p in menus,two board minis1 sizes2 ends ends2 online; do part party $p; done
 for p in menus,folder phone pc play1 screen; do part rent $p; done
 run cards node tests/check-cards.mjs $SITE
 live live node tests/check-live.mjs "$SITE") &
(for p in touch mouse behind race seek pass; do part schnauzer $p; done
 for p in keys,same news online; do part dawn $p; done
 for p in keys modes; do part arcade $p; done
 for p in ghost online; do part ghost $p; done
 for p in endless new chess more extras; do part boards $p; done
 for p in board2 sizes minis2 minis3 ends3 daily screen; do part party $p; done
 for p in small wide play2 play3 two online; do part rent $p; done
 run sea node tests/check-sea.mjs $SITE
 for p in arcade dawn site; do run languages-$p env ONLY=$p node tests/check-languages.mjs "${SITE:-site}"; done
 live languages node tests/check-languages.mjs "$SITE"
 live live-touch node tests/check-live.mjs "$SITE" --touch) &
wait
run open node tests/check-open.mjs $SITE
run sounds node tests/check-sounds.mjs $SITE
run tabs node tests/check-tabs.mjs $SITE
echo; grep ^FAIL "$OUT"/*.txt | sed "s|$OUT/||" | cut -c1-400
echo "Details: $OUT"
[ ! -e "$OUT/failed" ]
