# TraceMind — AI-Powered Production Incident Investigator

TraceMind is a full-stack incident investigation platform that transforms raw application logs (`.log`, `.txt`, `.jsonl`, `.json`) into structured chronological timelines, deterministic event correlations, evidence-grounded root-cause hypotheses, and downloadable engineering reports (Markdown & PDF).

**Core Principle:** Every AI-generated conclusion is validated against actual event IDs in the database. TraceMind never fabricates log lines, timestamps, or evidence references, and never executes automated production changes.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts, React Router, Axios
- **Backend:** Python 3.12, FastAPI, Pydantic, SQLAlchemy, Alembic, ReportLab
- **Database:** PostgreSQL (via Docker Compose) with SQLite fallback for local development/testing
- **AI Integration:** Modular `LLMProvider` (`GeminiProvider` via `google-genai` + `DeterministicMockProvider`)

## Quick Start

### Option 1: Docker Compose (Recommended for PostgreSQL)
```bash
cp .env.example .env
# Add your GEMINI_API_KEY in .env (optional; falls back to deterministic analyzer if unset)
docker compose up --build
```
- Frontend: http://localhost:5173
- Backend API & Swagger Docs: http://localhost:8000/docs

### Option 2: Local Development (Python venv + npm)
**Backend:**
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

**Frontend:**
```powershell
cd frontend
npm install
npm run dev
```

## Running Tests

**Backend (`pytest`):**
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

**Frontend (`vitest` & production build):**
```powershell
cd frontend
npm test
npm run build
```

## Demo Scenarios
Click **Load Demo Scenario** on the Dashboard (or `POST /api/demo/load`) to load:
1. **Database Connection Pool Exhaustion** (`application.log` + `worker.log`)
2. **Intermittent Gateway Latency Spike** (`gateway.log` — demonstrates `"Insufficient evidence to determine the root cause."`)
