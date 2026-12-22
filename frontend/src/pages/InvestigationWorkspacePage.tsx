import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileCode2,
  Filter,
  GitCommitHorizontal,
  Layers,
  Play,
  Search,
  Sparkles,
  Terminal,
} from "lucide-react";
import {
  fetchIncidentDetail,
  fetchIncidentEvents,
  getReportDownloadUrl,
  getWebSocketUrl,
  simulateLiveStream,
  submitFeedback,
  triggerInvestigation,
} from "../services/api";
import type { Hypothesis, IncidentDetail, LogEvent } from "../types";
import { SeverityBadge, StatusBadge } from "../components/StatusBadge";

export function InvestigationWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<IncidentDetail | null>(null);
  const [events, setEvents] = useState<LogEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<LogEvent | null>(null);
  const [expandedEventIds, setExpandedEventIds] = useState<Set<string>>(new Set());
  const [rightTab, setRightTab] = useState<"hypotheses" | "evidence">("hypotheses");
  const [expandedHypId, setExpandedHypId] = useState<string | null>(null);

  // Filters
  const [severityFilter, setSeverityFilter] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [requestIdFilter, setRequestIdFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [runningInv, setRunningInv] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);

  // Feedback state
  const [rating, setRating] = useState(5);
  const [accurate, setAccurate] = useState(true);
  const [comment, setComment] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  const loadAll = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [incData, evData] = await Promise.all([
        fetchIncidentDetail(id),
        fetchIncidentEvents(id, { page_size: 300 }),
      ]);
      setDetail(incData);
      setEvents(evData.items);
      if (evData.items.length > 0 && !selectedEvent) {
        const firstErr =
          evData.items.find((e) => e.is_root_cause_candidate) ||
          evData.items.find((e) => e.severity === "ERROR" || e.severity === "CRITICAL") ||
          evData.items[0];
        setSelectedEvent(firstErr);
      }
      if (incData.latest_investigation?.hypotheses?.length) {
        setExpandedHypId(incData.latest_investigation.hypotheses[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    if (!id) return;

    const ws = new WebSocket(getWebSocketUrl(`/ws/incidents/${id}`));
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = (msg) => {
      try {
        const data = JSON.parse(msg.data);
        if (data.type === "event_ingested" && data.event) {
          setEvents((prev) =>
            prev.some((e) => e.id === data.event.id) ? prev : [...prev, data.event]
          );
          setLiveStatus(`Live event: ${data.event.severity} [${data.event.service_name || "unknown"}]`);
        } else if (data.type === "investigation_status") {
          setRunningInv(true);
          setLiveStatus(data.message || "Running investigation...");
        } else if (data.type === "investigation_completed") {
          setRunningInv(false);
          setStreaming(false);
          setLiveStatus(null);
          loadAll();
        }
      } catch {
        // Ignore malformed WS frames
      }
    };
    return () => ws.close();
  }, [id]);

  const handleSimulateStream = async () => {
    if (!id) return;
    setStreaming(true);
    setLiveStatus("Streaming live production logs...");
    try {
      await simulateLiveStream(id);
    } catch {
      setStreaming(false);
      setLiveStatus(null);
    }
  };

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (severityFilter && ev.severity !== severityFilter) return false;
      if (serviceFilter && ev.service_name !== serviceFilter) return false;
      if (requestIdFilter && ev.request_id !== requestIdFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const hit =
          ev.message.toLowerCase().includes(q) ||
          ev.raw_log_text.toLowerCase().includes(q) ||
          (ev.request_id || "").toLowerCase().includes(q) ||
          (ev.service_name || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [events, severityFilter, serviceFilter, requestIdFilter, searchQuery]);

  const services = useMemo(
    () => Array.from(new Set(events.map((e) => e.service_name).filter(Boolean) as string[])).sort(),
    [events]
  );

  const handleRunInvestigation = async () => {
    if (!id) return;
    setRunningInv(true);
    try {
      await triggerInvestigation(id);
      await loadAll();
      setRightTab("hypotheses");
    } finally {
      setRunningInv(false);
    }
  };

  const handleJumpToEvent = (eventId: string) => {
    const found = events.find((e) => e.id === eventId);
    if (found) {
      setSelectedEvent(found);
      setRightTab("evidence");
      setExpandedEventIds((prev) => new Set(prev).add(found.id));
    }
  };

  const toggleExpand = (eventId: string) => {
    setExpandedEventIds((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) next.delete(eventId);
      else next.add(eventId);
      return next;
    });
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail?.latest_investigation) return;
    await submitFeedback(detail.latest_investigation.id, {
      rating,
      accurate_root_cause: accurate,
      comment: comment || undefined,
    });
    setFeedbackSent(true);
  };

  if (loading) {
    return <div className="p-6 text-xs text-[#94A3B8]">Loading investigation workspace...</div>;
  }

  if (!detail) {
    return <div className="p-6 text-xs text-[#EF4444]">Incident not found.</div>;
  }

  const inv = detail.latest_investigation;

  return (
    <div className="h-[calc(100vh-3rem)] md:h-screen flex flex-col bg-[#0B0F19]">
      {/* Top Workspace Bar */}
      <div className="h-12 px-4 border-b border-[#263247] bg-[#111827] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-mono text-xs text-[#818CF8] shrink-0">
            {detail.incident_code}
          </span>
          <h1 className="text-xs sm:text-sm font-semibold truncate">{detail.title}</h1>
          <SeverityBadge severity={detail.severity} />
          <StatusBadge status={detail.status} />
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono rounded border ${
              wsConnected
                ? "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30"
                : "bg-[#151D2E] text-[#64748B] border-[#263247]"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? "bg-[#22C55E] animate-pulse" : "bg-[#64748B]"}`} />
            {wsConnected ? "LIVE" : "OFFLINE"}
          </span>
          {liveStatus && (
            <span className="hidden xl:inline text-[11px] font-mono text-[#818CF8] truncate max-w-[260px]">
              {liveStatus}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleSimulateStream}
            disabled={streaming}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#151D2E] hover:bg-[#1E293B] border border-[#263247] rounded text-[#22C55E] disabled:opacity-50"
          >
            {streaming ? "Streaming..." : "Simulate Live Stream"}
          </button>
          {inv && (
            <>
              <a
                href={getReportDownloadUrl(inv.id, "markdown")}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-[#151D2E] hover:bg-[#1E293B] border border-[#263247] rounded text-[#F8FAFC]"
              >
                <Download className="w-3 h-3" /> MD
              </a>
              <a
                href={getReportDownloadUrl(inv.id, "pdf")}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-[#151D2E] hover:bg-[#1E293B] border border-[#263247] rounded text-[#F8FAFC]"
              >
                <Download className="w-3 h-3" /> PDF
              </a>
            </>
          )}
          <button
            onClick={handleRunInvestigation}
            disabled={runningInv}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#6366F1] hover:bg-[#5558E6] text-white rounded disabled:opacity-50"
          >
            <Play className="w-3 h-3" />
            {runningInv ? "Analyzing..." : inv ? "Re-run Analysis" : "Start Investigation"}
          </button>
        </div>
      </div>

      {/* Three-Pane Diagnostic Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* LEFT PANE: Files, Services, Correlated Groups */}
        <aside className="hidden lg:flex lg:col-span-2 flex-col border-r border-[#263247] bg-[#111827]/60 overflow-y-auto">
          <div className="p-3 border-b border-[#263247]">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8] mb-2">
              Source Files ({detail.source_files.length})
            </div>
            <div className="space-y-1">
              {detail.source_files.map((f) => (
                <div
                  key={f.id}
                  className="text-xs flex items-center justify-between py-1 px-1.5 rounded bg-[#151D2E]/60 border border-[#263247]/60"
                >
                  <span className="font-mono text-[11px] truncate flex items-center gap-1.5">
                    <FileCode2 className="w-3 h-3 text-[#818CF8] shrink-0" />
                    {f.original_filename}
                  </span>
                  <span className="font-mono text-[10px] text-[#EF4444] ml-1">
                    {f.error_count}e
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 border-b border-[#263247]">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8] mb-2">
              Services ({services.length})
            </div>
            <div className="space-y-0.5">
              <button
                onClick={() => setServiceFilter("")}
                className={`w-full text-left px-2 py-1 rounded text-xs font-mono ${
                  !serviceFilter ? "bg-[#151D2E] text-[#F8FAFC]" : "text-[#94A3B8] hover:text-[#F8FAFC]"
                }`}
              >
                All services
              </button>
              {services.map((svc) => (
                <button
                  key={svc}
                  onClick={() => setServiceFilter(svc === serviceFilter ? "" : svc)}
                  className={`w-full text-left px-2 py-1 rounded text-xs font-mono truncate ${
                    serviceFilter === svc
                      ? "bg-[#6366F1]/20 text-[#818CF8] border border-[#6366F1]/40"
                      : "text-[#94A3B8] hover:text-[#F8FAFC]"
                  }`}
                >
                  {svc}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8] mb-2">
              Request Groups
            </div>
            <div className="space-y-1">
              {(detail.correlation_summary?.groups || []).slice(0, 12).map((g) => (
                <button
                  key={g.group_key}
                  onClick={() =>
                    setRequestIdFilter(requestIdFilter === g.group_key ? "" : g.group_key)
                  }
                  className={`w-full text-left px-2 py-1 rounded text-[11px] font-mono flex items-center justify-between border ${
                    requestIdFilter === g.group_key
                      ? "bg-[#6366F1]/20 border-[#6366F1]/40 text-[#F8FAFC]"
                      : "border-transparent text-[#94A3B8] hover:bg-[#151D2E]"
                  }`}
                >
                  <span className="truncate">{g.group_key}</span>
                  <span className={g.error_count > 0 ? "text-[#EF4444]" : "text-[#64748B]"}>
                    {g.event_count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER PANE: Chronological Incident Timeline */}
        <section className="lg:col-span-5 flex flex-col border-r border-[#263247] min-h-0">
          {/* Timeline Filter Bar */}
          <div className="p-2.5 border-b border-[#263247] bg-[#111827] flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative flex-1 min-w-[140px]">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search timeline..."
                className="w-full pl-7 pr-2 py-1 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
              />
            </div>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-2 py-1 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC]"
            >
              <option value="">All Levels</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="ERROR">ERROR</option>
              <option value="WARNING">WARNING</option>
              <option value="INFO">INFO</option>
            </select>
            {(severityFilter || serviceFilter || requestIdFilter || searchQuery) && (
              <button
                onClick={() => {
                  setSeverityFilter("");
                  setServiceFilter("");
                  setRequestIdFilter("");
                  setSearchQuery("");
                }}
                className="px-2 py-1 text-[11px] text-[#818CF8] hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          {/* Vertical Timeline */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {filteredEvents.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No events match the active filters.
              </div>
            ) : (
              filteredEvents.map((ev) => {
                const isSelected = selectedEvent?.id === ev.id;
                const isExpanded = expandedEventIds.has(ev.id);
                const dotColor =
                  ev.severity === "CRITICAL"
                    ? "bg-[#EF4444] ring-[#EF4444]/30"
                    : ev.severity === "ERROR"
                    ? "bg-[#F87171] ring-[#EF4444]/20"
                    : ev.severity === "WARNING"
                    ? "bg-[#F59E0B] ring-[#F59E0B]/20"
                    : "bg-[#64748B] ring-[#263247]";

                return (
                  <div
                    key={ev.id}
                    onClick={() => {
                      setSelectedEvent(ev);
                      setRightTab("evidence");
                    }}
                    className={`relative pl-6 pr-2.5 py-2 rounded border cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#151D2E] border-[#6366F1]/60"
                        : "bg-transparent border-transparent hover:bg-[#111827] hover:border-[#263247]"
                    }`}
                  >
                    {/* Vertical connecting line */}
                    <span className="absolute left-2.5 top-0 bottom-0 w-px bg-[#263247]" />
                    {/* Severity node */}
                    <span
                      className={`absolute left-[7px] top-3 w-2 h-2 rounded-full ring-4 ${dotColor}`}
                    />

                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[#94A3B8] shrink-0">
                          {ev.timestamp
                            ? new Date(ev.timestamp).toISOString().slice(11, 23) + "Z"
                            : "NO_TS"}
                        </span>
                        <SeverityBadge severity={ev.severity} />
                        {ev.service_name && (
                          <span className="font-mono text-[#818CF8] truncate">
                            {ev.service_name}
                          </span>
                        )}
                        {ev.is_root_cause_candidate && (
                          <span className="px-1.5 py-0.5 text-[10px] font-mono bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 rounded">
                            ROOT CANDIDATE
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(ev.id);
                        }}
                        className="text-[#64748B] hover:text-[#F8FAFC]"
                        aria-label="Toggle log details"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="mt-1 font-mono text-xs text-[#F8FAFC] break-words">
                      {ev.message}
                    </div>

                    <div className="mt-1 flex items-center gap-3 text-[10px] font-mono text-[#64748B]">
                      <span>
                        {ev.original_filename}:{ev.line_number}
                      </span>
                      {ev.request_id && <span>req={ev.request_id}</span>}
                      {ev.exception_type && (
                        <span className="text-[#F87171]">{ev.exception_type}</span>
                      )}
                    </div>

                    {isExpanded && (
                      <pre className="mt-2 p-2 bg-[#0B0F19] border border-[#263247] rounded text-[11px] font-mono text-[#94A3B8] overflow-x-auto whitespace-pre-wrap">
                        {ev.raw_log_text}
                      </pre>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* RIGHT PANE: Hypotheses & Selected Event Evidence */}
        <section className="lg:col-span-5 flex flex-col min-h-0 bg-[#111827]/40">
          <div className="flex border-b border-[#263247] bg-[#111827] shrink-0">
            <button
              onClick={() => setRightTab("hypotheses")}
              className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                rightTab === "hypotheses"
                  ? "border-[#6366F1] text-[#F8FAFC]"
                  : "border-transparent text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
              Investigation & Hypotheses
            </button>
            <button
              onClick={() => setRightTab("evidence")}
              className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                rightTab === "evidence"
                  ? "border-[#6366F1] text-[#F8FAFC]"
                  : "border-transparent text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              <Terminal className="w-3.5 h-3.5 text-[#94A3B8]" />
              Event Evidence
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {rightTab === "evidence" ? (
              selectedEvent ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={selectedEvent.severity} />
                      <span className="font-mono text-xs text-[#818CF8]">
                        {selectedEvent.original_filename}:{selectedEvent.line_number}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      {selectedEvent.id}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-[#111827] border border-[#263247] rounded p-3">
                    <div>
                      <div className="text-[10px] text-[#94A3B8] uppercase">Timestamp (UTC)</div>
                      <div className="font-mono text-[11px] mt-0.5">
                        {selectedEvent.timestamp || selectedEvent.original_timestamp || "null"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8] uppercase">Service</div>
                      <div className="font-mono text-[11px] mt-0.5">
                        {selectedEvent.service_name || "null"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8] uppercase">Request ID</div>
                      <div className="font-mono text-[11px] mt-0.5">
                        {selectedEvent.request_id || "null"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8] uppercase">Exception</div>
                      <div className="font-mono text-[11px] mt-0.5 text-[#F87171]">
                        {selectedEvent.exception_type || "null"}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-mono uppercase text-[#94A3B8] mb-1.5">
                      Original Source Log Entry
                    </div>
                    <pre className="p-3 bg-[#0B0F19] border border-[#263247] rounded font-mono text-xs text-[#F8FAFC] whitespace-pre-wrap break-all">
                      {selectedEvent.raw_log_text}
                    </pre>
                  </div>

                  {Object.keys(selectedEvent.parsed_fields || {}).length > 0 && (
                    <div>
                      <div className="text-[11px] font-mono uppercase text-[#94A3B8] mb-1.5">
                        Parsed Fields
                      </div>
                      <pre className="p-3 bg-[#0B0F19] border border-[#263247] rounded font-mono text-[11px] text-[#94A3B8] overflow-x-auto">
                        {JSON.stringify(selectedEvent.parsed_fields, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-[#64748B]">
                  Select any event in the timeline to inspect its raw source evidence.
                </div>
              )
            ) : !inv ? (
              <div className="p-6 text-center bg-[#111827] border border-[#263247] rounded">
                <p className="text-xs text-[#94A3B8]">
                  No investigation has been run for this incident yet.
                </p>
                <button
                  onClick={handleRunInvestigation}
                  disabled={runningInv}
                  className="mt-3 px-3 py-1.5 text-xs font-medium bg-[#6366F1] text-white rounded"
                >
                  Run AI Investigation
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary */}
                <div className="bg-[#111827] border border-[#263247] rounded p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase text-[#94A3B8]">
                      Executive Summary
                    </span>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      {inv.provider} / {inv.model_name}
                    </span>
                  </div>
                  <p className="text-xs text-[#F8FAFC] leading-relaxed">{inv.summary}</p>
                </div>

                {inv.validation_warnings.length > 0 && (
                  <div className="p-2.5 bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded text-[11px] text-[#FCD34D]">
                    {inv.validation_warnings.map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}

                {/* Insufficient Evidence or Hypotheses */}
                {inv.insufficient_evidence || inv.hypotheses.length === 0 ? (
                  <div className="p-4 bg-[#151D2E] border border-[#F59E0B]/30 rounded space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F59E0B]">
                      <AlertTriangle className="w-4 h-4" />
                      Insufficient evidence to determine the root cause.
                    </div>
                    <p className="text-xs text-[#94A3B8]">
                      TraceMind will not fabricate root-cause claims without supporting log evidence.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-mono uppercase text-[#94A3B8]">
                      Ranked Root-Cause Hypotheses
                    </div>
                    {inv.hypotheses.map((hyp: Hypothesis) => {
                      const open = expandedHypId === hyp.id;
                      const sup = hyp.evidence_links.filter((e) => e.stance === "SUPPORTING");
                      const con = hyp.evidence_links.filter((e) => e.stance === "CONTRADICTING");

                      return (
                        <div
                          key={hyp.id}
                          className={`bg-[#111827] border rounded transition-colors ${
                            hyp.rank === 1 ? "border-[#6366F1]/50" : "border-[#263247]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedHypId(open ? null : hyp.id)}
                            className="w-full p-3 text-left flex items-start justify-between gap-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] px-1.5 py-0.5 bg-[#151D2E] border border-[#263247] rounded text-[#818CF8]">
                                  #{hyp.rank}
                                </span>
                                <SeverityBadge severity={hyp.confidence} />
                                <span className="text-[11px] font-mono text-[#94A3B8]">
                                  {sup.length} supporting · {con.length} contradicting
                                </span>
                              </div>
                              <div className="text-xs font-semibold text-[#F8FAFC]">
                                {hyp.title}
                              </div>
                            </div>
                            {open ? (
                              <ChevronDown className="w-4 h-4 text-[#94A3B8] shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                            )}
                          </button>

                          {open && (
                            <div className="px-3 pb-3 pt-1 border-t border-[#263247] space-y-3 text-xs">
                              <p className="text-[#94A3B8] leading-relaxed">
                                {hyp.reasoning_summary}
                              </p>

                              {/* Supporting Evidence */}
                              <div>
                                <div className="text-[10px] font-mono uppercase text-[#22C55E] mb-1">
                                  Supporting Evidence ({sup.length})
                                </div>
                                <div className="space-y-1.5">
                                  {sup.map((ev) => (
                                    <button
                                      key={ev.id}
                                      type="button"
                                      onClick={() => handleJumpToEvent(ev.event_id)}
                                      className="w-full text-left p-2 bg-[#0B0F19] hover:bg-[#151D2E] border border-[#263247] rounded block"
                                    >
                                      <div className="font-mono text-[11px] text-[#818CF8]">
                                        {ev.source_filename}:{ev.line_number}
                                      </div>
                                      <div className="font-mono text-[11px] text-[#F8FAFC] truncate mt-0.5">
                                        {ev.log_excerpt}
                                      </div>
                                      <div className="text-[11px] text-[#94A3B8] mt-0.5">
                                        {ev.relationship_note}
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Contradicting Evidence */}
                              {con.length > 0 && (
                                <div>
                                  <div className="text-[10px] font-mono uppercase text-[#F59E0B] mb-1">
                                    Contradicting Evidence ({con.length})
                                  </div>
                                  <div className="space-y-1.5">
                                    {con.map((ev) => (
                                      <button
                                        key={ev.id}
                                        type="button"
                                        onClick={() => handleJumpToEvent(ev.event_id)}
                                        className="w-full text-left p-2 bg-[#0B0F19] hover:bg-[#151D2E] border border-[#263247] rounded block"
                                      >
                                        <div className="font-mono text-[11px] text-[#F59E0B]">
                                          {ev.source_filename}:{ev.line_number}
                                        </div>
                                        <div className="font-mono text-[11px] text-[#F8FAFC] truncate mt-0.5">
                                          {ev.log_excerpt}
                                        </div>
                                        <div className="text-[11px] text-[#94A3B8] mt-0.5">
                                          {ev.relationship_note}
                                        </div>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Verification & Regression Tests */}
                              {hyp.verification_steps.length > 0 && (
                                <div>
                                  <div className="text-[10px] font-mono uppercase text-[#94A3B8] mb-1">
                                    Verification Steps
                                  </div>
                                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[#CBD5E1]">
                                    {hyp.verification_steps.map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {hyp.regression_tests.length > 0 && (
                                <div>
                                  <div className="text-[10px] font-mono uppercase text-[#94A3B8] mb-1">
                                    Candidate Regression Tests
                                  </div>
                                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[#CBD5E1]">
                                    {hyp.regression_tests.map((t, i) => (
                                      <li key={i}>{t}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Recommendations */}
                {inv.recommendations.length > 0 && (
                  <div className="bg-[#111827] border border-[#263247] rounded p-3.5 space-y-2.5">
                    <div className="text-[11px] font-mono uppercase text-[#94A3B8]">
                      Recommended Actions & Regression Tests
                    </div>
                    {inv.recommendations.map((rec) => (
                      <div key={rec.id} className="p-2.5 bg-[#0B0F19] border border-[#263247] rounded text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#F8FAFC]">{rec.title}</span>
                          <SeverityBadge severity={rec.priority} />
                        </div>
                        <p className="text-[#94A3B8] text-[11px] mt-1">{rec.description}</p>
                        {rec.suggested_command_or_test && (
                          <pre className="mt-1.5 p-1.5 bg-[#111827] border border-[#263247] rounded font-mono text-[10px] text-[#818CF8] overflow-x-auto">
                            {rec.suggested_command_or_test}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Limitations */}
                {inv.limitations.length > 0 && (
                  <div className="bg-[#111827] border border-[#263247] rounded p-3.5">
                    <div className="text-[11px] font-mono uppercase text-[#94A3B8] mb-1.5">
                      Uncertainty & Limitations
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#94A3B8]">
                      {inv.limitations.map((lim, i) => (
                        <li key={i}>• {lim}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Engineer Feedback */}
                <form
                  onSubmit={handleFeedback}
                  className="bg-[#111827] border border-[#263247] rounded p-3.5 space-y-2.5"
                >
                  <div className="text-[11px] font-mono uppercase text-[#94A3B8]">
                    Investigation Feedback
                  </div>
                  {feedbackSent ? (
                    <div className="flex items-center gap-1.5 text-xs text-[#22C55E]">
                      <CheckCircle2 className="w-4 h-4" /> Feedback recorded.
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 text-xs">
                        <label className="flex items-center gap-1.5">
                          <span className="text-[#94A3B8]">Rating:</span>
                          <select
                            value={rating}
                            onChange={(e) => setRating(Number(e.target.value))}
                            className="px-2 py-1 bg-[#0B0F19] border border-[#263247] rounded"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n} / 5
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={accurate}
                            onChange={(e) => setAccurate(e.target.checked)}
                          />
                          <span className="text-[#94A3B8]">Root cause accurate</span>
                        </label>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Optional engineering notes..."
                          className="flex-1 px-2.5 py-1 text-xs bg-[#0B0F19] border border-[#263247] rounded"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1 text-xs bg-[#151D2E] hover:bg-[#1E293B] border border-[#263247] rounded"
                        >
                          Submit
                        </button>
                      </div>
                    </>
                  )}
                </form>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
