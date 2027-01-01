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

In colour pictures a found one bursts into confetti and is gone, as Sam's sample does. In the colouring book (Sam's idea too) he is coloured in and stays.

**Cards in the race.** Tricks go to whoever is ahead and isn't busy with one already: mist (wipe it off), lights out, mirror, muddy paws (tap them off), and Malou. Help is for yourself: good nose, dog whistle, treats, raincoat (sends the next trick back). Squirrel moves three for everyone. Whoever is behind draws more tricks, and gets a card faster when 2 or more behind. The last four count double.

**Treats in hide and seek.** Smaller 1 or 2, fainter 1, running away once 2, a patch of mist 2, Malou 1. Each one found gives the finder 2 points, and each one somebody misses gives whoever hid him 2.

**Malou** is a friend's Papillon, and the decoy. Sam chose Malou in place of a cat and then a fox. Malou never appears in the other ways to play, and is told apart by the butterfly ears and having no beard.

## Moving must never cost a heart

Sam's rule. In `stage.js` a tap only counts if one finger went down and up on the same spot. These are never wrong taps: sliding, pinching, a second finger, a finger that stops a gliding picture, a long press, a touch the phone took back, and anything just after coming back to the page. A clumsy tap (it moved a little, or came right after a pinch) can find one but never counts as wrong. `check-schnauzer.mjs` tries all of these with real touches. The phone's back gesture only pauses.

## Parts

| File in `site/schnauzer/` | What it does |
| --- | --- |
| `pen.js` | Random numbers, colours and shapes |
| `things.js`, `outside.js` | About 150 drawn objects, animals and children |
| `scenes.js` | 12 places, and `paint({ place, seed, style })`, which draws the same picture in every browser and on the server |
| `dogs.js` | The Schnauzers: 11 poses, with ears, hair, mouths, clothes, hats and toys chosen by a number, and Malou |
| `hide.js` | Where one can hide, how hard it is, whether a place somebody chose is fair, and whether a tap hits |
| `rules.js` | The rules of everything. `view(g, p)` is all that player p may know |
| `computer.js` | The computer players |
| `session.js` | A game that runs in the browser, without the server |
| `stage.js` | The picture on the screen: fingers, zooming, confetti, mist and the other tricks |
| `editor.js` | Hiding your own |
| `schnauzer.js`, `schnauzer.css`, `words.js`, `art.js` | The page, its wording and small pictures |
| `starter.json` | The first pictures, for a new server and as a fallback |
| `sounds/` | Four short clips of Happy, 20 KB in all |
| `card-server/schnauzer.mjs`, `pictures.mjs` | Online rooms, and the work at night |

A picture is only a place, a number and where the Schnauzers are, so a whole night is small. Nothing is stored as an image.

**After changing how any picture is drawn**, raise `VERSION` in `scenes.js` and run `node card-server/pictures.mjs starter` (a minute). Otherwise old recipes would be drawn with the Schnauzers in the wrong places. A test notices if this was forgotten. Nights made with another version aren't offered, so a night's pictures may be missing until the next run.

## New pictures every night

`pictures.service` runs last, after the painter, the puzzles and the maps. It tries pictures for 40 minutes and keeps the best ones that are unlike each other: 24 and the picture of the day, and 24 for playing together. The page offers the last seven nights. When all are finished, "Surprise me" draws new ones in the browser, so nobody runs out. To run it by hand for a minute:

    sudo systemctl edit --runtime pictures   # Environment=MINUTES=1
    sudo systemctl start pictures
    sudo journalctl -u pictures -n 20

## Fairness

`scripts/balance-schnauzer.mjs race 1200` and `seek 40` play games between computers. On 1 January 2027, always having one card against someone with the usual cards won 43 to 52%, except treats, 61%. In hide and seek large ones were found about 80% of the time, medium 70%, small 58%, running ones 48% and ones in mist 28 to 44%. With people it may differ.

## Private

Sam's videos, photos and screenshots are not in this repo, and nor are the photos of Malou. Only the four clips are, with nothing else in the files.
