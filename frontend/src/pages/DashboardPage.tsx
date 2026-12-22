import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Database,
  FileCode2,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { fetchDashboard, getWebSocketUrl, loadDemoScenarios } from "../services/api";
import type { DashboardData } from "../types";
import { SeverityBadge, StatusBadge } from "../components/StatusBadge";

const SEV_COLORS: Record<string, string> = {
  CRITICAL: "#EF4444",
  HIGH: "#F59E0B",
  MEDIUM: "#6366F1",
  LOW: "#64748B",
};

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [search, setSearch] = useState("");
  const [sevFilter, setSevFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchDashboard();
      setData(res);
    } catch (err) {
      setError("Unable to reach TraceMind API. Ensure backend is running on port 8000.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const ws = new WebSocket(getWebSocketUrl("/ws/live"));
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = () => {
      fetchDashboard().then(setData).catch(() => {});
    };
    return () => ws.close();
  }, []);

  const handleLoadDemo = async () => {
    try {
      setLoadingDemo(true);
      await loadDemoScenarios();
      await load();
    } catch {
      setError("Failed to load demo incidents.");
    } finally {
      setLoadingDemo(false);
    }
  };

  const filteredIncidents = (data?.recent_incidents || []).filter((inc) => {
    const matchesSearch =
      !search ||
      inc.title.toLowerCase().includes(search.toLowerCase()) ||
      inc.incident_code.toLowerCase().includes(search.toLowerCase());
    const matchesSev = !sevFilter || inc.severity === sevFilter;
    return matchesSearch && matchesSev;
  });

  return (
    <div className="p-5 max-w-[1440px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#263247] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-semibold tracking-tight text-[#F8FAFC]">
              Operations Overview
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono rounded border ${
                wsConnected
                  ? "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30"
                  : "bg-[#151D2E] text-[#64748B] border-[#263247]"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? "bg-[#22C55E] animate-pulse" : "bg-[#64748B]"}`} />
              {wsConnected ? "LIVE" : "OFFLINE"}
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Evidence-backed incident telemetry, log ingestion, and active root-cause investigations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleLoadDemo}
            disabled={loadingDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#151D2E] hover:bg-[#1E293B] text-[#F8FAFC] border border-[#263247] rounded transition-colors disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5 text-[#6366F1]" />
            {loadingDemo ? "Loading Demo..." : "Load Demo Scenario"}
          </button>
          <Link
            to="/new"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#6366F1] hover:bg-[#5558E6] text-white rounded transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Investigation
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 text-xs bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#FCA5A5] rounded">
          {error}
        </div>
      )}

      {/* Metrics Strip (compact, non-generic border-divided strip) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#111827] border border-[#263247] rounded divide-y lg:divide-y-0 lg:divide-x divide-[#263247]">
        <div className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
            Total Incidents
          </div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#F8FAFC]">
            {loading ? "—" : data?.stats.total_incidents ?? 0}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
            Active Investigations
          </div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#818CF8]">
            {loading ? "—" : data?.stats.active_investigations ?? 0}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
            Resolved Incidents
          </div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#22C55E]">
            {loading ? "—" : data?.stats.resolved_incidents ?? 0}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
            Critical Incidents
          </div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#EF4444]">
            {loading ? "—" : data?.stats.critical_incidents ?? 0}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {!loading && data && data.stats.total_incidents === 0 ? (
        <div className="bg-[#111827] border border-[#263247] rounded p-10 text-center">
          <Sparkles className="w-8 h-8 text-[#6366F1] mx-auto mb-3" />
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            No incidents recorded yet
          </h2>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto mt-1.5">
            Upload production log files (.log, .txt, .jsonl, .json) to start an
            evidence-grounded investigation, or load the built-in Database Connection Pool
            Exhaustion demo scenario.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              onClick={handleLoadDemo}
              disabled={loadingDemo}
              className="px-3.5 py-2 text-xs font-medium bg-[#151D2E] hover:bg-[#1E293B] border border-[#263247] rounded text-[#F8FAFC]"
            >
              {loadingDemo ? "Loading..." : "Load Demo Incidents"}
            </button>
            <Link
              to="/new"
              className="px-3.5 py-2 text-xs font-medium bg-[#6366F1] hover:bg-[#5558E6] rounded text-white"
            >
              Create First Incident
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left 2/3: Recent Incidents Table */}
          <div className="lg:col-span-2 bg-[#111827] border border-[#263247] rounded flex flex-col">
            <div className="px-4 py-3 border-b border-[#263247] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Recent Incidents
              </h2>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-2" />
                  <input
                    type="text"
                    placeholder="Filter incidents..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-7 pr-2.5 py-1 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
                  />
                </div>
                <select
                  value={sevFilter}
                  onChange={(e) => setSevFilter(e.target.value)}
                  className="px-2 py-1 text-xs bg-[#0B0F19] border border-[#263247] rounded text-[#F8FAFC] focus:outline-none"
                >
                  <option value="">All Severities</option>
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#263247] text-[11px] font-mono uppercase text-[#94A3B8] bg-[#0B0F19]/40">
                    <th className="py-2 px-3">ID</th>
                    <th className="py-2 px-3">Title</th>
                    <th className="py-2 px-3">Severity</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Files</th>
                    <th className="py-2 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#263247] text-xs">
                  {filteredIncidents.map((inc) => (
                    <tr
                      key={inc.id}
                      onClick={() => navigate(`/incidents/${inc.id}/investigation`)}
                      className="hover:bg-[#151D2E] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono text-[#818CF8] whitespace-nowrap">
                        {inc.incident_code}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#F8FAFC] max-w-[240px] truncate">
                        {inc.title}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusBadge status={inc.status} />
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#94A3B8]">
                        {inc.file_count} ({inc.event_count} ev)
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <Link
                          to={`/incidents/${inc.id}/investigation`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[#818CF8] hover:underline"
                        >
                          Investigate <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right 1/3: Severity Distribution + Recent Log Files */}
          <div className="space-y-5">
            <div className="bg-[#111827] border border-[#263247] rounded p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-3">
                Severity Distribution
              </h2>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.severity_distribution || []}>
                    <XAxis
                      dataKey="severity"
                      tick={{ fill: "#94A3B8", fontSize: 10 }}
                      axisLine={{ stroke: "#263247" }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "#94A3B8", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={24}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151D2E",
                        borderColor: "#263247",
                        fontSize: "12px",
                        color: "#F8FAFC",
                      }}
                    />
                    <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                      {(data?.severity_distribution || []).map((entry) => (
                        <Cell
                          key={entry.severity}
                          fill={SEV_COLORS[entry.severity] || "#6366F1"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#111827] border border-[#263247] rounded">
              <div className="px-4 py-3 border-b border-[#263247]">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Recent Log Uploads
                </h2>
              </div>
              <div className="divide-y divide-[#263247]">
                {(data?.recent_files || []).length === 0 ? (
                  <div className="p-4 text-xs text-[#64748B]">No files uploaded yet.</div>
                ) : (
                  data?.recent_files.map((f) => (
                    <div key={f.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileCode2 className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                        <span className="font-mono truncate text-[#F8FAFC]">
                          {f.original_filename}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#94A3B8] shrink-0 ml-2">
                        {f.parsed_lines}/{f.total_lines} lines
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
