import axios from "axios";
import type {
  DashboardData,
  IncidentDetail,
  IncidentSummary,
  Investigation,
  LogEvent,
  PublicSettings,
  SourceFile,
} from "../types";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 60000,
});

export async function fetchDashboard(): Promise<DashboardData> {
  const { data } = await api.get<DashboardData>("/dashboard");
  return data;
}

export async function fetchIncidents(params?: {
  search?: string;
  severity?: string;
  status?: string;
  sort_by?: string;
  sort_dir?: string;
  page?: number;
  page_size?: number;
}): Promise<{ items: IncidentSummary[]; total: number; page: number; page_size: number }> {
  const { data } = await api.get("/incidents", { params });
  return data;
}

export async function fetchIncidentDetail(id: string): Promise<IncidentDetail> {
  const { data } = await api.get<IncidentDetail>(`/incidents/${id}`);
  return data;
}

export async function createIncident(payload: {
  title: string;
  description?: string;
  severity: string;
  environment?: string;
  affected_services?: string[];
}): Promise<IncidentSummary> {
  const { data } = await api.post<IncidentSummary>("/incidents", payload);
  return data;
}

export async function updateIncident(
  id: string,
  payload: { status?: string; severity?: string }
): Promise<IncidentSummary> {
  const { data } = await api.patch<IncidentSummary>(`/incidents/${id}`, payload);
  return data;
}

export async function deleteIncident(id: string): Promise<void> {
  await api.delete(`/incidents/${id}`);
}

export async function uploadIncidentFiles(
  incidentId: string,
  files: File[],
  onProgress?: (pct: number) => void
): Promise<SourceFile[]> {
  const formData = new FormData();
  files.forEach((f) => formData.append("files", f));
  const { data } = await api.post<SourceFile[]>(
    `/incidents/${incidentId}/files`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    }
  );
  return data;
}

export async function fetchIncidentEvents(
  incidentId: string,
  params?: {
    severity?: string;
    service?: string;
    request_id?: string;
    trace_id?: string;
    exception_type?: string;
    search?: string;
    page?: number;
    page_size?: number;
  }
): Promise<{
  items: LogEvent[];
  total: number;
  services: string[];
  exception_types: string[];
  severities: string[];
}> {
  const { data } = await api.get(`/incidents/${incidentId}/events`, { params });
  return data;
}

export async function triggerInvestigation(
  incidentId: string,
  provider?: string
): Promise<Investigation> {
  const { data } = await api.post<Investigation>(
    `/incidents/${incidentId}/investigations`,
    provider ? { provider } : {}
  );
  return data;
}

export async function fetchInvestigation(investigationId: string): Promise<Investigation> {
  const { data } = await api.get<Investigation>(`/investigations/${investigationId}`);
  return data;
}

export async function fetchReportMarkdown(investigationId: string): Promise<{
  incident_code: string;
  incident_title: string;
  investigation_id: string;
  markdown: string;
}> {
  const { data } = await api.get(`/investigations/${investigationId}/report`, {
    params: { format: "json" },
  });
  return data;
}

export function getReportDownloadUrl(
  investigationId: string,
  format: "markdown" | "pdf"
): string {
  return `${API_BASE_URL}/api/investigations/${investigationId}/report?format=${format}`;
}

export async function submitFeedback(
  investigationId: string,
  payload: { rating: number; accurate_root_cause?: boolean; comment?: string }
) {
  const { data } = await api.post(`/investigations/${investigationId}/feedback`, payload);
  return data;
}

export async function loadDemoScenarios(): Promise<{
  loaded_incident_ids: string[];
  count: number;
}> {
  const { data } = await api.post("/demo/load");
  return data;
}

export async function fetchSettings(): Promise<PublicSettings> {
  const { data } = await api.get<PublicSettings>("/settings");
  return data;
}

export function getWebSocketUrl(path: string): string {
  const wsBase = API_BASE_URL.replace(/^http/i, "ws");
  return `${wsBase}/api${path}`;
}

export async function simulateLiveStream(incidentId: string): Promise<{ status: string }> {
  const { data } = await api.post(`/incidents/${incidentId}/simulate-stream`);
  return data;
}

export async function ingestLiveLogs(
  incidentId: string,
  raw: string,
  sourceName = "live-stream.log"
) {
  const { data } = await api.post(`/incidents/${incidentId}/ingest`, {
    raw,
    source_name: sourceName,
  });
  return data;
}
