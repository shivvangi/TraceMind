import React, { useEffect, useState } from "react";
import { Check, Copy, Search } from "lucide-react";
import { fetchIncidentEvents, fetchIncidents } from "../services/api";
import type { IncidentSummary, LogEvent } from "../types";
import { SeverityBadge } from "../components/StatusBadge";

export function EvidenceExplorerPage() {
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [selectedIncId, setSelectedIncId] = useState("");
  const [events, setEvents] = useState<LogEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<LogEvent | null>(null);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchIncidents({ page_size: 50 }).then((res) => {
      setIncidents(res.items);
      if (res.items.length > 0) {
        setSelectedIncId(res.items[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedIncId) return;
    fetchIncidentEvents(selectedIncId, {
      search: search || undefined,
      severity: severity || undefined,
      page_size: 200,
    }).then((res) => {
      setEvents(res.items);
      if (res.items.length > 0) setSelectedEvent(res.items[0]);
    });
  }, [selectedIncId, severity, search]);

  return (
    <div className="px-4 lg:px-8 py-6 space-y-4">
      <div className="border-b border-[#E2E8F0] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#0F172A]">Evidence Explorer</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Inspect raw log lines, source line numbers, and normalized event metadata.
          </p>
        </div>
        <select
          value={selectedIncId}
          onChange={(e) => setSelectedIncId(e.target.value)}
          className="px-3 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A]"
        >
          {incidents.map((inc) => (
            <option key={inc.id} value={inc.id}>
              {inc.incident_code} — {inc.title}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 tm-card p-2.5 rounded-lg">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by message, request_id, or service..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A]"
          />
        </div>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#334155]"
        >
          <option value="">All Levels</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="ERROR">ERROR</option>
          <option value="WARNING">WARNING</option>
          <option value="INFO">INFO</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 tm-card rounded-xl overflow-hidden">
          <div className="max-h-[600px] overflow-y-auto divide-y divide-[#F1F5F9] font-mono text-xs">
            {events.length === 0 ? (
              <div className="p-6 text-center text-[#64748B]">No events found.</div>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => setSelectedEvent(ev)}
                  className={`px-3 py-2 flex items-start gap-3 cursor-pointer transition-colors ${
                    selectedEvent?.id === ev.id ? "bg-[#EEF2FF]/70" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span className="text-[#94A3B8] w-10 shrink-0 text-right select-none">
                    {ev.line_number}
                  </span>
                  <SeverityBadge severity={ev.severity} />
                  <span className="text-[#4F46E5] font-medium shrink-0">{ev.original_filename}</span>
                  <span className="text-[#0F172A] break-all">{ev.raw_log_text}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="tm-card rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#64748B]">
              Source Evidence Inspector
            </div>
            {selectedEvent && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(selectedEvent.raw_log_text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono bg-white/70 hover:bg-white border border-[#E2E8F0] rounded-md text-[#334155] tm-btn-secondary"
              >
                {copied ? <Check className="w-3 h-3 text-[#16A34A]" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            )}
          </div>
          {selectedEvent ? (
            <div className="space-y-3 text-xs">
              <div className="font-mono font-medium text-[#4F46E5]">
                {selectedEvent.original_filename}:{selectedEvent.line_number}
              </div>
              <pre className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg font-mono text-[11px] text-[#0F172A] whitespace-pre-wrap break-all">
                {selectedEvent.raw_log_text}
              </pre>
              <div className="space-y-1 font-mono text-[11px] text-[#475569]">
                <div>event_id: {selectedEvent.id}</div>
                <div>timestamp: {selectedEvent.timestamp || "null"}</div>
                <div>service: {selectedEvent.service_name || "null"}</div>
                <div>request_id: {selectedEvent.request_id || "null"}</div>
                <div>trace_id: {selectedEvent.trace_id || "null"}</div>
                <div>exception: {selectedEvent.exception_type || "null"}</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#64748B]">Select a log line to inspect.</div>
          )}
        </div>
      </div>
    </div>
  );
}
