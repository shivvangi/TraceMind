import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { DashboardPage } from "../pages/DashboardPage";
import { NewInvestigationPage } from "../pages/NewInvestigationPage";
import { InvestigationWorkspacePage } from "../pages/InvestigationWorkspacePage";
import * as api from "../services/api";

vi.mock("../services/api", async () => {
  const actual = await vi.importActual<typeof import("../services/api")>("../services/api");
  return {
    ...actual,
    fetchDashboard: vi.fn(),
    fetchIncidentDetail: vi.fn(),
    fetchIncidentEvents: vi.fn(),
    createIncident: vi.fn(),
    uploadIncidentFiles: vi.fn(),
    triggerInvestigation: vi.fn(),
  };
});

describe("TraceMind Frontend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders dashboard stats and recent incidents", async () => {
    vi.mocked(api.fetchDashboard).mockResolvedValue({
      stats: {
        total_incidents: 2,
        active_investigations: 1,
        resolved_incidents: 1,
        critical_incidents: 1,
      },
      severity_distribution: [
        { severity: "CRITICAL", count: 1 },
        { severity: "HIGH", count: 0 },
        { severity: "MEDIUM", count: 0 },
        { severity: "LOW", count: 1 },
      ],
      recent_incidents: [
        {
          id: "inc-1",
          incident_code: "INC-1001",
          title: "DB Pool Exhaustion",
          description: "API 500s",
          severity: "CRITICAL",
          status: "INVESTIGATING",
          environment: "production",
          affected_services: ["database-service", "api-service"],
          file_count: 2,
          event_count: 25,
          latest_investigation_id: "inv-1",
          latest_investigation_status: "COMPLETED",
          created_at: "2026-12-22T10:15:00Z",
          updated_at: "2026-12-22T10:16:00Z",
        },
      ],
      recent_files: [],
      investigation_activity: [],
    });

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect((await screen.findAllByText("DB Pool Exhaustion")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("INC-1001").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Operations Overview")).toBeInTheDocument();
  });

  it("renders new investigation form and validates file upload", async () => {
    render(
      <MemoryRouter>
        <NewInvestigationPage />
      </MemoryRouter>
    );

    expect(screen.getByText("New Investigation")).toBeInTheDocument();
    const titleInput = screen.getByPlaceholderText(/Production API 500/i);
    fireEvent.change(titleInput, { target: { value: "Test Outage" } });
    fireEvent.click(screen.getByText(/Upload Logs & Start Investigation/i));

    expect(
      await screen.findByText(/Please attach at least one log file/i)
    ).toBeInTheDocument();
  });

  it("renders investigation workspace timeline, filters, evidence panel, and hypotheses", async () => {
    vi.mocked(api.fetchIncidentDetail).mockResolvedValue({
      id: "inc-1",
      incident_code: "INC-1001",
      title: "API 500 Burst",
      description: "Pool exhausted",
      severity: "CRITICAL",
      status: "INVESTIGATING",
      environment: "production",
      affected_services: ["database-service", "api-service"],
      file_count: 1,
      event_count: 2,
      latest_investigation_id: "inv-1",
      latest_investigation_status: "COMPLETED",
      created_at: "2026-12-22T10:15:00Z",
      updated_at: "2026-12-22T10:16:00Z",
      source_files: [
        {
          id: "sf-1",
          incident_id: "inc-1",
          original_filename: "application.log",
          file_size_bytes: 1024,
          processing_status: "PARSED",
          total_lines: 2,
          parsed_lines: 2,
          malformed_lines: 0,
          error_count: 2,
          warning_count: 0,
          info_count: 0,
          parse_errors: [],
          uploaded_at: "2026-12-22T10:15:00Z",
        },
      ],
      correlation_summary: { groups: [] },
      latest_investigation: {
        id: "inv-1",
        incident_id: "inc-1",
        status: "COMPLETED",
        provider: "mock",
        model_name: "deterministic-evidence-analyzer",
        insufficient_evidence: false,
        summary: "Database connection pool exhaustion preceded API 500s.",
        affected_services: ["database-service", "api-service"],
        time_window_start: "2026-12-22T10:14:52Z",
        time_window_end: "2026-12-22T10:14:54Z",
        total_correlated_events: 2,
        critical_findings: ["Database Connection Pool Exhaustion"],
        correlation_summary: {},
        limitations: ["Scoped to uploaded logs."],
        validation_warnings: [],
        error_message: null,
        started_at: "2026-12-22T10:16:00Z",
        completed_at: "2026-12-22T10:16:02Z",
        hypotheses: [
          {
            id: "hyp-1",
            rank: 1,
            title: "Database Connection Pool Exhaustion",
            confidence: "HIGH",
            reasoning_summary: "Pool timeout occurred before HTTP 500.",
            related_services: ["database-service"],
            verification_steps: ["Check pg_stat_activity"],
            regression_tests: ["Add pool timeout test"],
            evidence_links: [
              {
                id: "el-1",
                event_id: "ev-1",
                stance: "SUPPORTING",
                source_filename: "application.log",
                line_number: 7,
                log_excerpt: "Connection acquisition timeout",
                relationship_note: "Root failure",
              },
            ],
          },
        ],
        recommendations: [],
        feedback_items: [],
      },
    });

    vi.mocked(api.fetchIncidentEvents).mockResolvedValue({
      items: [
        {
          id: "ev-1",
          incident_id: "inc-1",
          source_file_id: "sf-1",
          original_filename: "application.log",
          line_number: 7,
          timestamp: "2026-12-22T10:14:52Z",
          original_timestamp: "2026-12-22 10:14:52",
          severity: "ERROR",
          service_name: "database-service",
          environment: "production",
          request_id: "req-100",
          trace_id: "tr-100",
          exception_type: "PoolTimeoutError",
          message: "Connection acquisition timeout",
          raw_log_text: "2026-12-22 10:14:52 ERROR [database-service] Connection acquisition timeout",
          parsed_fields: {},
          is_malformed: false,
          is_root_cause_candidate: true,
        },
      ],
      total: 1,
      services: ["database-service"],
      exception_types: ["PoolTimeoutError"],
      severities: ["ERROR"],
    });

    render(
      <MemoryRouter initialEntries={["/incidents/inc-1/investigation"]}>
        <Routes>
          <Route path="/incidents/:id/investigation" element={<InvestigationWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Database Connection Pool Exhaustion")).toBeInTheDocument();
    expect(screen.getAllByText("Connection acquisition timeout").length).toBeGreaterThanOrEqual(1);

    // Click Event Evidence tab
    fireEvent.click(screen.getByText("Event Evidence"));
    await waitFor(() => {
      expect(screen.getByText("Original Source Log Entry")).toBeInTheDocument();
    });
  });
});
