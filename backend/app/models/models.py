import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(40), nullable=False, default="engineer")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    incidents: Mapped[List["Incident"]] = relationship("Incident", back_populates="created_by_user")


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    incident_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="MEDIUM", index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="OPEN", index=True)
    environment: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    affected_services: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    created_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    __table_args__ = (
        CheckConstraint("severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')", name="ck_incident_severity"),
        CheckConstraint("status IN ('OPEN', 'INVESTIGATING', 'RESOLVED', 'CLOSED')", name="ck_incident_status"),
    )

    created_by_user: Mapped[Optional["User"]] = relationship("User", back_populates="incidents")
    source_files: Mapped[List["SourceFile"]] = relationship(
        "SourceFile", back_populates="incident", cascade="all, delete-orphan"
    )
    events: Mapped[List["Event"]] = relationship(
        "Event", back_populates="incident", cascade="all, delete-orphan"
    )
    investigations: Mapped[List["Investigation"]] = relationship(
        "Investigation", back_populates="incident", cascade="all, delete-orphan"
    )


class SourceFile(Base):
    __tablename__ = "source_files"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    incident_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    content_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    processing_status: Mapped[str] = mapped_column(String(32), nullable=False, default="PENDING")
    total_lines: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    parsed_lines: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    malformed_lines: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    warning_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    info_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    parse_errors: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    incident: Mapped["Incident"] = relationship("Incident", back_populates="source_files")
    events: Mapped[List["Event"]] = relationship(
        "Event", back_populates="source_file", cascade="all, delete-orphan"
    )


class Event(Base):
    __tablename__ = "events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    incident_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_file_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("source_files.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    line_number: Mapped[int] = mapped_column(Integer, nullable=False)
    timestamp: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    original_timestamp: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="INFO", index=True)
    service_name: Mapped[Optional[str]] = mapped_column(String(128), nullable=True, index=True)
    environment: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    request_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True, index=True)
    trace_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True, index=True)
    exception_type: Mapped[Optional[str]] = mapped_column(String(128), nullable=True, index=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    raw_log_text: Mapped[str] = mapped_column(Text, nullable=False)
    parsed_fields: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    is_malformed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_root_cause_candidate: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    __table_args__ = (
        Index("ix_events_incident_ts", "incident_id", "timestamp"),
        Index("ix_events_incident_req", "incident_id", "request_id"),
    )

    incident: Mapped["Incident"] = relationship("Incident", back_populates="events")
    source_file: Mapped["SourceFile"] = relationship("SourceFile", back_populates="events")
    evidence_links: Mapped[List["EvidenceLink"]] = relationship(
        "EvidenceLink", back_populates="event", cascade="all, delete-orphan"
    )


class Investigation(Base):
    __tablename__ = "investigations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    incident_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="PENDING", index=True)
    provider: Mapped[str] = mapped_column(String(64), nullable=False, default="gemini")
    model_name: Mapped[str] = mapped_column(String(128), nullable=False, default="gemini-2.5-flash")
    insufficient_evidence: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    affected_services: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    time_window_start: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    time_window_end: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    total_correlated_events: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    critical_findings: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    correlation_summary: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    limitations: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    validation_warnings: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    incident: Mapped["Incident"] = relationship("Incident", back_populates="investigations")
    hypotheses: Mapped[List["Hypothesis"]] = relationship(
        "Hypothesis", back_populates="investigation", cascade="all, delete-orphan", order_by="Hypothesis.rank"
    )
    recommendations: Mapped[List["Recommendation"]] = relationship(
        "Recommendation", back_populates="investigation", cascade="all, delete-orphan"
    )
    feedback_items: Mapped[List["Feedback"]] = relationship(
        "Feedback", back_populates="investigation", cascade="all, delete-orphan"
    )


class Hypothesis(Base):
    __tablename__ = "hypotheses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    investigation_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("investigations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rank: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    confidence: Mapped[str] = mapped_column(String(16), nullable=False, default="MEDIUM")
    reasoning_summary: Mapped[str] = mapped_column(Text, nullable=False)
    related_services: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    verification_steps: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    regression_tests: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)

    __table_args__ = (
        CheckConstraint("confidence IN ('LOW', 'MEDIUM', 'HIGH')", name="ck_hypothesis_confidence"),
    )

    investigation: Mapped["Investigation"] = relationship("Investigation", back_populates="hypotheses")
    evidence_links: Mapped[List["EvidenceLink"]] = relationship(
        "EvidenceLink", back_populates="hypothesis", cascade="all, delete-orphan"
    )


class EvidenceLink(Base):
    __tablename__ = "evidence_links"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    hypothesis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("hypotheses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stance: Mapped[str] = mapped_column(String(20), nullable=False, default="SUPPORTING")
    source_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    line_number: Mapped[int] = mapped_column(Integer, nullable=False)
    log_excerpt: Mapped[str] = mapped_column(Text, nullable=False)
    relationship_note: Mapped[str] = mapped_column(Text, nullable=False)

    __table_args__ = (
        CheckConstraint("stance IN ('SUPPORTING', 'CONTRADICTING')", name="ck_evidence_stance"),
    )

    hypothesis: Mapped["Hypothesis"] = relationship("Hypothesis", back_populates="evidence_links")
    event: Mapped["Event"] = relationship("Event", back_populates="evidence_links")


class Recommendation(Base):
    __tablename__ = "recommendations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    investigation_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("investigations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="DEBUGGING")
    priority: Mapped[str] = mapped_column(String(20), nullable=False, default="MEDIUM")
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    suggested_command_or_test: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    investigation: Mapped["Investigation"] = relationship("Investigation", back_populates="recommendations")


class Feedback(Base):
    __tablename__ = "feedback"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    investigation_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("investigations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    accurate_root_cause: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    __table_args__ = (
        CheckConstraint("rating >= 1 AND rating <= 5", name="ck_feedback_rating"),
    )

    investigation: Mapped["Investigation"] = relationship("Investigation", back_populates="feedback_items")
