"""Build only the assets intended for Cloudflare Pages."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json

root = Path(__file__).resolve().parents[1]
web = root / "web"
out = root / "artifacts"
out.mkdir(exist_ok=True)
catalog = json.loads((root / "server/readings.json").read_text(encoding="utf8"))
assets = {name: (web / name).read_bytes() for name in
          "app.js logbook.js vault.js rules.js index.html style.css crest.svg bay.svg".split()}
assets["runtime.js"] = (root / "tools/library.js").read_text(encoding="utf8").replace(
    "/*READINGS*/[]", json.dumps(catalog, ensure_ascii=False))
assets["_headers"] = """/*
  Content-Security-Policy: default-src 'self'; connect-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), geolocation=(), microphone=(self)
  Cache-Control: no-cache
"""
with ZipFile(out / "SteadyHarbor-Cloudflare.zip", "w", ZIP_DEFLATED) as bundle:
    for name, body in assets.items():
        bundle.writestr(name, body)
print(bundle.filename)
