import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, FileCode2, Play, ShieldAlert } from "lucide-react";
import {
  fetchIncidentDetail,
  triggerInvestigation,
  updateIncident,
} from "../services/api";
import type { IncidentDetail, IncidentStatus } from "../types";
import { SeverityBadge, StatusBadge } from "../components/StatusBadge";

export function IncidentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<IncidentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetchIncidentDetail(id);
      setDetail(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleRunInvestigation = async () => {
    if (!id) return;
    setRunning(true);
    try {
      await triggerInvestigation(id);
      navigate(`/incidents/${id}/investigation`);
    } finally {
      setRunning(false);
    }
  };

  const handleStatusChange = async (newStatus: IncidentStatus) => {
    if (!id) return;
    await updateIncident(id, { status: newStatus });
    await load();
  };

  if (loading) {
    return <div className="p-6 text-xs text-[#94A3B8]">Loading incident details...</div>;
  }

  if (!detail) {
    return <div className="p-6 text-xs text-[#EF4444]">Incident not found.</div>;
  }

  return (
    <div className="p-5 max-w-[1440px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#263247] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs text-[#818CF8]">
              {detail.incident_code}
            </span>
            <SeverityBadge severity={detail.severity} />
            <StatusBadge status={detail.status} />
          </div>
          <h1 className="text-lg font-semibold tracking-tight mt-1">
            {detail.title}
          </h1>
          {detail.description && (
            <p className="text-xs text-[#94A3B8] mt-1 max-w-3xl">
              {detail.description}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={detail.status}
            onChange={(e) => handleStatusChange(e.target.value as IncidentStatus)}
            className="px-2.5 py-1.5 text-xs bg-[#111827] border border-[#263247] rounded text-[#F8FAFC]"
          >
            <option value="OPEN">OPEN</option>
            <option value="INVESTIGATING">INVESTIGATING</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="CLOSED">CLOSED</option>
          </select>
          <button
            onClick={handleRunInvestigation}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#6366F1] hover:bg-[#5558E6] text-white rounded disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? "Running..." : "Run Investigation"}
          </button>
          <Link
            to={`/incidents/${detail.id}/investigation`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#151D2E] hover:bg-[#1E293B] border border-[#263247] rounded"
          >
            Open Workspace <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Metadata Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 bg-[#111827] border border-[#263247] rounded divide-y md:divide-y-0 md:divide-x divide-[#263247]">
        <div className="p-3.5">
          <div className="text-[11px] uppercase text-[#94A3B8]">Environment</div>
          <div className="mt-1 font-mono text-xs">{detail.environment || "unspecified"}</div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] uppercase text-[#94A3B8]">Affected Services</div>
          <div className="mt-1 font-mono text-xs">
            {detail.affected_services.length > 0
              ? detail.affected_services.join(", ")
              : "None detected"}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] uppercase text-[#94A3B8]">Uploaded Files</div>
          <div className="mt-1 font-mono text-xs">{detail.file_count}</div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] uppercase text-[#94A3B8]">Normalized Events</div>
          <div className="mt-1 font-mono text-xs">{detail.event_count}</div>
        </div>
      </div>

      {/* Uploaded Files & Parsing Stats */}
      <div className="bg-[#111827] border border-[#263247] rounded">
        <div className="px-4 py-3 border-b border-[#263247]">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            Uploaded Log Files & Parsing Statistics
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#263247] text-[11px] font-mono uppercase text-[#94A3B8] bg-[#0B0F19]/40">
                <th className="py-2 px-3">Filename</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Total Lines</th>
                <th className="py-2 px-3">Parsed</th>
                <th className="py-2 px-3">Malformed</th>
                <th className="py-2 px-3">Errors</th>
                <th className="py-2 px-3">Warnings</th>
                <th className="py-2 px-3">Info</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263247]">
              {detail.source_files.map((f) => (
                <tr key={f.id}>
                  <td className="py-2.5 px-3 font-mono flex items-center gap-2">
                    <FileCode2 className="w-3.5 h-3.5 text-[#818CF8]" />
                    {f.original_filename}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={f.processing_status} />
                  </td>
                  <td className="py-2.5 px-3 font-mono">{f.total_lines}</td>
                  <td className="py-2.5 px-3 font-mono text-[#22C55E]">{f.parsed_lines}</td>
                  <td className="py-2.5 px-3 font-mono text-[#F59E0B]">{f.malformed_lines}</td>
                  <td className="py-2.5 px-3 font-mono text-[#EF4444]">{f.error_count}</td>
                  <td className="py-2.5 px-3 font-mono text-[#F59E0B]">{f.warning_count}</td>
                  <td className="py-2.5 px-3 font-mono text-[#94A3B8]">{f.info_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deterministic Patterns */}
      {detail.correlation_summary?.patterns && detail.correlation_summary.patterns.length > 0 && (
        <div className="bg-[#111827] border border-[#263247] rounded">
          <div className="px-4 py-3 border-b border-[#263247]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Deterministic Correlation Patterns
            </h2>
          </div>
          <div className="divide-y divide-[#263247]">
            {detail.correlation_summary.patterns.map((p, i) => (
              <div key={i} className="px-4 py-3 flex items-start justify-between gap-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium text-[#F8FAFC]">{p.title}</div>
                    <div className="text-[#94A3B8] mt-0.5">{p.description}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <SeverityBadge severity={p.severity} />
                  <span className="font-mono text-[11px] text-[#94A3B8]">{p.count} events</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
