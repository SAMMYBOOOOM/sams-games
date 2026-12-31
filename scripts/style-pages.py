"""Adds the site's header, styles and night mode to the generated game and manual pages.

Usage: style-pages.py SITE_FOLDER
"""
import pathlib
import re
import sys

root = pathlib.Path(sys.argv[1]) / "puzzles"
HEAD = '<meta name="viewport" content="width=device-width,initial-scale=1">\n<script src="/assets/words.js"></script>\n<script src="/assets/lang.js"></script>\n<script src="/assets/theme.js"></script>\n'
CSS = '<link rel="stylesheet" href="/assets/site.css">\n'
BAR = ('<div class="bar"><nav><a href="/">Sam\'s Games</a> / <a href="/puzzles/">Puzzles</a></nav>'
       '<button type="button" data-theme-toggle>Theme</button></div>\n')


def replace_once(text, old, new, where):
    if text.count(old) != 1:
        raise SystemExit(f"{where}: expected exactly one {old!r}; has the upstream page changed?")
    return text.replace(old, new)


for page in sorted((root / "play").glob("*.html")):
    s = page.read_text(encoding="ascii")
    s = replace_once(s, '<script defer', HEAD + '<script src="/assets/rules.js"></script>\n<script src="/assets/board.js"></script>\n<script src="/assets/touch.js"></script>\n<script defer', page)
    s = replace_once(s, "</head>", CSS + '<link rel="stylesheet" href="/assets/game.css">\n</head>', page)
    s = replace_once(s, "<body>\n", "<body>\n" + BAR, page)
    # Upstream's own "fit the page" layout: a container with this id, and no drag-to-resize handle.
    s, n = re.subn(r'<div id="resizable">\s*(<canvas.*?</canvas>)\s*(<div id="statusbar"></div>)\s*<svg.*?</svg>\s*</div>',
                   r'<div id="puzzlecanvascontain">\1</div>\n  \2', s, flags=re.S)
    if n != 1:
        raise SystemExit(f"{page}: board layout not found")
    # Upstream's own rules, so that lang.js can swap in ours in other languages.
    s, n = re.subn(r'<hr>\s*(<p>.*?)(<p align="center">\s*<a href="\.\./doc/)', r'<div id="rules">\n\1</div>\n\2', s, flags=re.S)
    if n != 1:
        raise SystemExit(f"{page}: rules not found")
    page.write_text(s, encoding="ascii", newline="\n")

for page in sorted((root / "doc").glob("*.html")):
    s = page.read_text(encoding="ascii")
    s = replace_once(s, "</head>", HEAD + CSS + "</head>", page)
    s = replace_once(s, "<body>\n", "<body>\n" + BAR + '<div class="wrap">\n', page)
    s = replace_once(s, "</body>", "</div>\n</body>", page)
    page.write_text(s, encoding="ascii", newline="\n")
