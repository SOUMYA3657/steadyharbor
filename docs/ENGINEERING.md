# Engineering guide

[Setup](../README.md) · [Recorded results](benchmark.json) · [Publication](PUBLISH.md)

## Components

~~~mermaid
flowchart LR
  User[Browser] --> Local[Guided prompts and exercises]
  User --> Log[Progress and notes]
  Log -->|Recorded progress only| Vault[Optional encrypted browser storage]
  User -->|Explicit query| API[Same origin FastAPI]
  API --> Rules[Screen and validate]
  Rules --> Retrieval[BM25 and optional MiniLM]
  Retrieval --> Sources[Registry readings]
  Retrieval -->|English generation selected| Provider[Ollama or OpenAI]
  Provider --> Checks[Validate draft and source]
  Checks --> Reply[Question or fallback]
  Sources --> Reply
  Site[Static demo] --> Files[Four static files]
~~~

The architecture uses a fixed decision process. No autonomous agent can invoke tools or access personal records. FastAPI serves the web directory and four application endpoints. There are no account tables, legacy migrations or authentication dependencies.

### Retrieval and generation

[Search code](../server/search.py) builds a local corpus from 19 passages and 10 publisher URLs. The index filename depends on the corpus and embedding preprocessing version. The optional model uses single-sentence tokenization without padding, mean pooling and unit normalization. Exact dot products are inexpensive at this scale.

~~~mermaid
sequenceDiagram
  participant C as Browser
  participant A as Guest API
  participant S as Search
  participant M as Provider
  C->>A: Message and optional filtered turns
  alt Rule match
    A-->>C: Fixed response
  else Eligible query
    A->>S: Current or prior topic
    S-->>A: Ranked candidates
    alt No evidence
      A-->>C: Unsupported
    else Library or translated mode
      A-->>C: Catalog excerpt and question
    else Selected English AI
      A->>M: Text plus one reading
      M-->>A: Structured draft
      A-->>C: Accepted question or Library fallback
    end
  end
~~~

BM25 handles exact terms. MiniLM adds a meaning-based ranking. The algorithm adds weighted reciprocal ranks using a denominator of 12 plus the one-based rank. Topic patterns adjust the order. Lexical relevance gates keep unrelated dense matches from winning. Source deduplication diversifies search results. The system needs some recognizable vocabulary and can miss unfamiliar paraphrases. Hindi and Bengali rely on topic mappings and stored translations. The dashboard is primarily English.

The [API](../server/main.py) lets the model choose one of three written acknowledgments and generate an English question. The server checks the ID, question structure and selected risk patterns. The publisher text never comes from the model. A valid citation verifies provenance only. A question can still contain an unsupported assumption. The library remains useful if generation times out or returns a rejected draft.

## Interface contract

Paths are relative to the local server. Requests use same-origin JSON. No token is required.

| Method and path | Contract |
| --- | --- |
| GET /api/v1/health | Process status and keyword or hybrid retrieval |
| GET /api/v1/guest/status | Model availability, provider name and Library availability |
| POST /api/v1/resources/search | query 2–512 characters, language en/hi/bn and limit 1–5. Returns results, mode and optional message. |
| POST /api/v1/guest/chat | message 1–4000 characters, provider library/ollama/openai, language en/hi/bn, style auto/plan/reflect, memory boolean and up to eight history objects with role and content |

~~~powershell
$origin = "http://127.0.0.1:8920/api/v1"
Invoke-RestMethod "$origin/health"
Invoke-RestMethod "$origin/resources/search" -Method Post -ContentType "application/json" -Body '{"query":"sleep","limit":1}'
Invoke-RestMethod "$origin/guest/chat" -Method Post -ContentType "application/json" -Body '{"message":"I keep craving cigarettes after dinner","provider":"library"}'
~~~

Chat returns response, nullable question, citations and mode. Modes include library, generated, fallback, unsupported, blocked and safety. Citations contain an ID, publisher, title, URL and summary. Empty inputs return 422, oversized POST bodies 413, rejected content types or cross-site POSTs 415, exhausted slots or budget 429 and an unavailable selected provider 503. Each process permits four concurrent searches, one AI generation and 20 generation attempts in a rolling minute. These controls are unsuitable as a shared public budget.

### Provider boundaries

HARBOR_AI defaults to off. Ollama uses 127.0.0.1:11434 and OLLAMA_MODEL defaults to qwen2.5:1.5b. Setting HARBOR_AI to openai requires OPENAI_API_KEY in the server environment. OPENAI_MODEL defaults to gpt-4o-mini. No .env injection is needed. External processing can incur charges and provider retention policies apply. The project never switches providers automatically. OpenAI selection was tested with a simulated browser response only. No paid calls were made.

## Personal data model

~~~mermaid
classDiagram
  class Logbook {
    days
    items
  }
  class Record {
    id
    kind
    date
    text
    done
    checks
    level
    coping
  }
  class EncryptedEnvelope {
    v
    salt
    iv
    cipher
  }
  Logbook "1" *-- "0..*" Record
  EncryptedEnvelope ..> Logbook : stores encrypted snapshot
~~~

[Calendar logic and cryptography](../web/vault.js) use local dates. A missed check-in is distinct from mood zero. Goal totals use completion dates. Habits count each checked date. Craving entries use a 1–10 rating and optional note. All entries are user reports. No clinical score is inferred.

[Logbook controls](../web/logbook.js) use temporary memory by default. Saving requires a passphrase of at least 12 characters. Web Crypto derives a 256-bit key with PBKDF2-SHA256, 600,000 iterations and a random 16-byte salt. AES-GCM uses a fresh 12-byte IV per save. Only the encrypted progress envelope persists in localStorage. A new session locks saved data. Deletion removes the saved browser copy. Exported files are readable JSON. There is no remote recovery, automatic inactivity lock or protection against a compromised device or malicious code running in the page.

Quick notes, exercises and chat stay outside the vault. Enabling conversation memory clears existing turns and allows up to eight recent filtered turns, limited to 320 characters each. Contact masking is incomplete. Identifiable text can still be sent. Rule matching cannot guarantee detection of emergencies. Voice input is editable before submission and requires browser support for on-device recognition. Read aloud requires a local voice. Only simulated speech behavior was tested.

## Reproduce the checks

Use a clean checkout, the setup instructions, an active API on 8920 and the static preview on 8921. For an installed Chrome browser set `$env:CHROME="1"`. Otherwise use the Playwright Chromium installer below.

~~~powershell
.venv/Scripts/python -m pip install -r requirements-test.txt
.venv/Scripts/python -m pytest tests -q
.venv/Scripts/python -m ruff check server tools tests
npm ci --ignore-scripts
npm test
npx playwright install chromium
npm run browser
~~~

The browser tests create synthetic screenshots in docs. With Ollama enabled, run `.venv/Scripts/python tools/evaluate.py --live` to replace docs/benchmark.json. Omitting --live measures only Library. Tests cover routing, fabricated IDs, provider isolation, contact masking, multilingual retrieval, calendar calculations, ciphertext tampering, cross-tab deletion, mobile layout widths from 320 to 1280 and static preview isolation. The benchmark is a development regression set and has no clinical interpretation.

## Interview notes and remaining work

- **Why no hosted vector database?** The model compares 19 vectors of 384 dimensions. Measure throughput and index size before introducing an external service.
- **What bug changed retrieval quality?** A tokenizer preset added padding. Treating those positions as real words made unrelated sentences score highly. Disabling padding and rebuilding the index corrected the representation. Short-query gates add a second check.
- **What does fallback measure?** It records model responses that did not reach the user as generated text. Two of four live attempts were accepted. Relevance and unsupported assumptions need independent review on unseen examples.
- **Why a separate site?** A recruiter can inspect a source-linked example without sharing private data. It is a static illustration and cannot demonstrate arbitrary live inference.
- **Before broader use** obtain independent language and clinical review, benchmark more multilingual and adversarial examples, test physical mobile devices, and review logging, abuse controls and deletion behavior with the intended hosting environment.
