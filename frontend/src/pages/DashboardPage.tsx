import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Cpu,
  Database,
  FileCode2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  deleteIncident,
  fetchDashboard,
  getWebSocketUrl,
  loadDemoScenarios,
} from "../services/api";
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
    } catch {
      setError("Unable to reach TraceMind API. Ensure backend is running on port 8000.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    let ws: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      ws = new WebSocket(getWebSocketUrl("/ws/live"));
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
      ws.onmessage = () => {
        fetchDashboard().then(setData).catch(() => {});
      };
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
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

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteIncident(id);
    await load();
  };

  const filteredIncidents = (data?.recent_incidents || []).filter((inc) => {
    const matchesSearch =
      !search ||
      inc.title.toLowerCase().includes(search.toLowerCase()) ||
      inc.incident_code.toLowerCase().includes(search.toLowerCase());
    const matchesSev = !sevFilter || inc.severity === sevFilter;
    return matchesSearch && matchesSev;
  });

  const totalSev = (data?.severity_distribution || []).reduce((acc, s) => acc + s.count, 0);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="h-14 px-6 border-b border-white/[0.06] bg-[#0E121B]/80 backdrop-blur-sm flex items-center justify-between gap-4 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <h1 className="text-[15px] font-semibold tracking-[-0.02em] text-[#F8FAFC]">
            Operations Overview
          </h1>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono tracking-[0.06em] rounded-sm border ${
              wsConnected
                ? "bg-[#22C55E]/10 text-[#4ADE80] border-[#22C55E]/25"
                : "bg-white/[0.03] text-[#64748B] border-white/[0.06]"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                wsConnected ? "bg-[#4ADE80] animate-pulse" : "bg-[#64748B]"
              }`}
            />
            {wsConnected ? "LIVE" : "OFFLINE"}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleLoadDemo}
            disabled={loadingDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#151C2C] hover:bg-[#1C2538] text-[#CBD5E1] border border-white/[0.08] rounded transition-colors disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5 text-[#818CF8]" />
            {loadingDemo ? "Loading..." : "Load Demo Scenario"}
          </button>
          <Link
            to="/new"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#6366F1] hover:bg-[#5558E6] text-white rounded transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Investigation
          </Link>
        </div>
      </header>

      <div className="p-6 space-y-5 flex-1">
        {error && (
          <div className="p-3 text-xs bg-[#EF4444]/10 border border-[#EF4444]/25 text-[#FCA5A5] rounded">
            {error}
          </div>
        )}

        {/* Precision KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#0E121B] border border-white/[0.06] rounded-md divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          <div className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#64748B]">
                Total Incidents
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#64748B]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-mono font-semibold tabular-nums tracking-[-0.02em] text-[#F8FAFC]">
                {loading ? "—" : data?.stats.total_incidents ?? 0}
              </span>
              <span className="text-[11px] text-[#64748B]">tracked</span>
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#64748B]">
                Active Investigations
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#6366F1]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-mono font-semibold tabular-nums tracking-[-0.02em] text-[#A5B4FC]">
                {loading ? "—" : data?.stats.active_investigations ?? 0}
              </span>
              <span className="text-[11px] text-[#64748B]">open / active</span>
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#64748B]">
                Resolved
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-mono font-semibold tabular-nums tracking-[-0.02em] text-[#4ADE80]">
                {loading ? "—" : data?.stats.resolved_incidents ?? 0}
              </span>
              <span className="text-[11px] text-[#64748B]">closed / fixed</span>
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#64748B]">
                Critical Severity
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-mono font-semibold tabular-nums tracking-[-0.02em] text-[#FCA5A5]">
                {loading ? "—" : data?.stats.critical_incidents ?? 0}
              </span>
              <span className="text-[11px] text-[#64748B]">high impact</span>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {!loading && data && data.stats.total_incidents === 0 ? (
          <div className="bg-[#0E121B] border border-white/[0.06] rounded-md p-12 text-center">
            <Sparkles className="w-8 h-8 text-[#818CF8] mx-auto mb-3" />
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-[#F8FAFC]">
              No incidents recorded yet
            </h2>
            <p className="text-xs text-[#8B95A7] max-w-md mx-auto mt-1.5 leading-relaxed">
              Upload application logs (.log, .txt, .jsonl, .json) to start an
              evidence-grounded investigation, or load the built-in demo scenario.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                onClick={handleLoadDemo}
                disabled={loadingDemo}
                className="px-3.5 py-2 text-xs font-medium bg-[#151C2C] hover:bg-[#1C2538] border border-white/[0.08] rounded text-[#F8FAFC]"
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
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left 8 Columns: Recent Incidents Table */}
            <div className="xl:col-span-8 bg-[#0E121B] border border-white/[0.06] rounded-md flex flex-col">
              <div className="px-4 py-3 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#94A3B8]">
                    Recent Incidents
                  </h2>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 bg-white/[0.04] rounded text-[#64748B]">
                    {filteredIncidents.length}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2" />
                    <input
                      type="text"
                      placeholder="Filter incidents..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-8 pr-2.5 py-1 text-xs bg-[#090B10] border border-white/[0.06] rounded text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
                    />
                  </div>
                  <select
                    value={sevFilter}
                    onChange={(e) => setSevFilter(e.target.value)}
                    className="px-2.5 py-1 text-xs bg-[#090B10] border border-white/[0.06] rounded text-[#CBD5E1] focus:outline-none"
                  >
                    <option value="">All Severities</option>
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[10px] font-mono uppercase tracking-[0.06em] text-[#64748B] bg-[#0B0E15]">
                      <th className="py-2.5 px-4">Incident</th>
                      <th className="py-2.5 px-3">Services</th>
                      <th className="py-2.5 px-3">Severity</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Telemetry</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04] text-xs">
                    {filteredIncidents.map((inc) => (
                      <tr
                        key={inc.id}
                        onClick={() => navigate(`/incidents/${inc.id}/investigation`)}
                        className="group hover:bg-white/[0.025] cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-[#818CF8]">
                              {inc.incident_code}
                            </span>
                            <span className="font-medium text-[#F8FAFC] truncate max-w-[260px]">
                              {inc.title}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-[#64748B] mt-0.5">
                            {new Date(inc.created_at).toLocaleString()}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1 max-w-[180px]">
                            {inc.affected_services.slice(0, 2).map((svc) => (
                              <span
                                key={svc}
                                className="px-1.5 py-0.5 text-[10px] font-mono bg-white/[0.03] border border-white/[0.06] rounded-sm text-[#94A3B8]"
                              >
                                {svc}
                              </span>
                            ))}
                            {inc.affected_services.length > 2 && (
                              <span className="text-[10px] font-mono text-[#64748B]">
                                +{inc.affected_services.length - 2}
                              </span>
                            )}
                            {inc.affected_services.length === 0 && (
                              <span className="text-[#475569]">—</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <SeverityBadge severity={inc.severity} />
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge status={inc.status} />
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-[#94A3B8] tabular-nums whitespace-nowrap">
                          {inc.file_count}f · {inc.event_count} ev
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/incidents/${inc.id}/investigation`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#A5B4FC] hover:text-white bg-[#6366F1]/10 hover:bg-[#6366F1]/25 border border-[#6366F1]/25 rounded transition-colors"
                            >
                              Open <ArrowUpRight className="w-3 h-3" />
                            </Link>
                            <button
                              type="button"
                              onClick={(e) => handleDelete(e, inc.id)}
                              title="Delete incident"
                              className="p-1 text-[#64748B] hover:text-[#FCA5A5] opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right 4 Columns: Telemetry & Activity */}
            <div className="xl:col-span-4 space-y-5">
              {/* Severity Distribution */}
              <div className="bg-[#0E121B] border border-white/[0.06] rounded-md p-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#94A3B8]">
                    Severity Distribution
                  </h2>
                  <span className="text-[10px] font-mono text-[#64748B] tabular-nums">
                    {totalSev} total
                  </span>
                </div>

                {/* Proportional Segmented Bar */}
                {totalSev > 0 && (
                  <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-white/[0.04] mb-3">
                    {(data?.severity_distribution || []).map((entry) =>
                      entry.count > 0 ? (
                        <div
                          key={entry.severity}
                          style={{
                            width: `${(entry.count / totalSev) * 100}%`,
                            backgroundColor: SEV_COLORS[entry.severity] || "#6366F1",
                          }}
                          title={`${entry.severity}: ${entry.count}`}
                        />
                      ) : null
                    )}
                  </div>
                )}

                <div className="h-36">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data?.severity_distribution || []}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="rgba(255,255,255,0.04)"
                      />
                      <XAxis
                        dataKey="severity"
                        tick={{ fill: "#64748B", fontSize: 10 }}
                        axisLine={{ stroke: "rgba(255,255,255,0.06)" }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "#64748B", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={22}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(255,255,255,0.02)" }}
                        contentStyle={{
                          backgroundColor: "#151C2C",
                          borderColor: "rgba(255,255,255,0.1)",
                          fontSize: "11px",
                          color: "#F8FAFC",
                          borderRadius: "4px",
                        }}
                      />
                      <Bar dataKey="count" radius={[2, 2, 0, 0]} maxBarSize={36}>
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

              {/* AI Investigation Activity */}
              <div className="bg-[#0E121B] border border-white/[0.06] rounded-md">
                <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                  <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#94A3B8]">
                    Investigation Activity
                  </h2>
                  <Cpu className="w-3.5 h-3.5 text-[#818CF8]" />
                </div>
                <div className="divide-y divide-white/[0.04]">
                  {(data?.investigation_activity || []).length === 0 ? (
                    <div className="p-4 text-xs text-[#64748B]">
                      No AI investigations executed yet.
                    </div>
                  ) : (
                    data?.investigation_activity.slice(0, 5).map((act) => (
                      <Link
                        key={act.id}
                        to={`/incidents/${act.incident_id}/investigation`}
                        className="px-4 py-2.5 flex items-center justify-between hover:bg-white/[0.025] transition-colors text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] text-[#CBD5E1] truncate">
                            {act.provider} / {act.model_name}
                          </div>
                          <div className="text-[10px] font-mono text-[#64748B] mt-0.5">
                            {new Date(act.started_at).toLocaleTimeString()}
                            {act.insufficient_evidence ? " · insufficient evidence" : ""}
                          </div>
                        </div>
                        <StatusBadge status={act.status} />
                      </Link>
                    ))
                  )}
                </div>
              </div>

              {/* Recent Log Uploads */}
              <div className="bg-[#0E121B] border border-white/[0.06] rounded-md">
                <div className="px-4 py-3 border-b border-white/[0.06]">
                  <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#94A3B8]">
                    Recent Log Ingestion
                  </h2>
                </div>
                <div className="divide-y divide-white/[0.04]">
                  {(data?.recent_files || []).length === 0 ? (
                    <div className="p-4 text-xs text-[#64748B]">No files uploaded yet.</div>
                  ) : (
                    data?.recent_files.map((f) => (
                      <div
                        key={f.id}
                        className="px-4 py-2.5 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileCode2 className="w-3.5 h-3.5 text-[#818CF8] shrink-0" />
                          <span className="font-mono text-[11px] truncate text-[#E2E8F0]">
                            {f.original_filename}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 ml-2 font-mono text-[10px] tabular-nums">
                          {f.error_count > 0 && (
                            <span className="text-[#F87171]">{f.error_count} err</span>
                          )}
                          <span className="text-[#64748B]">
                            {f.parsed_lines}/{f.total_lines}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
