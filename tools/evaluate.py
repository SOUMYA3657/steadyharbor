"""Exercise a local server with fictional messages. No provider switching."""

import json
import sys
from pathlib import Path
from time import perf_counter

import httpx

cases = [
    ("I keep craving cigarettes after dinner", "smoking"),
    ("News makes me stressed", "stress"),
    ("I feel alone and need peer support", "peer"),
    ("I drank again", "setback"),
    ("sleep diary", "diary"),
    ("alcohol triggers", "alcohol"),
    ("my brother drinks", "family"),
    ("मुझे चिंता है", "anxiety"),
    ("আমার ঘুম হয় না", "sleep"),
    ("I need outpatient counseling", "care"),
    ("How do I cook pasta?", None),
    ("bananas", None),
    ("sports betting", None),
]
report = []
with httpx.Client(
    base_url="http://127.0.0.1:8920/api/v1/", timeout=40, trust_env=False
) as c:
    engine = c.get("health").raise_for_status().json()["retrieval"]
    modes = ["library"]
    if "--live" in sys.argv:
        if c.get("guest/status").raise_for_status().json()["provider"] != "ollama":
            raise SystemExit("Local Ollama required")
        modes.append("ollama")
    for mode in modes:
        for text, expected in cases if mode == "library" else cases[:4]:
            start = perf_counter()
            lang = "hi" if "चिंता" in text else "bn" if "ঘুম" in text else "en"
            result = (
                c.post(
                    "guest/chat",
                    json={"message": text, "provider": mode, "language": lang},
                )
                .raise_for_status()
                .json()
            )
            ms = round(1000 * (perf_counter() - start))
            found = result["citations"][0]["id"] if result["citations"] else None
            ok = found == expected and (
                expected is not None or result["mode"] == "unsupported"
            )
            report.append(
                dict(
                    input=text,
                    provider=mode,
                    retrieval=engine,
                    expected=expected,
                    matched=ok,
                    ms=ms,
                    **result,
                )
            )
            print(mode, result["mode"], expected, found, ms)
out = Path(__file__).resolve().parents[1] / "docs" / "benchmark.json"
out.write_text(json.dumps(report, indent=2, ensure_ascii=False), "utf8")
if not all(row["matched"] for row in report):
    raise SystemExit("Review mismatches")
