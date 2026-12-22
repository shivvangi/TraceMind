import io
from typing import List

from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from app.models import Event, Incident, Investigation


def build_markdown_report(
    incident: Incident,
    investigation: Investigation,
    significant_events: List[Event],
) -> str:
    """Generate a structured 13-section Markdown incident investigation report."""
    lines: List[str] = []
    lines.append(f"# Incident Investigation Report: {incident.title}")
    lines.append("")
    lines.append(f"- **Incident ID:** `{incident.incident_code}` (`{incident.id}`)")
    lines.append(f"- **Severity:** {incident.severity}")
    lines.append(f"- **Incident Status:** {incident.status}")
    lines.append(f"- **Investigation Status:** {investigation.status}")
    lines.append(f"- **AI Provider / Model:** `{investigation.provider}` / `{investigation.model_name}`")
    lines.append(
        f"- **Affected Services:** {', '.join(investigation.affected_services) if investigation.affected_services else 'None detected'}"
    )
    if investigation.time_window_start and investigation.time_window_end:
        lines.append(
            f"- **Time Window (UTC):** {investigation.time_window_start.isoformat()} to {investigation.time_window_end.isoformat()}"
        )
    lines.append("")

    lines.append("## 1. Incident Description")
    lines.append(incident.description or "_No description provided._")
    lines.append("")

    lines.append("## 2. Executive Summary")
    lines.append(investigation.summary or "_No summary available._")
    lines.append("")

    lines.append("## 3. Timeline of Significant Events")
    if significant_events:
        for ev in significant_events[:30]:
            ts = ev.timestamp.isoformat() if ev.timestamp else (ev.original_timestamp or "NO_TIMESTAMP")
            svc = ev.service_name or "unknown"
            req = f" req={ev.request_id}" if ev.request_id else ""
            lines.append(
                f"- `{ts}` **[{ev.severity}]** `{svc}`{req} — `{ev.original_filename}:{ev.line_number}`: {ev.message}"
            )
    else:
        lines.append("_No significant events recorded._")
    lines.append("")

    lines.append("## 4. Root-Cause Hypotheses")
    if investigation.insufficient_evidence or not investigation.hypotheses:
        lines.append("Insufficient evidence to determine the root cause.")
    else:
        for hyp in investigation.hypotheses:
            lines.append(f"### Rank #{hyp.rank}: {hyp.title} (Confidence: {hyp.confidence})")
            lines.append(hyp.reasoning_summary)
            lines.append("")
            sup = [e for e in hyp.evidence_links if e.stance == "SUPPORTING"]
            con = [e for e in hyp.evidence_links if e.stance == "CONTRADICTING"]

            lines.append("**Supporting Evidence:**")
            if sup:
                for e in sup:
                    lines.append(f"- `{e.source_filename}:{e.line_number}` (`{e.event_id}`): `{e.log_excerpt}` — {e.relationship_note}")
            else:
                lines.append("- None")

            lines.append("")
            lines.append("**Contradicting Evidence:**")
            if con:
                for e in con:
                    lines.append(f"- `{e.source_filename}:{e.line_number}` (`{e.event_id}`): `{e.log_excerpt}` — {e.relationship_note}")
            else:
                lines.append("- None")

            if hyp.verification_steps:
                lines.append("")
                lines.append("**Verification Steps:**")
                for step in hyp.verification_steps:
                    lines.append(f"- {step}")

            if hyp.regression_tests:
                lines.append("")
                lines.append("**Candidate Regression Tests:**")
                for test in hyp.regression_tests:
                    lines.append(f"- {test}")
            lines.append("")

    lines.append("## 5. Recommended Debugging Actions & Regression Tests")
    if investigation.recommendations:
        for rec in investigation.recommendations:
            lines.append(f"- **[{rec.priority} | {rec.category}] {rec.title}**: {rec.description}")
            if rec.suggested_command_or_test:
                lines.append(f"  - Suggested check/test: `{rec.suggested_command_or_test}`")
    else:
        lines.append("_No recommendations generated._")
    lines.append("")

    lines.append("## 6. Investigation Limitations & Uncertainty")
    if investigation.limitations:
        for lim in investigation.limitations:
            lines.append(f"- {lim}")
    else:
        lines.append("- Analysis is scoped to uploaded log files.")
    lines.append("")

    return "\n".join(lines)


def build_pdf_report(
    incident: Incident,
    investigation: Investigation,
    significant_events: List[Event],
) -> bytes:
    """Render the incident investigation report as a clean PDF document."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, title=f"TraceMind Report - {incident.incident_code}")
    styles = getSampleStyleSheet()
    story = []

    def add_heading(text: str, style_name: str = "Heading2"):
        story.append(Paragraph(_escape_html(text), styles[style_name]))
        story.append(Spacer(1, 6))

    def add_body(text: str):
        story.append(Paragraph(_escape_html(text), styles["BodyText"]))
        story.append(Spacer(1, 6))

    add_heading(f"TraceMind Investigation Report: {incident.title}", "Title")
    add_body(
        f"Incident: {incident.incident_code} | Severity: {incident.severity} | "
        f"Status: {investigation.status} | Model: {investigation.model_name}"
    )
    add_body(
        f"Affected Services: {', '.join(investigation.affected_services) if investigation.affected_services else 'None'}"
    )

    add_heading("1. Incident Description")
    add_body(incident.description or "No description provided.")

    add_heading("2. Executive Summary")
    add_body(investigation.summary or "No summary available.")

    add_heading("3. Timeline of Significant Events")
    for ev in significant_events[:25]:
        ts = ev.timestamp.isoformat() if ev.timestamp else (ev.original_timestamp or "NO_TS")
        add_body(f"[{ts}] [{ev.severity}] {ev.service_name or 'unknown'} ({ev.original_filename}:{ev.line_number}) - {ev.message}")

    add_heading("4. Root-Cause Hypotheses")
    if investigation.insufficient_evidence or not investigation.hypotheses:
        add_body("Insufficient evidence to determine the root cause.")
    else:
        for hyp in investigation.hypotheses:
            add_heading(f"Rank #{hyp.rank}: {hyp.title} ({hyp.confidence})", "Heading3")
            add_body(hyp.reasoning_summary)
            for link in hyp.evidence_links:
                add_body(f"[{link.stance}] {link.source_filename}:{link.line_number} - {link.log_excerpt}")

    add_heading("5. Recommendations & Regression Tests")
    for rec in investigation.recommendations:
        add_body(f"[{rec.priority} | {rec.category}] {rec.title}: {rec.description}")

    add_heading("6. Limitations")
    for lim in investigation.limitations:
        add_body(f"- {lim}")

    doc.build(story)
    return buffer.getvalue()


def _escape_html(text: str) -> str:
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )
