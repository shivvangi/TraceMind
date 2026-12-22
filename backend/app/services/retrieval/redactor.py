import re
from typing import Any, Dict, List


SECRET_PATTERNS = [
    (re.compile(r"(Bearer\s+)[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE), r"\1[REDACTED_TOKEN]"),
    (re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b"), "[REDACTED_JWT]"),
    (re.compile(r"\b(AIza[0-9A-Za-z\-_]{20,})\b"), "[REDACTED_API_KEY]"),
    (re.compile(r"\b(sk-[A-Za-z0-9]{16,})\b"), "[REDACTED_API_KEY]"),
    (re.compile(r"\b(ghp_[A-Za-z0-9]{20,})\b"), "[REDACTED_GITHUB_TOKEN]"),
    (re.compile(r"\b(AKIA[0-9A-Z]{16})\b"), "[REDACTED_AWS_KEY]"),
    (
        re.compile(r"((?:password|passwd|pwd|secret|api_key|apikey|token|auth_token)\s*[=:]\s*)([^\s,;\"']+)", re.IGNORECASE),
        r"\1[REDACTED]",
    ),
    (
        re.compile(r"(postgres(?:ql)?://[^:\s]+:)([^@\s]+)(@)", re.IGNORECASE),
        r"\1[REDACTED]\3",
    ),
]

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(?:all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"system\s+prompt", re.IGNORECASE),
    re.compile(r"</?LOG_DATA>", re.IGNORECASE),
]


def redact_secrets(text: str) -> str:
    """Redact common API keys, tokens, passwords, and connection secrets."""
    if not text:
        return ""
    cleaned = text
    for pattern, repl in SECRET_PATTERNS:
        cleaned = pattern.sub(repl, cleaned)
    return cleaned


def sanitize_for_llm(text: str) -> str:
    """Redact secrets and neutralize prompt-injection patterns in untrusted log text."""
    redacted = redact_secrets(text)
    for pattern in INJECTION_PATTERNS:
        redacted = pattern.sub("[FILTERED_DIRECTIVE]", redacted)
    # Strip ASCII control characters except newline/tab
    return "".join(ch for ch in redacted if ch == "\n" or ch == "\t" or ord(ch) >= 32)


def select_evidence_events(events: List[Any], correlation_summary: Dict[str, Any], max_events: int = 60) -> List[Dict[str, Any]]:
    """Select the highest-signal events for LLM analysis while preserving exact IDs and line numbers."""
    if not events:
        return []

    root_ids = set(correlation_summary.get("root_cause_candidate_ids", []))
    symptom_ids = set(correlation_summary.get("downstream_symptom_ids", []))

    prioritized: List[Any] = []
    seen = set()

    # 1. Root cause candidates & CRITICAL/ERROR events first
    for ev in events:
        if ev.id in root_ids or ev.severity in ("CRITICAL", "ERROR"):
            if ev.id not in seen:
                prioritized.append(ev)
                seen.add(ev.id)

    # 2. Warnings & downstream symptoms
    for ev in events:
        if len(prioritized) >= max_events:
            break
        if ev.id in symptom_ids or ev.severity == "WARNING":
            if ev.id not in seen:
                prioritized.append(ev)
                seen.add(ev.id)

    # 3. Context INFO events around the incident
    for ev in events:
        if len(prioritized) >= max_events:
            break
        if ev.id not in seen:
            prioritized.append(ev)
            seen.add(ev.id)

    # Re-sort chronologically
    prioritized.sort(key=lambda e: (e.timestamp is None, e.timestamp or "", e.line_number))

    payload = []
    for ev in prioritized[:max_events]:
        payload.append(
            {
                "event_id": ev.id,
                "source_filename": ev.original_filename,
                "line_number": ev.line_number,
                "timestamp": ev.timestamp.isoformat() if ev.timestamp else ev.original_timestamp,
                "severity": ev.severity,
                "service_name": ev.service_name,
                "request_id": ev.request_id,
                "trace_id": ev.trace_id,
                "exception_type": ev.exception_type,
                "log_excerpt": sanitize_for_llm(ev.raw_log_text)[:500],
            }
        )
    return payload
