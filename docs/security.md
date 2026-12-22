# TraceMind Security & Reliability

## Implemented MVP Controls
- **Backend-Only Secrets**: `GEMINI_API_KEY` and database credentials live strictly in backend environment variables (`.env`) and are never exposed by `/api/settings` or frontend bundles.
- **Secret Redaction**: Before any log excerpt is sent to an external LLM, `app/services/retrieval/redactor.py` redacts Bearer tokens, JWTs, API keys (`AIza...`, `sk-...`, `ghp_...`, `AKIA...`), passwords, and PostgreSQL connection strings.
- **Prompt Injection Mitigation**: Uploaded log lines are treated as untrusted data, wrapped in `<LOG_DATA>` delimiters, stripped of control characters, and filtered for directive-override phrases.
- **Safe File Handling**: Extension allowlist (`.log`, `.txt`, `.jsonl`, `.json`), max file size enforcement, path-traversal stripping (`sanitize_filename`), UUID-based storage names, and zero execution of uploaded files.
- **Citation Grounding**: All LLM-returned `event_id` references are validated against the incident's actual `events` rows in the database.
- **Read-Only Decision Support**: TraceMind never executes remediation commands, modifies infrastructure, or creates external tickets automatically.
