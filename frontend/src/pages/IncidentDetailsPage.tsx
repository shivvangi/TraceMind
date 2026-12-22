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
    return <div className="p-6 text-xs text-[#64748B]">Loading incident details...</div>;
  }

  if (!detail) {
    return <div className="p-6 text-xs text-[#DC2626]">Incident not found.</div>;
  }

  return (
    <div className="px-4 lg:px-8 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-medium text-[#4F46E5]">
              {detail.incident_code}
            </span>
            <SeverityBadge severity={detail.severity} />
            <StatusBadge status={detail.status} />
          </div>
          <h1 className="text-lg font-semibold tracking-tight mt-1 text-[#0F172A]">
            {detail.title}
          </h1>
          {detail.description && (
            <p className="text-xs text-[#475569] mt-1 max-w-3xl">
              {detail.description}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={detail.status}
            onChange={(e) => handleStatusChange(e.target.value as IncidentStatus)}
            className="px-2.5 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A]"
          >
            <option value="OPEN">OPEN</option>
            <option value="INVESTIGATING">INVESTIGATING</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="CLOSED">CLOSED</option>
          </select>
          <button
            onClick={handleRunInvestigation}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-md tm-btn-primary disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? "Running..." : "Run Investigation"}
          </button>
          <Link
            to={`/incidents/${detail.id}/investigation`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#334155] tm-btn-secondary"
          >
            Open Workspace <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Metadata Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 tm-card rounded-xl divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
        <div className="p-4">
          <div className="text-[10px] font-mono uppercase text-[#64748B]">Environment</div>
          <div className="mt-1 font-mono text-xs text-[#0F172A]">{detail.environment || "unspecified"}</div>
        </div>
        <div className="p-4">
          <div className="text-[10px] font-mono uppercase text-[#64748B]">Affected Services</div>
          <div className="mt-1 font-mono text-xs text-[#0F172A]">
            {detail.affected_services.length > 0
              ? detail.affected_services.join(", ")
              : "None detected"}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[10px] font-mono uppercase text-[#64748B]">Uploaded Files</div>
          <div className="mt-1 font-mono text-xs text-[#0F172A]">{detail.file_count}</div>
        </div>
        <div className="p-4">
          <div className="text-[10px] font-mono uppercase text-[#64748B]">Normalized Events</div>
          <div className="mt-1 font-mono text-xs text-[#0F172A]">{detail.event_count}</div>
        </div>
      </div>

      {/* Uploaded Files */}
      <div className="tm-card rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <h2 className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#475569]">
            Uploaded Log Files & Parsing Statistics
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[10px] font-mono uppercase text-[#64748B] bg-[#F8FAFC]/60">
                <th className="py-2 px-4">Filename</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Total Lines</th>
                <th className="py-2 px-3">Parsed</th>
                <th className="py-2 px-3">Malformed</th>
                <th className="py-2 px-3">Errors</th>
                <th className="py-2 px-3">Warnings</th>
                <th className="py-2 px-3">Info</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {detail.source_files.map((f) => (
                <tr key={f.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-2.5 px-4 font-mono flex items-center gap-2 text-[#0F172A]">
                    <FileCode2 className="w-3.5 h-3.5 text-[#4F46E5]" />
                    {f.original_filename}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={f.processing_status} />
                  </td>
                  <td className="py-2.5 px-3 font-mono">{f.total_lines}</td>
                  <td className="py-2.5 px-3 font-mono text-[#15803D]">{f.parsed_lines}</td>
                  <td className="py-2.5 px-3 font-mono text-[#B45309]">{f.malformed_lines}</td>
                  <td className="py-2.5 px-3 font-mono text-[#DC2626]">{f.error_count}</td>
                  <td className="py-2.5 px-3 font-mono text-[#D97706]">{f.warning_count}</td>
                  <td className="py-2.5 px-3 font-mono text-[#64748B]">{f.info_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detail.correlation_summary?.patterns && detail.correlation_summary.patterns.length > 0 && (
        <div className="tm-card rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <h2 className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#475569]">
              Deterministic Correlation Patterns
            </h2>
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {detail.correlation_summary.patterns.map((p, i) => (
              <div key={i} className="px-4 py-3 flex items-start justify-between gap-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium text-[#0F172A]">{p.title}</div>
                    <div className="text-[#475569] mt-0.5">{p.description}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <SeverityBadge severity={p.severity} />
                  <span className="font-mono text-[11px] text-[#64748B]">{p.count} events</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
