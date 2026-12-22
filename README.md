<div align="center">
  <img src="frontend/public/tracemind-logo.png" alt="TraceMind Logo" width="84" height="84" />
  <h1>TraceMind</h1>
  <p><strong>AI-Powered Production Incident Investigator</strong></p>
  <p>
    Transform raw application logs into chronological timelines, deterministic event correlations,
    evidence-grounded root-cause hypotheses, and exportable engineering postmortems.
  </p>
</div>

---

## Core Principle

> **Every AI-generated conclusion must be traceable to actual evidence from uploaded or streamed logs.**
> TraceMind never fabricates log events, timestamps, request IDs, or evidence references, and never automatically modifies production systems.

---

## Key Features

- **Multi-Format Log Parsing Engine** — Parses plain-text logs, JSON Lines (`.jsonl`), and `.json` arrays; normalizes timestamps to UTC and severities (`DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`); preserves original filenames, line numbers, and raw log lines; and reports malformed lines rather than discarding them.
- **Deterministic Correlation** — Groups events by `request_id`, `trace_id`, service, and time windows; detects DB connection pool exhaustion, connection timeouts, cascading HTTP 500 bursts, repeated exceptions, and error spikes; and separates root-cause candidates from downstream symptoms.
- **5-Role AI Investigation Pipeline (Google Gemini)** — Structured JSON workflow acting as *Incident Summarizer*, *Evidence Analyst*, *Hypothesis Generator*, *Recommendation Writer*, and *Report Composer* (`gemini-3.5-flash-lite` via `google-genai`, with a deterministic fallback when no API key is set).
- **Strict Citation Validation** — Verifies every cited `event_id` against the database before rendering; rejects or repairs invalid citations; and returns `"Insufficient evidence to determine the root cause."` when logs lack failure signals.
- **Real-Time WebSocket Streaming & Live Ingestion** — Stream live log lines from any service via `POST /api/incidents/{id}/ingest` or test with **Simulate Live Stream** over `WS /api/ws/live` and `WS /api/ws/incidents/{id}`.
- **Three-Pane Diagnostic Workspace** — Left navigation (files, services, request groups), center chronological timeline with filters and expandable raw entries, and right inspector for evidence and ranked hypotheses.
- **Engineering Reports** — One-click **Markdown (`.md`)** and **PDF (`.pdf`)** report downloads plus copy-to-clipboard actions.
- **Modern Translucent Light UI** — Floating pill-dock navigation, `Space Grotesk` + `Plus Jakarta Sans` + `JetBrains Mono` typography, frosted-glass cards, sliding incident spotlight carousel, and a cursor-reactive blue/purple particle field.

---

## Screenshots

> Drop your screenshots into `docs/screenshots/` with the filenames below to display them here.

| Operations Dashboard & Spotlight | 3-Pane Investigation Workspace |
| :---: | :---: |
| ![Operations Dashboard](docs/screenshots/dashboard.png) | ![Investigation Workspace](docs/screenshots/workspace.png) |

| Evidence Explorer | Editorial Postmortem Reports |
| :---: | :---: |
| ![Evidence Explorer](docs/screenshots/evidence.png) | ![Reports](docs/screenshots/reports.png) |

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS v4, Lucide React, Recharts, React Router, Axios |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, ReportLab |
| **Database** | PostgreSQL 16 (Docker Compose) · SQLite fallback for local development & tests |
| **AI Provider** | Google Gemini API (`google-genai`) · Modular `LLMProvider` interface |
| **Realtime** | Native FastAPI WebSockets (`WS /api/ws/live`, `WS /api/ws/incidents/{id}`) |

---

## Project Structure

```text
TraceMind/
├── backend/
│   ├── alembic/                  # Database migrations (9-table normalized schema)
│   ├── app/
│   │   ├── api/                  # REST & WebSocket endpoints (/api/*)
│   │   ├── core/                 # Config, DB session, API-key security
│   │   ├── models/               # SQLAlchemy ORM models
│   │   ├── schemas/              # Pydantic request/response schemas
│   │   └── services/
│   │       ├── ingestion/        # Safe upload validation & SHA-256 storage
│   │       ├── parsing/          # Plain-text & JSONL/JSON log parser
│   │       ├── correlation/      # Deterministic grouping & pattern detection
│   │       ├── retrieval/        # Secret redaction & prompt-injection defense
│   │       ├── investigation/    # Gemini provider, citation validator, MD/PDF reports
│   │       └── realtime/         # WebSocket connection manager
│   └── tests/                    # Pytest suite
├── frontend/
│   ├── public/                   # Brand logo & favicon (tracemind-logo.png)
│   └── src/
│       ├── components/           # Layout, NavIcons, ParticleBackground, StatusBadge
│       ├── pages/                # 8 application views
│       ├── services/             # Typed Axios API & WebSocket helpers
│       ├── types/                # TypeScript domain interfaces
│       └── test/                 # Vitest + Testing Library suite
├── sample_data/
│   ├── incidents/                # Built-in demo scenarios (DB pool exhaustion, ambiguous)
│   └── custom_tests/             # Redis OOM, JWT rotation failure, noise logs
├── docs/                         # Architecture, security, evaluation, screenshots
├── docker-compose.yml
└── .env.example
```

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
   *(Get a key from [Google AI Studio](https://aistudio.google.com/apikey). If omitted, TraceMind falls back to its deterministic analyzer.)*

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

## API Overview

| Method & Path | Purpose |
|---|---|
| `GET /api/health` | Public health check |
| `GET /api/dashboard` | Live metrics, severity distribution, investigation runs, recent files |
| `POST /api/incidents` · `GET /api/incidents` | Create or search/filter/paginate incidents |
| `GET /api/incidents/{id}` · `PATCH` · `DELETE` | Inspect, update status/severity, or delete an incident |
| `POST /api/incidents/{id}/files` | Upload & parse `.log`, `.txt`, `.jsonl`, `.json` files |
| `POST /api/incidents/{id}/ingest` | Real-time log ingestion webhook (parses & broadcasts via WS) |
| `POST /api/incidents/{id}/simulate-stream` | Stream sample production logs line-by-line in real time |
| `GET /api/incidents/{id}/events` | Filter normalized events by severity, service, request/trace ID, time |
| `POST /api/incidents/{id}/investigations` | Run correlation + AI investigation + citation validation |
| `GET /api/investigations/{id}/report` | Export `markdown`, `pdf`, or `json` report |
| `POST /api/investigations/{id}/feedback` | Submit engineer accuracy rating & notes |
| `WS /api/ws/live` · `WS /api/ws/incidents/{id}` | Real-time dashboard & timeline WebSocket streams |

### Live Log Ingestion Example
```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:8000/api/incidents/<INCIDENT_ID>/ingest" `
  -ContentType "application/json" `
  -Body '{"raw":"2026-12-23 03:15:00 ERROR [payment-service] Timeout calling Stripe API request_id=req-999","source_name":"prod.log"}'
```

---

## Security & Reliability

- **Secret Redaction:** Redacts Bearer tokens, JWTs, API keys (`AIza...`, `sk-...`, `ghp_...`, `AKIA...`), passwords, and Postgres URIs before external LLM calls.
- **Prompt Injection Defense:** Wraps untrusted log excerpts in `<LOG_DATA>` delimiters and filters directive-override patterns.
- **Upload Guardrails:** Extension allowlist (`.log`, `.txt`, `.jsonl`, `.json`), 10 MB per-file cap, path-traversal stripping, UUID storage filenames, and zero execution of uploaded files.
- **Optional API-Key Auth:** Set `TRACEMIND_API_KEY` in `.env` to enforce `X-API-Key` / `?api_key=` on all `/api/*` and WebSocket endpoints.
- **Security Headers:** Enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.

---

## Running Tests

```powershell
# Backend (9 tests)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend (3 tests + TypeScript/Vite production build)
cd frontend
npm test
npm run build
```

See [docs/architecture.md](docs/architecture.md), [docs/security.md](docs/security.md), and [docs/evaluation.md](docs/evaluation.md) for deeper technical notes.
