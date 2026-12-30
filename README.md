# SteadyHarbor

[Open SteadyHarbor on desktop or mobile](https://steadyharbor.pariasoumyadip95-285.workers.dev)

**A private space for reflection, with a small evidence library and optional local AI.**

SteadyHarbor combines a no-account workspace, a personal logbook and source-linked retrieval. You can use written prompts locally, inspect an educational reading or ask a local language model for a follow-up question. The prototype cannot diagnose, monitor emergencies or replace professional care. Use fictional data when demonstrating it.

[Setup](#run-the-workspace) · [Architecture and API](docs/ENGINEERING.md) · [Results](docs/benchmark.json) · [GitHub and hosting](docs/PUBLISH.md) · [Sources and notices](NOTICE.md)

![The SteadyHarbor desktop workspace with sailboat illustration and daily check-in](docs/home-1280.png)

[Phone layout](docs/home-390.png) · [Static portfolio screenshot](docs/portfolio.png)

## A 90-second tour

1. Select **Stress** in Guided mode. No chat request leaves the browser. Open **Five senses** and resume the exercise after closing it.
2. Change to **Library** and ask “I keep craving cigarettes after dinner”. Read the excerpt and inspect its publisher. Try “How do I cook pasta?” to see abstention.
3. Choose বাংলা and ask “আমার ঘুম হয় না”, or choose हिन्दी and ask “मुझे चिंता है”. The dashboard is primarily English. The Hindi and Bengali summaries are written in advance.
4. With English and local AI enabled, choose **Ollama**. Check whether the result says AI reflection or Library fallback. Both retain server-controlled source details.
5. Open **Demo** for Robin’s fictional week. **Progress** opens the separate personal logbook with daily moods, weekly totals, goals, habits, journal entries, cravings, milestones and optional encrypted storage.

## Run the workspace

Start in this repository’s root. The Windows examples use PowerShell and Python 3.14. Node.js 24 is needed for browser tests and mobile development only. No account, server key, external database or frontend install is required for the basic app.

### First installation

~~~powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements-ml.txt
.venv/Scripts/python -m server.search
~~~

The last command downloads two checksum-verified MiniLM assets on the first run and creates a local index. Rebuild after changing the reading catalog and restart FastAPI. For a lightweight keyword-only install, use `requirements.txt` on a clean checkout and skip the index command. On macOS or Linux replace `.venv/Scripts/python` with `.venv/bin/python`. The bundled setup targets an AVX2-capable CPU for the optional quantized model.

### Start or restart

~~~powershell
.venv/Scripts/python -m uvicorn server.main:api --host 127.0.0.1 --port 8920 --no-access-log
~~~

Open [the workspace](http://127.0.0.1:8920). [Health](http://127.0.0.1:8920/api/v1/health) reports keyword or hybrid retrieval. Use Ctrl+C to stop the terminal server. Do not run two servers on the same port.

### Optional English generation

Install [Ollama](https://ollama.com/download) and start the runtime. Download the model once. Run the following instead of the basic start command.

~~~powershell
ollama pull qwen2.5:1.5b
.\start.ps1 -Provider ollama
~~~

If PowerShell blocks scripts, set `$env:HARBOR_AI="ollama"` and use the uvicorn command above. Confirm [provider status](http://127.0.0.1:8920/api/v1/guest/status) and refresh the workspace. Generation requires an explicit selection in the UI. Set `HARBOR_AI` to `off` to disable generation. See [provider boundaries](docs/ENGINEERING.md) before considering external processing.

### Static portfolio

~~~powershell
python tools/preview.py
python -m http.server 8921 --bind 127.0.0.1 --directory artifacts/preview
~~~

Open [the portfolio](http://127.0.0.1:8921). It replays six fixed reading scenarios using HTML, CSS and two original SVGs. It has no forms, runtime scripts, model or database. The source links open external publisher sites. [Publishing instructions](docs/PUBLISH.md) cover the separate public site and repository.

### Docker and mobile

`docker compose up --build -d --wait` starts a separate keyword-only workspace on [port 8922](http://127.0.0.1:8922). The non-root container has a read-only filesystem and no model key. Stop it with `docker compose down`. Encrypted browser records are specific to their site origin and do not transfer between ports.

The [mobile build](mobile/README.md) packages guided exercises and progress locally with Capacitor. Android synchronization was tested. Device builds and iOS synchronization still require platform verification.

## Evaluation

The [recorded local run](docs/benchmark.json) used ten relevant questions and three unrelated prompts. All ten returned the expected passage and all three unrelated inputs were declined. These are development examples used while tuning the system. Of four local Qwen attempts, two generated questions passed the checks and two returned the cited reading as a fallback. The sample cannot establish real-world safety, clinical effectiveness or a hallucination rate.

The automated suite covers 40 Python tests, three JavaScript tests and eleven Chrome scenarios. See [test instructions, known limitations and interview notes](docs/ENGINEERING.md). npm audits reported no known findings during preparation. Recheck dependencies before deploying.

## Project map

| Directory | Purpose |
| --- | --- |
| [web](web/) | Browser-native JavaScript, private logbook, speech controls and original SVG artwork |
| [server](server/) | FastAPI, BM25, ONNX embeddings, generation adapters and reading registry |
| [tools](tools/) | Evaluation, static preview and release packaging |
| [tests](tests/) | API, retrieval, encryption and browser checks |
| [mobile](mobile/) | Reproducible offline shell for Capacitor |
| [.github/workflows](.github/workflows/) | Continuous integration and explicitly triggered Pages deployment |

The working title is SteadyHarbor. This implementation was written separately using the earlier project’s feature goals. See [provenance and review notes](NOTICE.md). No open-source license has been selected.

## Updating the public website

The Cloudflare Worker serves static assets. Guided chat and multilingual keyword lookup run in the browser. Semantic retrieval and model generation require the separate server edition. This deployment is independent of GitHub pushes.

1. Run `python tools/cloudflare.py` from the repository root.
2. Extract `artifacts/SteadyHarbor-Cloudflare.zip` into a new empty folder. Verify that index.html and _headers are directly inside it.
3. In Cloudflare Workers & Pages, open steadyharbor and choose New deployment. Upload only that extracted folder and deploy.
4. With Chrome and the npm development dependencies installed, verify the public site in PowerShell.

```powershell
$env:CF_TEST_URL = 'https://steadyharbor.pariasoumyadip95-285.workers.dev'
npx playwright test tests/cloudflare.spec.js --workers=1
```
