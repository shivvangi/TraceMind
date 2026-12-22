<div align="center">
  <img src="frontend/public/tracemind-logo.png" alt="TraceMind Logo" width="88" height="88" />
  <h1>TraceMind</h1>
  <p><strong>AI-Powered Production Incident Investigator &amp; Evidence-Grounded Root-Cause Engine</strong></p>
  <p>
    An applied AI engineering platform combining <strong>deterministic log correlation</strong>,
    <strong>structured LLM reasoning (Google Gemini)</strong>, <strong>PII/secret redaction</strong>,
    <strong>prompt-injection sandboxing</strong>, and <strong>database-backed citation verification</strong>
    to turn raw production telemetry into verifiable root-cause hypotheses.
  </p>
</div>

---

## Why TraceMind? (Applied AI Engineering Philosophy)

Dumping raw production logs into a general-purpose LLM fails in real engineering environments for four reasons: **context-window noise**, **hallucinated log citations**, **prompt injection from untrusted log payloads**, and **secret leakage**.

TraceMind solves this with a **hybrid deterministic + LLM investigation pipeline**:

1. **Deterministic Signal Extraction First:** Before any token reaches an LLM, Python parsers and correlators normalize timestamps to UTC, group events by `request_id`/`trace_id`, detect failure patterns (pool exhaustion, timeouts, cascading 500s, error bursts), and separate root-cause candidates from downstream symptoms.
2. **Evidence Retrieval & Redaction Sandbox:** High-signal events are ranked, stripped of secrets (JWTs, Bearer tokens, API keys, DB URIs, passwords), sanitized against prompt-injection directives, and wrapped in `<LOG_DATA>` boundaries.
3. **Structured 5-Role LLM Reasoning:** Google Gemini (`gemini-3.5-flash-lite` via `google-genai`) runs with `temperature=0.1` and strict **Pydantic JSON schema enforcement** (`InvestigationLLMOutput`).
4. **Zero-Hallucination Citation Validation Gate:** Every cited `event_id` returned by the model is verified against the incident's actual database rows (`validate_and_repair_citations`). Invalid citations are rejected or repaired; if failure evidence is absent, the system **abstains** rather than guessing.

---

## AI Investigation Pipeline Architecture

```mermaid
flowchart LR
    A["Raw Logs / Live WS Stream"] --> B["Log Parser & UTC Normalizer"]
    B --> C["Deterministic Correlator"]
    C --> D{"Failure Signal?"}
    D -- "No" --> E["Abstain: Insufficient Evidence"]
    D -- "Yes" --> F["Evidence Ranker & Secret Redactor"]
    F --> G["Gemini Structured 5-Role LLM"]
    G --> H["DB Citation Validator & Repair"]
    H --> I["Ranked Hypotheses + MD/PDF Reports"]
```

### Core AI Engineering Components

| AI Capability | Implementation | File |
|---|---|---|
| **Modular LLM Provider** | Abstract `LLMProvider` with `GeminiProvider` (`google-genai`, structured JSON schema, bounded retries) and `DeterministicMockProvider` for repeatable CI testing | [`llm_provider.py`](backend/app/services/investigation/llm_provider.py) |
| **5-Role Reasoning Prompt** | Unified structured prompt: *Incident Summarizer*, *Evidence Analyst*, *Hypothesis Generator*, *Recommendation Writer*, *Report Composer* | [`llm_provider.py`](backend/app/services/investigation/llm_provider.py) |
| **Evidence Selection & Redaction** | Prioritizes root-cause candidates & `ERROR`/`CRITICAL` events; redacts secrets & neutralizes prompt-injection attempts | [`redactor.py`](backend/app/services/retrieval/redactor.py) |
| **Citation Grounding & Abstention** | Validates every `event_id` against PostgreSQL/SQLite; repairs or rejects ungrounded citations; enforces abstention when evidence is insufficient | [`investigator.py`](backend/app/services/investigation/investigator.py) |
| **Deterministic Correlator** | Groups by `request_id`/`trace_id`, detects `db_pool_exhaustion`, `connection_timeout`, `cascading_http_500`, `repeated_exception`, and `error_spike` | [`correlator.py`](backend/app/services/correlation/correlator.py) |
| **Real-Time AI Streaming** | Streams ingested logs and live AI investigation lifecycle (`RUNNING` → `COMPLETED`) over WebSockets | [`ws_manager.py`](backend/app/services/realtime/ws_manager.py) |

---

## Screenshots

### Operations Dashboard & Spotlight
![Operations Dashboard](docs/screenshots/dashboard.png)

### 3-Pane Investigation Workspace
![Investigation Workspace](docs/screenshots/workspace.png)

### Incidents Management
![Incidents Management](docs/screenshots/incidents.png)

### Evidence Explorer
![Evidence Explorer](docs/screenshots/evidence.png)

### Editorial Postmortem Reports
![Reports](docs/screenshots/reports.png)

---

## Key Platform Capabilities

- **Multi-Format Log Parsing:** Plain-text, JSON Lines (`.jsonl`), and `.json` arrays with UTC normalization, malformed-line reporting, and original `filename:line_number` provenance.
- **Ranked Root-Cause Hypotheses:** Up to 3 ranked hypotheses per incident with qualitative confidence (`HIGH` / `MEDIUM` / `LOW`), clickable supporting & contradicting evidence links, verification steps, and candidate regression tests.
- **Real-Time Ingestion & WebSockets:** `POST /api/incidents/{id}/ingest` parses, correlates, persists, and broadcasts incoming logs live to connected browsers (`WS /api/ws/live`, `WS /api/ws/incidents/{id}`).
- **Postmortem Report Export:** Generates 13-section **Markdown (`.md`)** and **PDF (`.pdf`)** investigation reports grounded in verified citations.
- **Frosted-Glass Interactive UI:** Floating pill-dock navigation, `Space Grotesk` + `Plus Jakarta Sans` + `JetBrains Mono` typography, sliding spotlight carousel, `⌘K` command palette, and a cursor-reactive particle field.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **AI & ML Engineering** | Google Gemini API (`google-genai`), Pydantic v2 structured outputs, prompt-injection sandboxing, deterministic correlation |
| **Backend** | Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, ReportLab, WebSockets |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide React, React Router, Axios |
| **Database** | PostgreSQL 16 (Docker Compose) · SQLite fallback for local development & CI |

---

## Quick Start

### Option 1: Docker Compose (PostgreSQL + Backend + Frontend)
```bash
cp .env.example .env
# Add your GEMINI_API_KEY in .env
docker compose up --build
```
- **Frontend:** http://localhost:5173
- **Backend Swagger UI:** http://localhost:8000/docs

### Option 2: Local Development (Python venv + npm)

1. **Configure environment (`backend/.env`):**
   ```env
   DATABASE_URL=sqlite:///./tracemind.db
   AI_PROVIDER=gemini
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   *(Obtain a key from [Google AI Studio](https://aistudio.google.com/apikey). If omitted, TraceMind falls back to `DeterministicMockProvider`.)*

2. **Start the Backend:**
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m alembic upgrade head
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
   ```

3. **Start the Frontend:**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

---

## API & Live Streaming Reference

| Method & Path | Purpose |
|---|---|
| `GET /api/health` | Public health check |
| `GET /api/dashboard` | Live metrics, severity distribution, AI investigation runs, recent files |
| `POST /api/incidents` · `GET /api/incidents` | Create or search/filter/paginate incidents |
| `GET /api/incidents/{id}` · `PATCH` · `DELETE` | Inspect, update status/severity, or delete an incident |
| `POST /api/incidents/{id}/files` | Upload & parse `.log`, `.txt`, `.jsonl`, `.json` files |
| `POST /api/incidents/{id}/ingest` | Real-time log ingestion webhook (parses & broadcasts via WS) |
| `POST /api/incidents/{id}/simulate-stream` | Stream sample production logs line-by-line & auto-investigate |
| `GET /api/incidents/{id}/events` | Filter normalized events by severity, service, request/trace ID, time |
| `POST /api/incidents/{id}/investigations` | Run correlation + Gemini AI investigation + citation validation |
| `GET /api/investigations/{id}/report` | Export `markdown`, `pdf`, or `json` report |
| `POST /api/investigations/{id}/feedback` | Submit engineer accuracy rating & notes |
| `WS /api/ws/live` · `WS /api/ws/incidents/{id}` | Real-time dashboard & timeline WebSocket streams |

---

## Security & AI Safety Controls

- **Secret Redaction:** Redacts Bearer tokens, JWTs, API keys (`AIza...`, `sk-...`, `ghp_...`, `AKIA...`), passwords, and Postgres URIs before external LLM calls.
- **Prompt-Injection Defense:** Wraps untrusted log excerpts in `<LOG_DATA>` delimiters and filters directive-override phrases.
- **Citation Integrity:** Rejects or repairs any LLM-generated `event_id` that does not exist in the current incident's database rows.
- **API-Key Guard & Headers:** Optional `TRACEMIND_API_KEY` (`X-API-Key` / `?api_key=`) on all `/api/*` and WebSocket endpoints, plus `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy`.

---

## Automated Testing & Evaluation

```powershell
# Backend (9 tests: parsing, correlation, redaction, prompt injection, citation validation, REST + WebSocket, auth)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend (3 tests + TypeScript/Vite production build)
cd frontend
npm test
npm run build
```

See [docs/architecture.md](docs/architecture.md), [docs/security.md](docs/security.md), and [docs/evaluation.md](docs/evaluation.md) for detailed architecture and evaluation notes.
