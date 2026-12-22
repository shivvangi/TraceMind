import asyncio
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, WebSocket, WebSocketDisconnect, status
from sqlalchemy import desc, func, or_
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import SessionLocal, get_db
from app.core.security import require_api_key, verify_ws_api_key
from app.models import Event, Feedback, Hypothesis, Incident, Investigation, SourceFile
from app.schemas.schemas import (
    EventOut,
    FeedbackCreate,
    FeedbackOut,
    IncidentCreate,
    IncidentDetailOut,
    IncidentSummaryOut,
    IncidentUpdate,
    InvestigationCreateRequest,
    InvestigationOut,
    LiveIngestRequest,
    PaginatedEventsOut,
    PaginatedIncidentsOut,
    SourceFileOut,
)
from app.services.correlation.correlator import correlate_events
from app.services.ingestion.file_service import sanitize_filename, validate_and_store_upload
from app.services.investigation.investigator import run_investigation
from app.services.investigation.report_service import build_markdown_report, build_pdf_report
from app.services.parsing.log_parser import parse_log_content
from app.services.realtime.ws_manager import ws_manager

router = APIRouter(prefix="/api")
protected_router = APIRouter(dependencies=[Depends(require_api_key)])


def _next_incident_code(db: Session) -> str:
    count = db.query(func.count(Incident.id)).scalar() or 0
    return f"INC-{1001 + count}"


def _to_incident_summary(db: Session, inc: Incident) -> IncidentSummaryOut:
    file_count = db.query(func.count(SourceFile.id)).filter(SourceFile.incident_id == inc.id).scalar() or 0
    event_count = db.query(func.count(Event.id)).filter(Event.incident_id == inc.id).scalar() or 0
    latest_inv = (
        db.query(Investigation)
        .filter(Investigation.incident_id == inc.id)
        .order_by(desc(Investigation.started_at))
        .first()
    )
    return IncidentSummaryOut(
        id=inc.id,
        incident_code=inc.incident_code,
        title=inc.title,
        description=inc.description,
        severity=inc.severity,
        status=inc.status,
        environment=inc.environment,
        affected_services=inc.affected_services or [],
        file_count=file_count,
        event_count=event_count,
        latest_investigation_id=latest_inv.id if latest_inv else None,
        latest_investigation_status=latest_inv.status if latest_inv else None,
        created_at=inc.created_at,
        updated_at=inc.updated_at,
    )


@router.get("/health")
def health_check():
    return {"status": "ok", "service": "tracemind-api"}


@protected_router.get("/settings")
def get_public_settings():
    s = get_settings()
    gemini_configured = bool(s.GEMINI_API_KEY and s.GEMINI_API_KEY != "your_gemini_api_key_here")
    return {
        "ai_provider": s.AI_PROVIDER,
        "gemini_model": s.GEMINI_MODEL,
        "gemini_configured": gemini_configured,
        "max_upload_size_mb": s.MAX_UPLOAD_SIZE_MB,
        "max_files_per_incident": s.MAX_FILES_PER_INCIDENT,
        "allowed_extensions": s.ALLOWED_EXTENSIONS,
    }


@protected_router.get("/dashboard")
def get_dashboard(db: Session = Depends(get_db)):
    total_incidents = db.query(func.count(Incident.id)).scalar() or 0
    active_investigations = (
        db.query(func.count(Incident.id))
        .filter(Incident.status.in_(["OPEN", "INVESTIGATING"]))
        .scalar()
        or 0
    )
    resolved_incidents = (
        db.query(func.count(Incident.id))
        .filter(Incident.status.in_(["RESOLVED", "CLOSED"]))
        .scalar()
        or 0
    )
    critical_incidents = (
        db.query(func.count(Incident.id))
        .filter(Incident.severity == "CRITICAL")
        .scalar()
        or 0
    )

    sev_rows = db.query(Incident.severity, func.count(Incident.id)).group_by(Incident.severity).all()
    severity_distribution = {sev: cnt for sev, cnt in sev_rows}

    recent_incidents_rows = db.query(Incident).order_by(desc(Incident.created_at)).limit(8).all()
    recent_incidents = [_to_incident_summary(db, inc) for inc in recent_incidents_rows]

    recent_files_rows = db.query(SourceFile).order_by(desc(SourceFile.uploaded_at)).limit(6).all()
    recent_files = [SourceFileOut.model_validate(f) for f in recent_files_rows]

    recent_investigations = (
        db.query(Investigation, Incident.incident_code, Incident.title)
        .join(Incident, Investigation.incident_id == Incident.id)
        .order_by(desc(Investigation.started_at))
        .limit(10)
        .all()
    )
    activity = [
        {
            "id": inv.id,
            "incident_id": inv.incident_id,
            "incident_code": inc_code,
            "incident_title": inc_title,
            "status": inv.status,
            "provider": inv.provider,
            "model_name": inv.model_name,
            "insufficient_evidence": inv.insufficient_evidence,
            "hypothesis_count": db.query(func.count(Hypothesis.id)).filter(Hypothesis.investigation_id == inv.id).scalar() or 0,
            "started_at": inv.started_at.isoformat(),
            "completed_at": inv.completed_at.isoformat() if inv.completed_at else None,
        }
        for inv, inc_code, inc_title in recent_investigations
    ]

    return {
        "stats": {
            "total_incidents": total_incidents,
            "active_investigations": active_investigations,
            "resolved_incidents": resolved_incidents,
            "critical_incidents": critical_incidents,
        },
        "severity_distribution": [
            {"severity": sev, "count": severity_distribution.get(sev, 0)}
            for sev in ("CRITICAL", "HIGH", "MEDIUM", "LOW")
        ],
        "recent_incidents": recent_incidents,
        "recent_files": recent_files,
        "investigation_activity": activity,
    }


@protected_router.post("/incidents", response_model=IncidentSummaryOut, status_code=status.HTTP_201_CREATED)
async def create_incident(payload: IncidentCreate, db: Session = Depends(get_db)):
    inc = Incident(
        incident_code=_next_incident_code(db),
        title=payload.title.strip(),
        description=payload.description,
        severity=payload.severity,
        status="OPEN",
        environment=payload.environment,
        affected_services=payload.affected_services,
    )
    db.add(inc)
    db.commit()
    db.refresh(inc)
    summary = _to_incident_summary(db, inc)
    await ws_manager.broadcast_global({"type": "incident_created", "incident_id": inc.id})
    return summary


@protected_router.get("/incidents", response_model=PaginatedIncidentsOut)
def list_incidents(
    search: Optional[str] = None,
    severity: Optional[str] = None,
    status_filter: Optional[str] = Query(default=None, alias="status"),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(Incident)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Incident.title.ilike(term),
                Incident.incident_code.ilike(term),
                Incident.description.ilike(term),
            )
        )
    if severity:
        q = q.filter(Incident.severity == severity.upper())
    if status_filter:
        q = q.filter(Incident.status == status_filter.upper())

    sort_col = {
        "created_at": Incident.created_at,
        "severity": Incident.severity,
        "status": Incident.status,
        "title": Incident.title,
    }.get(sort_by, Incident.created_at)
    q = q.order_by(sort_col.desc() if sort_dir.lower() == "desc" else sort_col.asc())

    total = q.count()
    rows = q.offset((page - 1) * page_size).limit(page_size).all()
    items = [_to_incident_summary(db, inc) for inc in rows]
    return PaginatedIncidentsOut(items=items, total=total, page=page, page_size=page_size)


@protected_router.get("/incidents/{incident_id}", response_model=IncidentDetailOut)
def get_incident(incident_id: str, db: Session = Depends(get_db)):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    summary = _to_incident_summary(db, inc)
    files = (
        db.query(SourceFile)
        .filter(SourceFile.incident_id == inc.id)
        .order_by(SourceFile.uploaded_at.asc())
        .all()
    )
    latest_inv = (
        db.query(Investigation)
        .options(
            joinedload(Investigation.hypotheses).joinedload(Hypothesis.evidence_links),
            joinedload(Investigation.recommendations),
            joinedload(Investigation.feedback_items),
        )
        .filter(Investigation.incident_id == inc.id)
        .order_by(desc(Investigation.started_at))
        .first()
    )
    events = db.query(Event).filter(Event.incident_id == inc.id).all()
    corr_summary = correlate_events(events).to_summary_dict() if events else None

    return IncidentDetailOut(
        **summary.model_dump(),
        source_files=[SourceFileOut.model_validate(f) for f in files],
        latest_investigation=InvestigationOut.model_validate(latest_inv) if latest_inv else None,
        correlation_summary=corr_summary,
    )


@protected_router.patch("/incidents/{incident_id}", response_model=IncidentSummaryOut)
def update_incident(incident_id: str, payload: IncidentUpdate, db: Session = Depends(get_db)):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    if payload.status is not None:
        inc.status = payload.status
    if payload.severity is not None:
        inc.severity = payload.severity
    db.commit()
    db.refresh(inc)
    return _to_incident_summary(db, inc)


@protected_router.delete("/incidents/{incident_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_incident(incident_id: str, db: Session = Depends(get_db)):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    db.delete(inc)
    db.commit()
    await ws_manager.broadcast_global({"type": "incident_deleted", "incident_id": incident_id})
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@protected_router.post("/incidents/{incident_id}/files", response_model=List[SourceFileOut], status_code=status.HTTP_201_CREATED)
async def upload_incident_files(
    incident_id: str,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    settings = get_settings()
    existing_count = db.query(func.count(SourceFile.id)).filter(SourceFile.incident_id == inc.id).scalar() or 0
    if existing_count + len(files) > settings.MAX_FILES_PER_INCIDENT:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot exceed {settings.MAX_FILES_PER_INCIDENT} files per incident.",
        )

    created_files: List[SourceFile] = []
    services_set = set(inc.affected_services or [])

    for upload in files:
        orig_name, stored_name, raw_bytes, sha256, content_type = await validate_and_store_upload(upload)
        text = raw_bytes.decode("utf-8", errors="replace")
        parsed = parse_log_content(text, orig_name, default_environment=inc.environment)

        sf = SourceFile(
            incident_id=inc.id,
            original_filename=orig_name,
            stored_filename=stored_name,
            file_size_bytes=len(raw_bytes),
            content_type=content_type,
            sha256_hash=sha256,
            processing_status="PARSED" if parsed.malformed_lines == 0 else "PARSED_WITH_WARNINGS",
            total_lines=parsed.total_lines,
            parsed_lines=parsed.parsed_lines,
            malformed_lines=parsed.malformed_lines,
            error_count=parsed.error_count,
            warning_count=parsed.warning_count,
            info_count=parsed.info_count,
            parse_errors=parsed.parse_errors,
        )
        db.add(sf)
        db.flush()

        for ev_data in parsed.events:
            db.add(
                Event(
                    incident_id=inc.id,
                    source_file_id=sf.id,
                    original_filename=ev_data.original_filename,
                    line_number=ev_data.line_number,
                    timestamp=ev_data.timestamp,
                    original_timestamp=ev_data.original_timestamp,
                    severity=ev_data.severity,
                    service_name=ev_data.service_name,
                    environment=ev_data.environment,
                    request_id=ev_data.request_id,
                    trace_id=ev_data.trace_id,
                    exception_type=ev_data.exception_type,
                    message=ev_data.message,
                    raw_log_text=ev_data.raw_log_text,
                    parsed_fields=ev_data.parsed_fields,
                    is_malformed=ev_data.is_malformed,
                )
            )

        services_set.update(parsed.detected_services)
        created_files.append(sf)

    inc.affected_services = sorted(services_set)
    db.commit()

    # Run deterministic correlation to flag root cause candidates
    all_events = db.query(Event).filter(Event.incident_id == inc.id).all()
    corr = correlate_events(all_events)
    cand_ids = set(corr.root_cause_candidate_ids)
    for ev in all_events:
        ev.is_root_cause_candidate = ev.id in cand_ids
    db.commit()

    for sf in created_files:
        db.refresh(sf)
    return [SourceFileOut.model_validate(f) for f in created_files]


@protected_router.get("/incidents/{incident_id}/events", response_model=PaginatedEventsOut)
def get_incident_events(
    incident_id: str,
    severity: Optional[str] = None,
    service: Optional[str] = None,
    request_id: Optional[str] = None,
    trace_id: Optional[str] = None,
    exception_type: Optional[str] = None,
    search: Optional[str] = None,
    time_start: Optional[datetime] = None,
    time_end: Optional[datetime] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    q = db.query(Event).filter(Event.incident_id == incident_id)
    if severity:
        q = q.filter(Event.severity == severity.upper())
    if service:
        q = q.filter(Event.service_name == service)
    if request_id:
        q = q.filter(Event.request_id == request_id)
    if trace_id:
        q = q.filter(Event.trace_id == trace_id)
    if exception_type:
        q = q.filter(Event.exception_type == exception_type)
    if time_start:
        q = q.filter(Event.timestamp >= time_start)
    if time_end:
        q = q.filter(Event.timestamp <= time_end)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Event.message.ilike(term),
                Event.raw_log_text.ilike(term),
                Event.request_id.ilike(term),
                Event.service_name.ilike(term),
            )
        )

    total = q.count()
    rows = (
        q.order_by(Event.timestamp.asc().nulls_last(), Event.line_number.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    all_inc_events = db.query(Event.service_name, Event.exception_type, Event.severity).filter(
        Event.incident_id == incident_id
    ).all()
    services = sorted({r[0] for r in all_inc_events if r[0]})
    exceptions = sorted({r[1] for r in all_inc_events if r[1]})
    severities = sorted({r[2] for r in all_inc_events if r[2]})

    return PaginatedEventsOut(
        items=[EventOut.model_validate(e) for e in rows],
        total=total,
        page=page,
        page_size=page_size,
        services=services,
        exception_types=exceptions,
        severities=severities,
    )


@protected_router.post("/incidents/{incident_id}/investigations", response_model=InvestigationOut, status_code=status.HTTP_201_CREATED)
async def trigger_investigation(
    incident_id: str,
    payload: Optional[InvestigationCreateRequest] = None,
    db: Session = Depends(get_db),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    await ws_manager.broadcast_incident(
        incident_id,
        {"type": "investigation_status", "status": "RUNNING", "message": "Correlating events and querying AI investigator..."},
    )
    inv = run_investigation(db, inc, provider_override=payload.provider if payload else None)
    loaded = (
        db.query(Investigation)
        .options(
            joinedload(Investigation.hypotheses).joinedload(Hypothesis.evidence_links),
            joinedload(Investigation.recommendations),
            joinedload(Investigation.feedback_items),
        )
        .filter(Investigation.id == inv.id)
        .first()
    )
    out = InvestigationOut.model_validate(loaded)
    await ws_manager.broadcast_incident(
        incident_id,
        {"type": "investigation_completed", "investigation_id": inv.id, "status": inv.status},
    )
    return out


@protected_router.get("/investigations/{investigation_id}", response_model=InvestigationOut)
def get_investigation(investigation_id: str, db: Session = Depends(get_db)):
    inv = (
        db.query(Investigation)
        .options(
            joinedload(Investigation.hypotheses).joinedload(Hypothesis.evidence_links),
            joinedload(Investigation.recommendations),
            joinedload(Investigation.feedback_items),
        )
        .filter(Investigation.id == investigation_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return InvestigationOut.model_validate(inv)


@protected_router.get("/investigations/{investigation_id}/report")
def get_investigation_report(
    investigation_id: str,
    format: str = Query(default="markdown", pattern="^(markdown|pdf|json)$"),
    db: Session = Depends(get_db),
):
    inv = (
        db.query(Investigation)
        .options(
            joinedload(Investigation.hypotheses).joinedload(Hypothesis.evidence_links),
            joinedload(Investigation.recommendations),
        )
        .filter(Investigation.id == investigation_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
    inc = db.query(Incident).filter(Incident.id == inv.incident_id).first()
    sig_events = (
        db.query(Event)
        .filter(Event.incident_id == inv.incident_id, Event.severity.in_(["WARNING", "ERROR", "CRITICAL"]))
        .order_by(Event.timestamp.asc().nulls_last(), Event.line_number.asc())
        .all()
    )

    if format == "pdf":
        pdf_bytes = build_pdf_report(inc, inv, sig_events)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="tracemind-{inc.incident_code}.pdf"'},
        )

    md = build_markdown_report(inc, inv, sig_events)
    if format == "json":
        return {
            "incident_code": inc.incident_code,
            "incident_title": inc.title,
            "investigation_id": inv.id,
            "markdown": md,
        }

    return Response(
        content=md,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="tracemind-{inc.incident_code}.md"'},
    )


@protected_router.post("/investigations/{investigation_id}/feedback", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
def submit_feedback(investigation_id: str, payload: FeedbackCreate, db: Session = Depends(get_db)):
    inv = db.query(Investigation).filter(Investigation.id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    fb = Feedback(
        investigation_id=inv.id,
        rating=payload.rating,
        accurate_root_cause=payload.accurate_root_cause,
        comment=payload.comment,
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    return FeedbackOut.model_validate(fb)


@protected_router.post("/demo/load")
def load_demo_scenarios(db: Session = Depends(get_db)):
    """Load the controlled demo incidents (DB pool exhaustion + ambiguous latency) and run investigations."""
    sample_root = Path(__file__).resolve().parents[3] / "sample_data" / "incidents"
    if not sample_root.exists():
        # Fallback for container layout
        sample_root = Path("/app/sample_data/incidents")

    if not sample_root.exists():
        raise HTTPException(status_code=404, detail="Sample data directory not found")

    created_ids: List[str] = []

    scenarios = [
        {
            "title": "Production API 500 Burst & Worker Queue Backlog",
            "description": "Sudden spike in HTTP 500 errors across /orders and /invoices endpoints alongside worker webhook delivery failures.",
            "severity": "CRITICAL",
            "environment": "production",
            "folder": "db_pool_exhaustion",
            "files": ["application.log", "worker.log"],
        },
        {
            "title": "Intermittent Gateway Latency Spike (Ambiguous)",
            "description": "Elevated response latency observed on gateway-service without downstream error logs.",
            "severity": "LOW",
            "environment": "production",
            "folder": "ambiguous_latency",
            "files": ["gateway.log"],
        },
    ]

    for sc in scenarios:
        inc = Incident(
            incident_code=_next_incident_code(db),
            title=sc["title"],
            description=sc["description"],
            severity=sc["severity"],
            status="OPEN",
            environment=sc["environment"],
            affected_services=[],
        )
        db.add(inc)
        db.flush()

        services_set = set()
        for fname in sc["files"]:
            fpath = sample_root / sc["folder"] / fname
            if not fpath.exists():
                continue
            raw_text = fpath.read_text(encoding="utf-8")
            parsed = parse_log_content(raw_text, fname, default_environment=sc["environment"])
            sf = SourceFile(
                incident_id=inc.id,
                original_filename=fname,
                stored_filename=f"demo_{inc.incident_code}_{fname}",
                file_size_bytes=len(raw_text.encode("utf-8")),
                content_type="text/plain",
                sha256_hash="demo",
                processing_status="PARSED",
                total_lines=parsed.total_lines,
                parsed_lines=parsed.parsed_lines,
                malformed_lines=parsed.malformed_lines,
                error_count=parsed.error_count,
                warning_count=parsed.warning_count,
                info_count=parsed.info_count,
                parse_errors=parsed.parse_errors,
            )
            db.add(sf)
            db.flush()

            for ev_data in parsed.events:
                db.add(
                    Event(
                        incident_id=inc.id,
                        source_file_id=sf.id,
                        original_filename=ev_data.original_filename,
                        line_number=ev_data.line_number,
                        timestamp=ev_data.timestamp,
                        original_timestamp=ev_data.original_timestamp,
                        severity=ev_data.severity,
                        service_name=ev_data.service_name,
                        environment=ev_data.environment,
                        request_id=ev_data.request_id,
                        trace_id=ev_data.trace_id,
                        exception_type=ev_data.exception_type,
                        message=ev_data.message,
                        raw_log_text=ev_data.raw_log_text,
                        parsed_fields=ev_data.parsed_fields,
                        is_malformed=ev_data.is_malformed,
                    )
                )
            services_set.update(parsed.detected_services)

        inc.affected_services = sorted(services_set)
        db.commit()
        run_investigation(db, inc)
        created_ids.append(inc.id)

    return {"loaded_incident_ids": created_ids, "count": len(created_ids)}


def _ingest_lines_sync(
    db: Session,
    inc: Incident,
    raw_text: str,
    source_name: str,
) -> List[EventOut]:
    safe_name = sanitize_filename(source_name)
    sf = (
        db.query(SourceFile)
        .filter(SourceFile.incident_id == inc.id, SourceFile.original_filename == safe_name)
        .first()
    )
    if not sf:
        sf = SourceFile(
            incident_id=inc.id,
            original_filename=safe_name,
            stored_filename=f"stream_{inc.incident_code}_{safe_name}",
            file_size_bytes=0,
            content_type="text/plain",
            sha256_hash="stream",
            processing_status="PARSED",
            total_lines=0,
            parsed_lines=0,
            malformed_lines=0,
            error_count=0,
            warning_count=0,
            info_count=0,
            parse_errors=[],
        )
        db.add(sf)
        db.flush()

    line_offset = sf.total_lines
    parsed = parse_log_content(raw_text, safe_name, default_environment=inc.environment)

    sf.file_size_bytes += len(raw_text.encode("utf-8"))
    sf.total_lines += parsed.total_lines
    sf.parsed_lines += parsed.parsed_lines
    sf.malformed_lines += parsed.malformed_lines
    sf.error_count += parsed.error_count
    sf.warning_count += parsed.warning_count
    sf.info_count += parsed.info_count
    if parsed.malformed_lines > 0:
        sf.processing_status = "PARSED_WITH_WARNINGS"

    created_events: List[Event] = []
    for ev_data in parsed.events:
        ev = Event(
            incident_id=inc.id,
            source_file_id=sf.id,
            original_filename=safe_name,
            line_number=line_offset + ev_data.line_number,
            timestamp=ev_data.timestamp,
            original_timestamp=ev_data.original_timestamp,
            severity=ev_data.severity,
            service_name=ev_data.service_name,
            environment=ev_data.environment,
            request_id=ev_data.request_id,
            trace_id=ev_data.trace_id,
            exception_type=ev_data.exception_type,
            message=ev_data.message,
            raw_log_text=ev_data.raw_log_text,
            parsed_fields=ev_data.parsed_fields,
            is_malformed=ev_data.is_malformed,
        )
        db.add(ev)
        created_events.append(ev)

    services_set = set(inc.affected_services or [])
    services_set.update(parsed.detected_services)
    inc.affected_services = sorted(services_set)
    db.commit()

    all_events = db.query(Event).filter(Event.incident_id == inc.id).all()
    corr = correlate_events(all_events)
    cand_ids = set(corr.root_cause_candidate_ids)
    for ev in all_events:
        ev.is_root_cause_candidate = ev.id in cand_ids
    db.commit()

    for ev in created_events:
        db.refresh(ev)
    return [EventOut.model_validate(e) for e in created_events]


@protected_router.post("/incidents/{incident_id}/ingest")
async def ingest_live_logs(
    incident_id: str,
    payload: LiveIngestRequest,
    db: Session = Depends(get_db),
):
    """Real-time log ingestion endpoint: parses, persists, correlates, and broadcasts over WebSocket."""
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    raw_text = payload.raw or ("\n".join(payload.lines) if payload.lines else "")
    if not raw_text.strip():
        raise HTTPException(status_code=400, detail="No log lines provided")

    events_out = _ingest_lines_sync(db, inc, raw_text, payload.source_name)
    for ev in events_out:
        await ws_manager.broadcast_incident(
            incident_id,
            {"type": "event_ingested", "event": ev.model_dump(mode="json")},
        )
    return {"ingested": len(events_out), "events": events_out}


@protected_router.post("/incidents/{incident_id}/simulate-stream")
async def simulate_live_stream(incident_id: str, db: Session = Depends(get_db)):
    """Stream realistic production logs line-by-line in real time over WebSocket."""
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    async def _stream_task():
        now = datetime.now(timezone.utc)
        sample_lines = [
            f"{now.strftime('%Y-%m-%d %H:%M:%S')} INFO [api-service] Live traffic spike detected rps=1450 request_id=live-201",
            f"{now.strftime('%Y-%m-%d %H:%M:%S')} WARN [database-service] Connection pool nearing capacity active=19 max=20 request_id=live-202",
            f"{now.strftime('%Y-%m-%d %H:%M:%S')} WARN [worker-service] Long-running transaction holding primary-pg connection duration_ms=26400 request_id=live-203",
            f"{now.strftime('%Y-%m-%d %H:%M:%S')} ERROR [database-service] Connection acquisition timeout after 5000ms exception=PoolTimeoutError request_id=live-204",
            f"{now.strftime('%Y-%m-%d %H:%M:%S')} ERROR [order-service] Failed to persist order: PoolTimeoutError request_id=live-204",
            f"{now.strftime('%Y-%m-%d %H:%M:%S')} ERROR [api-service] HTTP 500 Internal Server Error POST /api/v1/orders request_id=live-204",
            f"{now.strftime('%Y-%m-%d %H:%M:%S')} CRITICAL [api-service] Error rate threshold exceeded: 64% 5xx in last 15s",
        ]
        for line in sample_lines:
            await asyncio.sleep(0.45)
            local_db = SessionLocal()
            try:
                target = local_db.query(Incident).filter(Incident.id == incident_id).first()
                if not target:
                    break
                evs = _ingest_lines_sync(local_db, target, line, "live-stream.log")
                for ev in evs:
                    await ws_manager.broadcast_incident(
                        incident_id,
                        {"type": "event_ingested", "event": ev.model_dump(mode="json")},
                    )
            finally:
                local_db.close()

        # Automatically trigger AI investigation once burst finishes
        await ws_manager.broadcast_incident(
            incident_id,
            {"type": "investigation_status", "status": "RUNNING", "message": "Auto-investigating live log burst..."},
        )
        local_db = SessionLocal()
        try:
            target = local_db.query(Incident).filter(Incident.id == incident_id).first()
            if target:
                inv = run_investigation(local_db, target)
                await ws_manager.broadcast_incident(
                    incident_id,
                    {"type": "investigation_completed", "investigation_id": inv.id, "status": inv.status},
                )
        finally:
            local_db.close()

    asyncio.create_task(_stream_task())
    return {"status": "streaming", "incident_id": incident_id}


@router.websocket("/ws/live")
async def websocket_global_live(websocket: WebSocket):
    if not verify_ws_api_key(websocket):
        await websocket.close(code=1008)
        return
    await ws_manager.connect_global(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_global(websocket)


@router.websocket("/ws/incidents/{incident_id}")
async def websocket_incident_live(websocket: WebSocket, incident_id: str):
    if not verify_ws_api_key(websocket):
        await websocket.close(code=1008)
        return
    await ws_manager.connect_incident(incident_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_incident(incident_id, websocket)


router.include_router(protected_router)
