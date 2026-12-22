import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpDown, Plus, Search, Trash2 } from "lucide-react";
import { deleteIncident, fetchIncidents } from "../services/api";
import type { IncidentSummary } from "../types";
import { SeverityBadge, StatusBadge } from "../components/StatusBadge";

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("");
  const [status, setStatus] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchIncidents({
        search: search || undefined,
        severity: severity || undefined,
        status: status || undefined,
        sort_by: "created_at",
        sort_dir: sortDir,
      });
      setIncidents(res.items);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [severity, status, sortDir]);

  return (
    <div className="p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#263247] pb-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Incidents</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            {total} total incident{total === 1 ? "" : "s"} tracked in database
          </p>
        </div>
        <Link
          to="/new"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#6366F1] hover:bg-[#5558E6] text-white rounded"
        >
          <Plus className="w-3.5 h-3.5" />
          New Investigation
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 bg-[#111827] border border-[#263247] p-3 rounded">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-2" />
          <input
            type="text"
            placeholder="Search by code, title, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            className="w-full pl-8 pr-3 py-1 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
          />
        </div>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="px-2.5 py-1 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC]"
        >
          <option value="">All Severities</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-2.5 py-1 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC]"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="INVESTIGATING">INVESTIGATING</option>
          <option value="RESOLVED">RESOLVED</option>
          <option value="CLOSED">CLOSED</option>
        </select>
        <button
          onClick={() => setSortDir(sortDir === "desc" ? "asc" : "desc")}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-[#151D2E] border border-[#263247] rounded text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <ArrowUpDown className="w-3 h-3" />
          {sortDir === "desc" ? "Newest" : "Oldest"}
        </button>
        <button
          onClick={load}
          className="px-3 py-1 text-xs bg-[#6366F1] text-white rounded hover:bg-[#5558E6]"
        >
          Search
        </button>
      </div>

      {/* Dense Table */}
      <div className="bg-[#111827] border border-[#263247] rounded overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#263247] text-[11px] font-mono uppercase text-[#94A3B8] bg-[#0B0F19]/40">
              <th className="py-2.5 px-3">Code</th>
              <th className="py-2.5 px-3">Title</th>
              <th className="py-2.5 px-3">Severity</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Services</th>
              <th className="py-2.5 px-3">Logs</th>
              <th className="py-2.5 px-3">Investigation</th>
              <th className="py-2.5 px-3">Created</th>
              <th className="py-2.5 px-3 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#263247] text-xs">
            {loading ? (
              <tr>
                <td colSpan={9} className="p-6 text-center text-[#94A3B8]">
                  Loading incidents...
                </td>
              </tr>
            ) : incidents.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-6 text-center text-[#94A3B8]">
                  No incidents match your filters.
                </td>
              </tr>
            ) : (
              incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-[#151D2E] transition-colors">
                  <td className="py-2.5 px-3 font-mono text-[#818CF8]">
                    <Link to={`/incidents/${inc.id}`} className="hover:underline">
                      {inc.incident_code}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#F8FAFC]">
                    <Link to={`/incidents/${inc.id}/investigation`} className="hover:underline">
                      {inc.title}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3">
                    <SeverityBadge severity={inc.severity} />
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={inc.status} />
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#94A3B8]">
                    {inc.affected_services.slice(0, 3).join(", ") || "—"}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#94A3B8]">
                    {inc.file_count} files / {inc.event_count} events
                  </td>
                  <td className="py-2.5 px-3">
                    {inc.latest_investigation_status ? (
                      <StatusBadge status={inc.latest_investigation_status} />
                    ) : (
                      <span className="text-[#64748B]">Not run</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#94A3B8] whitespace-nowrap">
                    {new Date(inc.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteIncident(inc.id);
                        await load();
                      }}
                      title="Delete incident"
                      className="p-1 text-[#64748B] hover:text-[#FCA5A5]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
