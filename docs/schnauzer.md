# Sit. Stay. Hide.

`/schnauzer/` is a hidden-picture game in the spirit of the many "find the cat" games: Schnauzers are drawn as thin outlines all over a busy picture, and you tap each one. Sam approved the plan, the name and the look on 1 January 2027. The star is Happy, Sam's own Schnauzer: he sniffs out hints, and the barks are his.

## Ways to play

| Where | What |
| --- | --- |
| Classic | The first tab. Find them all, at your own pace. 3 hints, and one more for every 5 found. Options: 5 hearts (off at first), unlimited hints, three levels, colour pictures, the colouring book or both. An unfinished picture is kept in the browser |
| Picture of the day | One a day, the same for everyone. The result can be shared |
| Race | 2 to 6. Everyone sees the same picture, and the first tap gets him. Three finds bring a card. Against the computer or online |
| Hide and seek | 2 to 6, for 1, 3 or 5 rounds. Everyone hides five in the same picture and spends ten treats, then looks for the others'. Against the computer, online, or passing one phone around |
| Together | Online, one picture and shared hints |

## Half behind things

Sam's idea: a Schnauzer may be partly behind something, such as his head in the window and his body behind the curtain, but at least 60% of him always shows. About 20, 35 and 50% of them are on the three levels. His face always shows, except when a player hides him.

A picture is a list of shapes from back to front, and every thing in it has its own stretch of that list. A dog with `u` is drawn just before shape `u`, so everything from there on is in front of him. In a thing's drawing, `p.cut()` marks a place where he fits in between, such as before a blanket or the front of a tent. Walls and floors are `p.ground()`: nobody is behind those. `behind(scene, dog)` in `hide.js` lists what he could be behind at his place. On the screen he is painted on a small sheet of his own and everything in front is cut out of it (`drawBehind` in `stage.js`). When he is found he jumps out in front.

## Found ones

In colour pictures a found one bursts into confetti and is gone, as Sam's sample does. In the colouring book (Sam's idea too) he is coloured in and stays.

**Cards in the race.** Tricks go to whoever is ahead and isn't busy with one already: zoomies (a pack runs across the screen; tap one to shoo him off), lights out, mirror, muddy paws (tap them off), and Malou. Help is for yourself: good nose, dog whistle, treats, raincoat (sends the next trick back). Squirrel moves three for everyone. Whoever is behind draws more tricks, and gets a card faster when 2 or more behind. The last four count double.

**Treats in hide and seek.** Smaller 1 or 2, fainter 1, behind something 1, running away once 2, Malou 1. Mist was removed from both ways to play on 1 January, as Sam found it weird. Each one found gives the finder 2 points, and each one somebody misses gives whoever hid him 2.

**Malou** is a friend's Papillon, and the decoy. Sam chose Malou in place of a cat and then a fox. Malou never appears in the other ways to play, and is told apart by the butterfly ears and having no beard.

## The computers

Sam won races too easily on Hard, so the computers now have their own choice beside the difficulty of the pictures: easy, normal, hard, champion, and against the computer also "Like you". To find all 20 in a picture alone they need about 2½ minutes, 85 seconds, 55 and 35. The old Hard is now Normal. In hide and seek they are about as good as they were, with champion on top.

"Like you" measures how quick the player was in each race and plays that well in the next (`measure` in `computer.js`, `watch` in `session.js`). It knows how hard each one was to see and which tricks were on, and keeps one number in the browser. In tests it came within about 10% of the real speed, and the player won 42 to 55% of the races.

## Moving must never cost a heart

Sam's rule. In `stage.js` a tap only counts if one finger went down and up on the same spot. These are never wrong taps: sliding, pinching, a second finger, a finger that stops a gliding picture, a long press, a touch the phone took back, and anything just after coming back to the page. A clumsy tap (it moved a little, or came right after a pinch) can find one but never counts as wrong. `check-schnauzer.mjs` tries all of these with real touches. The phone's back gesture only pauses.

## Parts

| File in `site/schnauzer/` | What it does |
| --- | --- |
| `pen.js` | Random numbers, colours and shapes |
| `things.js`, `outside.js`, `more.js` | About 200 drawn objects, animals and children. `more.js` has those made to be half behind, and all for the newest places |
| `scenes.js` | 16 places, and `paint({ place, seed, style })`, which draws the same picture in every browser and on the server |
| `dogs.js` | The Schnauzers: 15 poses, with ears, hair, mouths, clothes, hats and toys chosen by a number, and Malou |
| `hide.js` | Where one can hide, how hard it is, whether a place somebody chose is fair, and whether a tap hits |
| `rules.js` | The rules of everything. `view(g, p)` is all that player p may know |
| `computer.js` | The computer players |
| `session.js` | A game that runs in the browser, without the server |
| `stage.js` | The picture on the screen: fingers, zooming, confetti and the tricks |
| `editor.js` | Hiding your own |
| `schnauzer.js`, `schnauzer.css`, `words.js`, `art.js` | The page, its wording and small pictures |
| `starter.json` | The first pictures, for a new server and as a fallback |
| `sounds/` | Four short clips of Happy, 20 KB in all |
| `card-server/schnauzer.mjs`, `pictures.mjs` | Online rooms, and the work at night |

A picture is only a place, a number and where the Schnauzers are, so a whole night is small. Nothing is stored as an image.

**After changing how any picture is drawn**, raise `VERSION` in `scenes.js` and run `node card-server/pictures.mjs starter` (a minute). Otherwise old recipes would be drawn with the Schnauzers in the wrong places. A test notices if this was forgotten. Nights made with another version aren't offered, so a night's pictures may be missing until the next run.

## Adding to it

Everything is drawn in code, with the few shapes of `pen.js`: `rect`, `oval`, `path`, `line`, and `p.c("cloth")` for a colour from the picture's own set.

| To add | Do this |
| --- | --- |
| A thing | `def(name, width, height, draw)` in `more.js`, drawn from the middle of its foot upwards. If it hangs, draw it from its top edge down. Big flat areas are where Schnauzers hide. Put `p.cut()` where one fits in between, such as before a blanket. Then put its name in the lists of some places in `scenes.js` |
| A place | `PLACES` in `scenes.js`, and its name in `words.js` in all three languages. Wall and floor go in `p.ground()` |
| A pose | `SIDE` in `dogs.js`: the body, and where the head goes (`neck`). Its name goes under `things` in `words.js` |
| Something to wear | `SIDE_EXTRA` and `FRONT_EXTRA` in `dogs.js`, and its name in `words.js`. If it sits on top of the head, add it to `HATS`, and if he holds it in his mouth, to `MOUTH` |
| A card for the race | `CARDS` in `rules.js`, `WORSE` and `BEST` in `computer.js`, `SIGN` in `schnauzer.js`, its words, and `trick()` in `stage.js` if it changes the screen |

Then, in this order:

1. Look at it: `node scripts/look-schnauzer.mjs OUT.png things bed kennel`, or `dogs howl chef`, `pictures theatre:3:normal`, `behind camp:9:hard`. Show Sam such a sheet before building on it.
2. Raise `VERSION` in `scenes.js` and run `node card-server/pictures.mjs starter`. A card doesn't need this.
3. `npm test` in `card-server/`. It fails if an album name, a word or a language is missing, or if a pose or a piece of clothing never comes up (then raise `VARIETY`).
4. A minute of the night's work with the server's memory limit, as in [nightly.md](nightly.md).
5. After a card or anything about hiding: `scripts/balance-schnauzer.mjs`. Then `ONLY=speed node tests/check-schnauzer.mjs`, which measures a slow phone.

**What Sam likes here:** simple thin outlines, only a small tuft of hair, nobody upside down, few people, and lots of variety. Spiky hair, a cat, an upside-down dog and mist were all taken out again.

## New pictures every night

`pictures.service` runs last, after the painter, the puzzles and the maps. It tries pictures for 40 minutes and keeps the best ones that are unlike each other: 24 and the picture of the day, and 24 for playing together. The page offers the last seven nights. When all are finished, "Surprise me" draws new ones in the browser, so nobody runs out. To run it by hand for a few minutes, see [nightly.md](nightly.md).

## Fairness

`scripts/balance-schnauzer.mjs race 360`, `people 150` and `seek 60` play games between computers, and can run side by side in about a minute. On the evening of 1 January 2027, always having one card against someone with the usual cards won 41 to 53%, and the squirrel, which helps everybody, 38%. How often people of different speeds beat one computer:

| Finds all 20 alone in | Easy | Normal | Hard | Champion | Like you |
| --- | --- | --- | --- | --- | --- |
| 119 s | 68% | 23% | 2% | 0% | 44% |
| 77 s | 93% | 54% | 10% | 1% | 43% |
| 59 s | 99% | 86% | 38% | 10% | 46% |
| 46 s | 100% | 96% | 64% | 24% | 42% |
| 35 s | 100% | 98% | 84% | 54% | 55% |

In hide and seek with 3 players, easy computers found 62% of them, normal 76%, hard 86% and champion 94%. Being behind something makes one a few percent harder to find, so 1 treat is a fair price. With people all of this may differ.

## Private

Sam's videos, photos and screenshots are not in this repo, and nor are the photos of Malou. Only the four clips are, with nothing else in the files.
