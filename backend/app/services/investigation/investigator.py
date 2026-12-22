from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.models import (
    EvidenceLink,
    Event,
    Hypothesis,
    Incident,
    Investigation,
    Recommendation,
)
from app.services.correlation.correlator import correlate_events
from app.services.investigation.llm_provider import (
    EvidenceCitationSchema,
    InvestigationLLMOutput,
    LLMProvider,
    get_llm_provider,
)
from app.services.retrieval.redactor import redact_secrets, select_evidence_events


def validate_and_repair_citations(
    llm_output: InvestigationLLMOutput,
    events_by_id: Dict[str, Event],
    fallback_events: List[Event],
) -> Tuple[InvestigationLLMOutput, List[str]]:
    """
    Validate that every cited event_id exists in the current incident's DB events.
    Invalid citations are rejected or repaired using actual incident events.
    """
    warnings: List[str] = []

    if llm_output.insufficient_evidence:
        if "insufficient evidence" not in llm_output.summary.lower():
            llm_output.summary = "Insufficient evidence to determine the root cause."
        return llm_output, warnings

    for hyp in llm_output.hypotheses:
        valid_sup: List[EvidenceCitationSchema] = []
        for cit in hyp.supporting_evidence:
            if cit.event_id in events_by_id:
                ev = events_by_id[cit.event_id]
                cit.log_excerpt = redact_secrets(ev.raw_log_text)[:500]
                cit.stance = "SUPPORTING"
                valid_sup.append(cit)
            else:
                warnings.append(
                    f"Rejected invalid supporting citation '{cit.event_id}' on hypothesis rank {hyp.rank} (not in incident)."
                )

        if not valid_sup and fallback_events:
            rep = fallback_events[min(hyp.rank - 1, len(fallback_events) - 1)]
            valid_sup.append(
                EvidenceCitationSchema(
                    event_id=rep.id,
                    stance="SUPPORTING",
                    log_excerpt=redact_secrets(rep.raw_log_text)[:500],
                    relationship_note="Repaired citation: earliest relevant failure event in incident.",
                )
            )
            warnings.append(
                f"Repaired missing supporting evidence on hypothesis rank {hyp.rank} using event '{rep.id}'."
            )

        valid_con: List[EvidenceCitationSchema] = []
        for cit in hyp.contradicting_evidence:
            if cit.event_id in events_by_id:
                ev = events_by_id[cit.event_id]
                cit.log_excerpt = redact_secrets(ev.raw_log_text)[:500]
                cit.stance = "CONTRADICTING"
                valid_con.append(cit)
            else:
                warnings.append(
                    f"Rejected invalid contradicting citation '{cit.event_id}' on hypothesis rank {hyp.rank}."
                )

        hyp.supporting_evidence = valid_sup
        hyp.contradicting_evidence = valid_con

    # If all hypotheses ended up with zero valid evidence, mark insufficient evidence
    if llm_output.hypotheses and all(len(h.supporting_evidence) == 0 for h in llm_output.hypotheses):
        llm_output.insufficient_evidence = True
        llm_output.summary = "Insufficient evidence to determine the root cause."
        llm_output.hypotheses = []
        warnings.append("All hypothesis citations were invalid; downgraded to insufficient evidence.")

    return llm_output, warnings


def run_investigation(
    db: Session,
    incident: Incident,
    provider_override: Optional[str] = None,
    custom_provider: Optional[LLMProvider] = None,
) -> Investigation:
    """Execute the full deterministic correlation + AI investigation + citation validation pipeline."""
    events: List[Event] = (
        db.query(Event)
        .filter(Event.incident_id == incident.id)
        .order_by(Event.timestamp.asc(), Event.line_number.asc())
        .all()
    )

    if custom_provider is not None:
        provider = custom_provider
        provider_warning = None
    else:
        provider, provider_warning = get_llm_provider(provider_override)

    investigation = Investigation(
        incident_id=incident.id,
        status="RUNNING",
        provider=provider.provider_name,
        model_name=provider.model_name,
        started_at=datetime.now(timezone.utc),
    )
    db.add(investigation)
    db.flush()

    try:
        correlation = correlate_events(events)
        corr_dict = correlation.to_summary_dict()

        # Mark root cause candidate events in DB
        cand_set = set(correlation.root_cause_candidate_ids)
        for ev in events:
            ev.is_root_cause_candidate = ev.id in cand_set

        if not events:
            investigation.status = "COMPLETED"
            investigation.insufficient_evidence = True
            investigation.summary = "Insufficient evidence to determine the root cause."
            investigation.limitations = ["No log events have been uploaded or parsed for this incident."]
            investigation.completed_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(investigation)
            return investigation

        serious_patterns = {"db_pool_exhaustion", "connection_timeout", "cascading_http_500", "error_spike"}
        has_failure_signal = any(e.severity in ("ERROR", "CRITICAL") for e in events) or any(
            p.pattern_type in serious_patterns for p in correlation.patterns
        )
        if not has_failure_signal:
            investigation.status = "COMPLETED"
            investigation.insufficient_evidence = True
            investigation.summary = "Insufficient evidence to determine the root cause."
            investigation.affected_services = correlation.affected_services or incident.affected_services or []
            investigation.time_window_start = correlation.time_window_start
            investigation.time_window_end = correlation.time_window_end
            investigation.correlation_summary = corr_dict
            investigation.limitations = [
                "No ERROR or CRITICAL events or correlated failure patterns were found in the supplied logs.",
                f"Observed {len(events)} routine/warning log event(s), which is insufficient to establish a root cause.",
            ]
            investigation.completed_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(investigation)
            return investigation

        evidence_payload = select_evidence_events(events, corr_dict)
        llm_output = provider.analyze_incident(
            incident_title=incident.title,
            incident_description=incident.description or "",
            correlation_summary=corr_dict,
            evidence_events=evidence_payload,
        )

        events_by_id = {e.id: e for e in events}
        fallback_events = [
            events_by_id[eid] for eid in correlation.root_cause_candidate_ids if eid in events_by_id
        ] or [e for e in events if e.severity in ("CRITICAL", "ERROR", "WARNING")]

        validated_output, val_warnings = validate_and_repair_citations(
            llm_output, events_by_id, fallback_events
        )
        if provider_warning:
            val_warnings.insert(0, provider_warning)

        investigation.insufficient_evidence = validated_output.insufficient_evidence
        investigation.summary = validated_output.summary
        investigation.affected_services = correlation.affected_services or incident.affected_services or []
        investigation.time_window_start = correlation.time_window_start
        investigation.time_window_end = correlation.time_window_end
        investigation.total_correlated_events = correlation.total_correlated_events
        investigation.critical_findings = validated_output.critical_findings
        investigation.correlation_summary = corr_dict
        investigation.limitations = validated_output.limitations
        investigation.validation_warnings = val_warnings

        for h_data in validated_output.hypotheses[:3]:
            hyp = Hypothesis(
                investigation_id=investigation.id,
                rank=h_data.rank,
                title=h_data.title,
                confidence=h_data.confidence,
                reasoning_summary=h_data.reasoning_summary,
                related_services=h_data.related_services,
                verification_steps=h_data.verification_steps,
                regression_tests=h_data.regression_tests,
            )
            db.add(hyp)
            db.flush()

            for cit in h_data.supporting_evidence + h_data.contradicting_evidence:
                ev = events_by_id[cit.event_id]
                db.add(
                    EvidenceLink(
                        hypothesis_id=hyp.id,
                        event_id=ev.id,
                        stance=cit.stance,
                        source_filename=ev.original_filename,
                        line_number=ev.line_number,
                        log_excerpt=cit.log_excerpt,
                        relationship_note=cit.relationship_note,
                    )
                )

        for rec in validated_output.recommendations:
            db.add(
                Recommendation(
                    investigation_id=investigation.id,
                    category=rec.category,
                    priority=rec.priority,
                    title=rec.title,
                    description=rec.description,
                    suggested_command_or_test=rec.suggested_command_or_test,
                )
            )

        investigation.status = "COMPLETED"
        investigation.completed_at = datetime.now(timezone.utc)
        incident.status = "INVESTIGATING"
        db.commit()
        db.refresh(investigation)
        return investigation

    except Exception as exc:
        investigation.status = "FAILED"
        investigation.error_message = str(exc)
        investigation.completed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(investigation)
        return investigation
