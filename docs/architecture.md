# TraceMind Architecture

## Overview
TraceMind is a full-stack incident investigation platform composed of:

1. **Frontend (React + TypeScript + Vite + Tailwind CSS)**
   - Persistent sidebar navigation across 8 views: Dashboard, Incidents, New Investigation, Incident Details, Investigation Workspace (3-pane), Evidence Explorer, Reports, and Settings.
   - Communicates with the FastAPI backend over REST (`/api/*`).

2. **Backend (Python + FastAPI + SQLAlchemy + Alembic)**
   - **Ingestion (`app/services/ingestion`)**: Validates file extensions (`.log`, `.txt`, `.jsonl`, `.json`), enforces size limits, computes SHA-256 hashes, and stores uploads with sanitized UUID filenames.
   - **Parsing (`app/services/parsing`)**: Normalizes plain-text and JSONL/JSON logs into UTC-timestamped `Event` rows while preserving `original_filename`, `line_number`, `raw_log_text`, and reporting malformed records.
   - **Correlation (`app/services/correlation`)**: Deterministic Python grouping by `request_id`, `trace_id`, service, and timestamp windows; detects pool exhaustion, timeouts, cascading HTTP 500s, latency spikes, and repeated exceptions; separates root-cause candidates from downstream symptoms.
   - **AI Investigation (`app/services/investigation`)**: Modular `LLMProvider` (`GeminiProvider` + `DeterministicMockProvider`) executing a 5-role structured JSON workflow (Summarizer, Evidence Analyst, Hypothesis Generator, Recommendation Writer, Report Composer).
   - **Citation Validation**: Every cited `event_id` is verified against the current incident's database events before persisting or rendering. Invalid citations are rejected or repaired.

3. **Database (PostgreSQL / SQLite dev fallback)**
   - 9 normalized tables: `users`, `incidents`, `source_files`, `events`, `investigations`, `hypotheses`, `evidence_links`, `recommendations`, `feedback`.
