from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional


@dataclass
class CorrelatedGroup:
    group_key: str
    group_type: str  # "request_id" | "trace_id" | "service" | "time_window"
    event_ids: List[str]
    services: List[str]
    error_count: int
    warning_count: int
    start_time: Optional[datetime]
    end_time: Optional[datetime]
    classification: str  # "root_cause_candidate" | "downstream_symptom" | "normal"


@dataclass
class DetectedPattern:
    pattern_type: str
    severity: str
    title: str
    description: str
    event_ids: List[str]
    first_seen: Optional[datetime]
    count: int


@dataclass
class CorrelationResult:
    groups: List[CorrelatedGroup] = field(default_factory=list)
    patterns: List[DetectedPattern] = field(default_factory=list)
    root_cause_candidate_ids: List[str] = field(default_factory=list)
    downstream_symptom_ids: List[str] = field(default_factory=list)
    affected_services: List[str] = field(default_factory=list)
    time_window_start: Optional[datetime] = None
    time_window_end: Optional[datetime] = None
    total_correlated_events: int = 0

    def to_summary_dict(self) -> Dict[str, Any]:
        return {
            "affected_services": self.affected_services,
            "time_window_start": self.time_window_start.isoformat() if self.time_window_start else None,
            "time_window_end": self.time_window_end.isoformat() if self.time_window_end else None,
            "total_correlated_events": self.total_correlated_events,
            "root_cause_candidate_ids": self.root_cause_candidate_ids,
            "downstream_symptom_ids": self.downstream_symptom_ids,
            "patterns": [
                {
                    "pattern_type": p.pattern_type,
                    "severity": p.severity,
                    "title": p.title,
                    "description": p.description,
                    "count": p.count,
                    "event_ids": p.event_ids[:15],
                    "first_seen": p.first_seen.isoformat() if p.first_seen else None,
                }
                for p in self.patterns
            ],
            "groups": [
                {
                    "group_key": g.group_key,
                    "group_type": g.group_type,
                    "classification": g.classification,
                    "services": g.services,
                    "error_count": g.error_count,
                    "warning_count": g.warning_count,
                    "event_count": len(g.event_ids),
                    "event_ids": g.event_ids[:20],
                }
                for g in self.groups[:25]
            ],
        }


def _event_sort_key(ev: Any):
    ts = getattr(ev, "timestamp", None)
    ln = getattr(ev, "line_number", 0)
    return (ts is None, ts or datetime.max, ln)


def correlate_events(events: List[Any]) -> CorrelationResult:
    """Deterministically correlate events by request/trace IDs, services, and failure patterns."""
    if not events:
        return CorrelationResult()

    sorted_events = sorted(events, key=_event_sort_key)
    timestamps = [e.timestamp for e in sorted_events if e.timestamp is not None]
    services = sorted({e.service_name for e in sorted_events if e.service_name})

    result = CorrelationResult(
        affected_services=services,
        time_window_start=min(timestamps) if timestamps else None,
        time_window_end=max(timestamps) if timestamps else None,
    )

    # 1. Group by request_id and trace_id
    req_buckets: Dict[str, List[Any]] = defaultdict(list)
    trace_buckets: Dict[str, List[Any]] = defaultdict(list)
    correlated_ids = set()

    for ev in sorted_events:
        if ev.request_id:
            req_buckets[ev.request_id].append(ev)
        if ev.trace_id:
            trace_buckets[ev.trace_id].append(ev)

    for req_id, evs in req_buckets.items():
        if len(evs) > 1 or any(e.severity in ("ERROR", "CRITICAL", "WARNING") for e in evs):
            for e in evs:
                correlated_ids.add(e.id)
            err_c = sum(1 for e in evs if e.severity in ("ERROR", "CRITICAL"))
            warn_c = sum(1 for e in evs if e.severity == "WARNING")
            ev_ts = [e.timestamp for e in evs if e.timestamp]
            classification = "normal"
            if err_c > 0 or warn_c > 0:
                classification = "root_cause_candidate" if any(
                    _looks_like_origin_failure(e) for e in evs
                ) else "downstream_symptom"
            result.groups.append(
                CorrelatedGroup(
                    group_key=req_id,
                    group_type="request_id",
                    event_ids=[e.id for e in evs],
                    services=sorted({e.service_name for e in evs if e.service_name}),
                    error_count=err_c,
                    warning_count=warn_c,
                    start_time=min(ev_ts) if ev_ts else None,
                    end_time=max(ev_ts) if ev_ts else None,
                    classification=classification,
                )
            )

    # 2. Pattern detection
    pool_events = []
    timeout_events = []
    http_500_events = []
    latency_events = []
    exc_counter: Dict[str, List[Any]] = defaultdict(list)
    error_events = []

    for ev in sorted_events:
        msg_lower = (ev.message or "").lower()
        exc_lower = (ev.exception_type or "").lower()
        combined = f"{msg_lower} {exc_lower}"

        if ev.severity in ("ERROR", "CRITICAL"):
            error_events.append(ev)

        if any(k in combined for k in ("connection pool", "pool exhausted", "pool saturation", "pooltimeouterror", "nearing capacity", "connection starvation")):
            pool_events.append(ev)
        if any(k in combined for k in ("timeout", "timed out", "acquisition timeout")):
            timeout_events.append(ev)
        if any(k in combined for k in ("http 500", "internal server error", "5xx")):
            http_500_events.append(ev)
        if any(k in combined for k in ("latency", "slower than usual", "exceeding")):
            latency_events.append(ev)
        if ev.exception_type:
            exc_counter[ev.exception_type].append(ev)

    if pool_events:
        result.patterns.append(
            DetectedPattern(
                pattern_type="db_pool_exhaustion",
                severity="CRITICAL",
                title="Database Connection Pool Exhaustion",
                description=f"Detected {len(pool_events)} events indicating connection pool saturation or exhaustion.",
                event_ids=[e.id for e in pool_events],
                first_seen=next((e.timestamp for e in pool_events if e.timestamp), None),
                count=len(pool_events),
            )
        )

    if timeout_events:
        result.patterns.append(
            DetectedPattern(
                pattern_type="connection_timeout",
                severity="ERROR",
                title="Connection Acquisition Timeouts",
                description=f"Detected {len(timeout_events)} timeout events across services.",
                event_ids=[e.id for e in timeout_events],
                first_seen=next((e.timestamp for e in timeout_events if e.timestamp), None),
                count=len(timeout_events),
            )
        )

    if http_500_events:
        result.patterns.append(
            DetectedPattern(
                pattern_type="cascading_http_500",
                severity="ERROR",
                title="Cascading HTTP 500 Responses",
                description=f"Detected {len(http_500_events)} HTTP 500 / 5xx API failures.",
                event_ids=[e.id for e in http_500_events],
                first_seen=next((e.timestamp for e in http_500_events if e.timestamp), None),
                count=len(http_500_events),
            )
        )

    if latency_events:
        result.patterns.append(
            DetectedPattern(
                pattern_type="elevated_latency",
                severity="WARNING",
                title="Suspicious Latency Patterns",
                description=f"Detected {len(latency_events)} elevated latency or slow query warnings.",
                event_ids=[e.id for e in latency_events],
                first_seen=next((e.timestamp for e in latency_events if e.timestamp), None),
                count=len(latency_events),
            )
        )

    for exc_name, evs in exc_counter.items():
        if len(evs) >= 2:
            result.patterns.append(
                DetectedPattern(
                    pattern_type="repeated_exception",
                    severity="ERROR",
                    title=f"Repeated Exception: {exc_name}",
                    description=f"{exc_name} occurred {len(evs)} times.",
                    event_ids=[e.id for e in evs],
                    first_seen=next((e.timestamp for e in evs if e.timestamp), None),
                    count=len(evs),
                )
            )

    # Detect error spike (3+ errors within 30 seconds)
    ts_errors = [e for e in error_events if e.timestamp is not None]
    if len(ts_errors) >= 3:
        spike_ids = []
        for idx, ev in enumerate(ts_errors):
            window = [e for e in ts_errors[idx:] if e.timestamp <= ev.timestamp + timedelta(seconds=30)]
            if len(window) >= 3:
                spike_ids = [e.id for e in window]
                break
        if spike_ids:
            result.patterns.append(
                DetectedPattern(
                    pattern_type="error_spike",
                    severity="CRITICAL",
                    title="Error Burst / Spike Detected",
                    description=f"{len(spike_ids)} ERROR/CRITICAL events occurred within a 30-second window.",
                    event_ids=spike_ids,
                    first_seen=ts_errors[0].timestamp,
                    count=len(spike_ids),
                )
            )

    # 3. Distinguish root-cause candidates vs downstream symptoms
    root_candidates = []
    downstream = []

    for ev in sorted_events:
        if ev.severity not in ("WARNING", "ERROR", "CRITICAL"):
            continue
        if _looks_like_origin_failure(ev):
            root_candidates.append(ev.id)
        elif _looks_like_downstream_symptom(ev):
            downstream.append(ev.id)

    # Fallback: if no explicit origin keyword, earliest ERROR/CRITICAL events are candidates
    if not root_candidates and error_events:
        root_candidates = [e.id for e in error_events[:3]]

    result.root_cause_candidate_ids = root_candidates[:10]
    result.downstream_symptom_ids = downstream[:20]
    result.total_correlated_events = len(correlated_ids) or len(error_events)
    return result


def _looks_like_origin_failure(ev: Any) -> bool:
    text = f"{ev.message or ''} {ev.exception_type or ''}".lower()
    return any(
        kw in text
        for kw in (
            "connection pool",
            "nearing capacity",
            "saturation",
            "exhausted",
            "long-running transaction",
            "holding connection",
            "acquisition timeout",
            "pooltimeouterror",
            "disk full",
            "out of memory",
        )
    )


def _looks_like_downstream_symptom(ev: Any) -> bool:
    text = f"{ev.message or ''} {ev.exception_type or ''}".lower()
    return any(
        kw in text
        for kw in (
            "http 500",
            "internal server error",
            "circuit breaker",
            "error rate threshold",
            "retry exhausted",
            "backlog exceeded",
        )
    )
