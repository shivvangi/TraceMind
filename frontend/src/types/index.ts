export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type IncidentStatus = "OPEN" | "INVESTIGATING" | "RESOLVED" | "CLOSED";
export type EventSeverity = "DEBUG" | "INFO" | "WARNING" | "ERROR" | "CRITICAL";
export type Confidence = "LOW" | "MEDIUM" | "HIGH";

export interface SourceFile {
  id: string;
  incident_id: string;
  original_filename: string;
  file_size_bytes: number;
  processing_status: string;
  total_lines: number;
  parsed_lines: number;
  malformed_lines: number;
  error_count: number;
  warning_count: number;
  info_count: number;
  parse_errors: Array<{ line_number: number; reason: string; raw: string }>;
  uploaded_at: string;
}

export interface LogEvent {
  id: string;
  incident_id: string;
  source_file_id: string;
  original_filename: string;
  line_number: number;
  timestamp: string | null;
  original_timestamp: string | null;
  severity: EventSeverity;
  service_name: string | null;
  environment: string | null;
  request_id: string | null;
  trace_id: string | null;
  exception_type: string | null;
  message: string;
  raw_log_text: string;
  parsed_fields: Record<string, unknown>;
  is_malformed: boolean;
  is_root_cause_candidate: boolean;
}

export interface EvidenceLink {
  id: string;
  event_id: string;
  stance: "SUPPORTING" | "CONTRADICTING";
  source_filename: string;
  line_number: number;
  log_excerpt: string;
  relationship_note: string;
}

export interface Hypothesis {
  id: string;
  rank: number;
  title: string;
  confidence: Confidence;
  reasoning_summary: string;
  related_services: string[];
  verification_steps: string[];
  regression_tests: string[];
  evidence_links: EvidenceLink[];
}

export interface Recommendation {
  id: string;
  category: string;
  priority: string;
  title: string;
  description: string;
  suggested_command_or_test: string | null;
}

export interface FeedbackItem {
  id: string;
  investigation_id: string;
  rating: number;
  accurate_root_cause: boolean | null;
  comment: string | null;
  created_at: string;
}

export interface Investigation {
  id: string;
  incident_id: string;
  status: string;
  provider: string;
  model_name: string;
  insufficient_evidence: boolean;
  summary: string | null;
  affected_services: string[];
  time_window_start: string | null;
  time_window_end: string | null;
  total_correlated_events: number;
  critical_findings: string[];
  correlation_summary: {
    affected_services?: string[];
    patterns?: Array<{
      pattern_type: string;
      severity: string;
      title: string;
      description: string;
      count: number;
      event_ids: string[];
      first_seen: string | null;
    }>;
    groups?: Array<{
      group_key: string;
      group_type: string;
      classification: string;
      services: string[];
      error_count: number;
      warning_count: number;
      event_count: number;
      event_ids: string[];
    }>;
    root_cause_candidate_ids?: string[];
    downstream_symptom_ids?: string[];
  };
  limitations: string[];
  validation_warnings: string[];
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
  hypotheses: Hypothesis[];
  recommendations: Recommendation[];
  feedback_items: FeedbackItem[];
}

export interface IncidentSummary {
  id: string;
  incident_code: string;
  title: string;
  description: string | null;
  severity: Severity;
  status: IncidentStatus;
  environment: string | null;
  affected_services: string[];
  file_count: number;
  event_count: number;
  latest_investigation_id: string | null;
  latest_investigation_status: string | null;
  created_at: string;
  updated_at: string;
}

export interface IncidentDetail extends IncidentSummary {
  source_files: SourceFile[];
  latest_investigation: Investigation | null;
  correlation_summary: Investigation["correlation_summary"] | null;
}

export interface DashboardData {
  stats: {
    total_incidents: number;
    active_investigations: number;
    resolved_incidents: number;
    critical_incidents: number;
  };
  severity_distribution: Array<{ severity: string; count: number }>;
  recent_incidents: IncidentSummary[];
  recent_files: SourceFile[];
  investigation_activity: Array<{
    id: string;
    incident_id: string;
    incident_code?: string;
    incident_title?: string;
    status: string;
    provider: string;
    model_name: string;
    insufficient_evidence: boolean;
    hypothesis_count?: number;
    started_at: string;
    completed_at: string | null;
  }>;
}

export interface PublicSettings {
  ai_provider: string;
  gemini_model: string;
  gemini_configured: boolean;
  max_upload_size_mb: number;
  max_files_per_incident: number;
  allowed_extensions: string[];
}
