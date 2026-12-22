import json
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


SEVERITY_MAP = {
    "TRACE": "DEBUG",
    "DEBUG": "DEBUG",
    "INFO": "INFO",
    "INFORMATION": "INFO",
    "WARN": "WARNING",
    "WARNING": "WARNING",
    "ERR": "ERROR",
    "ERROR": "ERROR",
    "CRIT": "CRITICAL",
    "CRITICAL": "CRITICAL",
    "FATAL": "CRITICAL",
    "PANIC": "CRITICAL",
}

# Matches: 2026-12-22 10:15:02 INFO [auth-service] Message...
# Also handles ISO-8601 timestamps with T, fractional seconds, Z or +HH:MM, optional [LEVEL], etc.
PLAIN_LOG_RE = re.compile(
    r"^(?P<ts>\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\s+"
    r"\[?(?P<level>TRACE|DEBUG|INFO|INFORMATION|WARN|WARNING|ERR|ERROR|CRIT|CRITICAL|FATAL|PANIC)\]?\s+"
    r"(?:\[(?P<service>[a-zA-Z0-9_.\-/]+)\]\s+)?"
    r"(?P<rest>.*)$",
    re.IGNORECASE,
)

# Fallback when timestamp is missing: [ERROR] [service] message  OR  ERROR [service] message
NO_TS_LOG_RE = re.compile(
    r"^\[?(?P<level>TRACE|DEBUG|INFO|INFORMATION|WARN|WARNING|ERR|ERROR|CRIT|CRITICAL|FATAL|PANIC)\]?:?\s+"
    r"(?:\[(?P<service>[a-zA-Z0-9_.\-/]+)\]\s+)?"
    r"(?P<rest>.*)$",
    re.IGNORECASE,
)

KV_PAIR_RE = re.compile(r"\b([a-zA-Z_][a-zA-Z0-9_]*)=(\"[^\"]*\"|\S+)")
EXCEPTION_RE = re.compile(r"\b([A-Z][a-zA-Z0-9_]*(?:Error|Exception|Timeout|Failure|Critical))\b")


@dataclass
class ParsedEventData:
    original_filename: str
    line_number: int
    timestamp: Optional[datetime]
    original_timestamp: Optional[str]
    severity: str
    service_name: Optional[str]
    environment: Optional[str]
    request_id: Optional[str]
    trace_id: Optional[str]
    exception_type: Optional[str]
    message: str
    raw_log_text: str
    parsed_fields: Dict[str, Any] = field(default_factory=dict)
    is_malformed: bool = False


@dataclass
class ParseResult:
    events: List[ParsedEventData] = field(default_factory=list)
    total_lines: int = 0
    parsed_lines: int = 0
    malformed_lines: int = 0
    error_count: int = 0
    warning_count: int = 0
    info_count: int = 0
    parse_errors: List[Dict[str, Any]] = field(default_factory=list)
    detected_services: List[str] = field(default_factory=list)


def normalize_severity(raw: Optional[str]) -> str:
    if not raw:
        return "INFO"
    return SEVERITY_MAP.get(raw.strip().upper(), "INFO")


def parse_timestamp_utc(raw_ts: Optional[str]) -> Optional[datetime]:
    if not raw_ts or not isinstance(raw_ts, str):
        return None
    s = raw_ts.strip().replace(",", ".")
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        pass

    for fmt in ("%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S", "%Y/%m/%d %H:%M:%S"):
        try:
            return datetime.strptime(s, fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


def _extract_kv_pairs(text: str) -> Dict[str, str]:
    pairs: Dict[str, str] = {}
    for k, v in KV_PAIR_RE.findall(text):
        pairs[k] = v.strip('"')
    return pairs


def _extract_exception(text: str, kv: Dict[str, Any]) -> Optional[str]:
    for key in ("exception", "exception_type", "error_type", "err"):
        if kv.get(key):
            return str(kv[key])
    m = EXCEPTION_RE.search(text)
    if m:
        return m.group(1)
    return None


def _parse_json_record(
    record: Dict[str, Any],
    filename: str,
    line_number: int,
    raw_line: str,
    default_env: Optional[str],
) -> ParsedEventData:
    raw_ts = record.get("timestamp") or record.get("time") or record.get("@timestamp") or record.get("ts")
    orig_ts = str(raw_ts) if raw_ts is not None else None
    ts = parse_timestamp_utc(orig_ts)

    raw_level = record.get("level") or record.get("severity") or record.get("lvl")
    severity = normalize_severity(str(raw_level) if raw_level is not None else None)

    service = record.get("service") or record.get("service_name") or record.get("logger")
    env = record.get("environment") or record.get("env") or default_env
    req_id = record.get("request_id") or record.get("req_id")
    trace_id = record.get("trace_id") or record.get("correlation_id")
    exc = record.get("exception") or record.get("exception_type") or record.get("error")
    msg = record.get("message") or record.get("msg") or raw_line

    known_keys = {
        "timestamp", "time", "@timestamp", "ts", "level", "severity", "lvl",
        "service", "service_name", "logger", "environment", "env",
        "request_id", "req_id", "trace_id", "correlation_id",
        "exception", "exception_type", "error", "message", "msg",
    }
    extra = {k: v for k, v in record.items() if k not in known_keys}

    if not exc and isinstance(msg, str):
        m = EXCEPTION_RE.search(msg)
        if m:
            exc = m.group(1)

    return ParsedEventData(
        original_filename=filename,
        line_number=line_number,
        timestamp=ts,
        original_timestamp=orig_ts,
        severity=severity,
        service_name=str(service) if service is not None else None,
        environment=str(env) if env is not None else None,
        request_id=str(req_id) if req_id is not None else None,
        trace_id=str(trace_id) if trace_id is not None else None,
        exception_type=str(exc) if exc is not None else None,
        message=str(msg),
        raw_log_text=raw_line,
        parsed_fields=extra,
        is_malformed=False,
    )


def _parse_plain_line(
    raw_line: str,
    filename: str,
    line_number: int,
    default_env: Optional[str],
) -> Optional[ParsedEventData]:
    m = PLAIN_LOG_RE.match(raw_line)
    if m:
        orig_ts = m.group("ts")
        ts = parse_timestamp_utc(orig_ts)
        severity = normalize_severity(m.group("level"))
        service = m.group("service")
        rest = m.group("rest").strip()
        kv = _extract_kv_pairs(rest)
        service = service or kv.get("service") or kv.get("service_name")
        env = kv.get("environment") or kv.get("env") or default_env
        req_id = kv.get("request_id") or kv.get("req_id")
        trace_id = kv.get("trace_id") or kv.get("correlation_id")
        exc = _extract_exception(rest, kv)
        return ParsedEventData(
            original_filename=filename,
            line_number=line_number,
            timestamp=ts,
            original_timestamp=orig_ts,
            severity=severity,
            service_name=service,
            environment=env,
            request_id=req_id,
            trace_id=trace_id,
            exception_type=exc,
            message=rest,
            raw_log_text=raw_line,
            parsed_fields=kv,
            is_malformed=False,
        )

    m2 = NO_TS_LOG_RE.match(raw_line)
    if m2:
        severity = normalize_severity(m2.group("level"))
        service = m2.group("service")
        rest = m2.group("rest").strip()
        kv = _extract_kv_pairs(rest)
        service = service or kv.get("service") or kv.get("service_name")
        env = kv.get("environment") or kv.get("env") or default_env
        req_id = kv.get("request_id") or kv.get("req_id")
        trace_id = kv.get("trace_id") or kv.get("correlation_id")
        exc = _extract_exception(rest, kv)
        return ParsedEventData(
            original_filename=filename,
            line_number=line_number,
            timestamp=None,
            original_timestamp=None,
            severity=severity,
            service_name=service,
            environment=env,
            request_id=req_id,
            trace_id=trace_id,
            exception_type=exc,
            message=rest,
            raw_log_text=raw_line,
            parsed_fields=kv,
            is_malformed=False,
        )

    return None


def parse_log_content(
    content: str,
    filename: str,
    default_environment: Optional[str] = None,
) -> ParseResult:
    """Parse plain-text, JSONL, or JSON log content into normalized events."""
    result = ParseResult()
    services_seen = set()
    stripped_full = content.strip()

    # Handle whole-file JSON array if .json
    if filename.lower().endswith(".json") and stripped_full.startswith("["):
        try:
            records = json.loads(stripped_full)
            if isinstance(records, list):
                result.total_lines = len(records)
                for idx, item in enumerate(records, start=1):
                    raw_text = json.dumps(item, ensure_ascii=False)
                    if not isinstance(item, dict):
                        result.malformed_lines += 1
                        result.parse_errors.append(
                            {"line_number": idx, "reason": "JSON array item is not an object", "raw": raw_text[:200]}
                        )
                        result.events.append(
                            ParsedEventData(
                                original_filename=filename,
                                line_number=idx,
                                timestamp=None,
                                original_timestamp=None,
                                severity="WARNING",
                                service_name=None,
                                environment=default_environment,
                                request_id=None,
                                trace_id=None,
                                exception_type=None,
                                message=f"Malformed JSON record: {raw_text[:200]}",
                                raw_log_text=raw_text,
                                parsed_fields={},
                                is_malformed=True,
                            )
                        )
                        continue
                    ev = _parse_json_record(item, filename, idx, raw_text, default_environment)
                    result.events.append(ev)
                    result.parsed_lines += 1
                    _tally_event(result, ev, services_seen)
                result.detected_services = sorted(services_seen)
                return result
        except json.JSONDecodeError as exc:
            result.total_lines = 1
            result.malformed_lines = 1
            result.parse_errors.append({"line_number": 1, "reason": f"Invalid JSON array: {exc}", "raw": stripped_full[:200]})
            result.events.append(
                ParsedEventData(
                    original_filename=filename,
                    line_number=1,
                    timestamp=None,
                    original_timestamp=None,
                    severity="WARNING",
                    service_name=None,
                    environment=default_environment,
                    request_id=None,
                    trace_id=None,
                    exception_type=None,
                    message=f"Malformed JSON file: {exc}",
                    raw_log_text=stripped_full[:500],
                    parsed_fields={},
                    is_malformed=True,
                )
            )
            return result

    lines = content.splitlines()
    for line_num, raw_line in enumerate(lines, start=1):
        stripped = raw_line.strip()
        if not stripped:
            continue
        result.total_lines += 1

        ev: Optional[ParsedEventData] = None
        if stripped.startswith("{"):
            try:
                obj = json.loads(stripped)
                if isinstance(obj, dict):
                    ev = _parse_json_record(obj, filename, line_num, raw_line, default_environment)
                else:
                    raise ValueError("JSON line is not an object")
            except (json.JSONDecodeError, ValueError) as exc:
                result.malformed_lines += 1
                result.parse_errors.append(
                    {"line_number": line_num, "reason": f"Malformed JSON line: {exc}", "raw": raw_line[:200]}
                )
                result.events.append(
                    ParsedEventData(
                        original_filename=filename,
                        line_number=line_num,
                        timestamp=None,
                        original_timestamp=None,
                        severity="WARNING",
                        service_name=None,
                        environment=default_environment,
                        request_id=None,
                        trace_id=None,
                        exception_type=None,
                        message=f"Malformed JSON log line: {raw_line[:200]}",
                        raw_log_text=raw_line,
                        parsed_fields={},
                        is_malformed=True,
                    )
                )
                continue
        else:
            ev = _parse_plain_line(stripped, filename, line_num, default_environment)
            if ev is None:
                result.malformed_lines += 1
                result.parse_errors.append(
                    {
                        "line_number": line_num,
                        "reason": "Unrecognized log format (missing timestamp/severity pattern)",
                        "raw": raw_line[:200],
                    }
                )
                result.events.append(
                    ParsedEventData(
                        original_filename=filename,
                        line_number=line_num,
                        timestamp=None,
                        original_timestamp=None,
                        severity="WARNING",
                        service_name=None,
                        environment=default_environment,
                        request_id=None,
                        trace_id=None,
                        exception_type=None,
                        message=stripped,
                        raw_log_text=raw_line,
                        parsed_fields={},
                        is_malformed=True,
                    )
                )
                continue

        result.events.append(ev)
        result.parsed_lines += 1
        _tally_event(result, ev, services_seen)

    result.detected_services = sorted(services_seen)
    return result


def _tally_event(result: ParseResult, ev: ParsedEventData, services_seen: set) -> None:
    if ev.service_name:
        services_seen.add(ev.service_name)
    if ev.severity in ("ERROR", "CRITICAL"):
        result.error_count += 1
    elif ev.severity == "WARNING":
        result.warning_count += 1
    else:
        result.info_count += 1
