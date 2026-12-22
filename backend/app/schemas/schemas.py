from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class IncidentCreate(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    description: Optional[str] = None
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] = "MEDIUM"
    environment: Optional[str] = None
    affected_services: List[str] = Field(default_factory=list)


class IncidentUpdate(BaseModel):
    status: Optional[Literal["OPEN", "INVESTIGATING", "RESOLVED", "CLOSED"]] = None
    severity: Optional[Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]] = None


class SourceFileOut(BaseModel):
    id: str
    incident_id: str
    original_filename: str
    file_size_bytes: int
    processing_status: str
    total_lines: int
    parsed_lines: int
    malformed_lines: int
    error_count: int
    warning_count: int
    info_count: int
    parse_errors: List[Dict[str, Any]]
    uploaded_at: datetime

    model_config = {"from_attributes": True}


class EventOut(BaseModel):
    id: str
    incident_id: str
    source_file_id: str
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
    parsed_fields: Dict[str, Any]
    is_malformed: bool
    is_root_cause_candidate: bool

    model_config = {"from_attributes": True}


class EvidenceLinkOut(BaseModel):
    id: str
    event_id: str
    stance: str
    source_filename: str
    line_number: int
    log_excerpt: str
    relationship_note: str

    model_config = {"from_attributes": True}


class HypothesisOut(BaseModel):
    id: str
    rank: int
    title: str
    confidence: str
    reasoning_summary: str
    related_services: List[str]
    verification_steps: List[str]
    regression_tests: List[str]
    evidence_links: List[EvidenceLinkOut]

    model_config = {"from_attributes": True}


class RecommendationOut(BaseModel):
    id: str
    category: str
    priority: str
    title: str
    description: str
    suggested_command_or_test: Optional[str]

    model_config = {"from_attributes": True}


class FeedbackCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    accurate_root_cause: Optional[bool] = None
    comment: Optional[str] = None


class FeedbackOut(BaseModel):
    id: str
    investigation_id: str
    rating: int
    accurate_root_cause: Optional[bool]
    comment: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class InvestigationOut(BaseModel):
    id: str
    incident_id: str
    status: str
    provider: str
    model_name: str
    insufficient_evidence: bool
    summary: Optional[str]
    affected_services: List[str]
    time_window_start: Optional[datetime]
    time_window_end: Optional[datetime]
    total_correlated_events: int
    critical_findings: List[str]
    correlation_summary: Dict[str, Any]
    limitations: List[str]
    validation_warnings: List[str]
    error_message: Optional[str]
    started_at: datetime
    completed_at: Optional[datetime]
    hypotheses: List[HypothesisOut]
    recommendations: List[RecommendationOut]
    feedback_items: List[FeedbackOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class IncidentSummaryOut(BaseModel):
    id: str
    incident_code: str
    title: str
    description: Optional[str]
    severity: str
    status: str
    environment: Optional[str]
    affected_services: List[str]
    file_count: int = 0
    event_count: int = 0
    latest_investigation_id: Optional[str] = None
    latest_investigation_status: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class IncidentDetailOut(IncidentSummaryOut):
    source_files: List[SourceFileOut] = Field(default_factory=list)
    latest_investigation: Optional[InvestigationOut] = None
    correlation_summary: Optional[Dict[str, Any]] = None


class PaginatedIncidentsOut(BaseModel):
    items: List[IncidentSummaryOut]
    total: int
    page: int
    page_size: int


class PaginatedEventsOut(BaseModel):
    items: List[EventOut]
    total: int
    page: int
    page_size: int
    services: List[str] = Field(default_factory=list)
    exception_types: List[str] = Field(default_factory=list)
    severities: List[str] = Field(default_factory=list)


class InvestigationCreateRequest(BaseModel):
    provider: Optional[str] = None


class LiveIngestRequest(BaseModel):
    lines: Optional[List[str]] = None
    raw: Optional[str] = None
    source_name: str = "live-stream.log"

