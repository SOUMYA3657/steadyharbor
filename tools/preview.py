"""Build the static-only portfolio from a fixed set of public examples."""

import json
from html import escape
from pathlib import Path
from shutil import copyfile
from urllib.parse import urlparse

root = Path(__file__).resolve().parents[1]
out = root / "artifacts" / "preview"
if out.is_symlink() or out.parent.is_symlink():
    raise ValueError("Output must be a regular directory")
out.mkdir(parents=True, exist_ok=True)
files = {"index.html", "style.css", "bay.svg", "crest.svg"}
for p in out.iterdir():
    if p.name not in files or p.is_symlink() or not p.is_file():
        raise ValueError("Unexpected file in static output")
for file in files - {"index.html"}:
    copyfile(root / "web" / file, out / file)
readings = {
    r["id"]: r
    for r in json.loads((root / "server" / "readings.json").read_text("utf8"))
}
choices = [
    ("smoking", "en", "I keep craving cigarettes after dinner"),
    ("stress", "en", "News makes me stressed"),
    ("family", "en", "My brother drinks. How can I listen?"),
    ("anxiety", "hi", "मुझे चिंता है"),
    ("sleep", "bn", "আমার ঘুম হয় না"),
    (None, "en", "How do I cook pasta?"),
]
cards = []
for key, language, text in choices:
    answer = (
        "<p>Outside the library’s scope. No source or generated answer is offered.</p>"
    )
    if key:
        r = readings[key]
        url = urlparse(r["url"])
        if url.scheme != "https" or url.netloc not in {
            "smokefree.gov",
            "www.cdc.gov",
            "www.samhsa.gov",
            "www.nimh.nih.gov",
        }:
            raise ValueError("Review source address")
        answer = f'<p>{escape(r[language])}</p><a target="_blank" rel="noreferrer" href="{escape(r["url"])}">{escape(r["publisher"])} · {escape(r["title"])} ↗</a>'
    opened = " open" if not cards else ""
    cards.append(
        f'<details lang="{language}" name="examples"{opened}><summary>{escape(text)}</summary>{answer}</details>'
    )
page = (
    """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><title>SteadyHarbor · Interactive portfolio</title>
<link rel="icon" href="crest.svg"><link rel="stylesheet" href="style.css"></head>
<body><header><div class="bar shell"><div class="brand"><img src="crest.svg" alt="" width="40">SteadyHarbor</div><small>PORTFOLIO</small></div></header>
<main class="shell"><section id="welcome"><small>RECOVERY COMPANION</small><h1>Take a breath.<br><em>Find your bearings.</em></h1><p>Explore the evidence behind a reply.</p></section>
<div id="desk"><section class="panel"><small>LIBRARY PREVIEW</small><h2>Choose a question</h2>
<p>Six fictional examples. Select a question to inspect the reading or see the library decline it.</p>"""
    + "".join(cards)
    + """</section>
<aside><section class="panel calm"><small>BEHIND THE RESULTS</small><h2>From words to evidence</h2>
<p>The full app combines keyword ranking and sentence embeddings, then checks for a relevant source. English chat can add a question from a local language model.</p>
<p>This static preview uses preselected readings. It collects no personal entries and makes no AI calls.</p></section>
<section class="panel"><small>PRIVATE BY DESIGN</small><h2>Your space, your choice</h2><p>The full workspace offers optional encrypted progress saving. Personal logs stay separate from chat.</p></section></aside></div>
<footer>Educational project · No clinical care or emergency monitoring · Links open publisher websites</footer></main></body></html>"""
)
(out / "index.html").write_text(page, "utf8")
print("Built four static assets in", out)
