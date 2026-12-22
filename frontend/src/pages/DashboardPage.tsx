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
  Activity,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  FileCode2,
  Flame,
  Layers,
  Plus,
  Radio,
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
  MEDIUM: "#4F46E5",
  LOW: "#94A3B8",
};

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [search, setSearch] = useState("");
  const [sevFilter, setSevFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightPaused, setSpotlightPaused] = useState(false);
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

  const spotlightList = data?.recent_incidents || [];
  const safeSpotlightIndex =
    spotlightList.length > 0 ? spotlightIndex % spotlightList.length : 0;
  const spotlight = spotlightList[safeSpotlightIndex] || null;

  useEffect(() => {
    if (spotlightList.length <= 1 || spotlightPaused) return;
    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightList.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [spotlightList.length, spotlightPaused]);

  const totalSev = (data?.severity_distribution || []).reduce((acc, s) => acc + s.count, 0);

  return (
    <div className="px-4 lg:px-8 py-6 space-y-6">
      {error && (
        <div className="p-3 text-xs bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-md">
          {error}
        </div>
      )}

      {/* Top Hero Command Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div
          onMouseEnter={() => setSpotlightPaused(true)}
          onMouseLeave={() => setSpotlightPaused(false)}
          className="xl:col-span-7 tm-card rounded-2xl p-6 px-11 flex flex-col justify-between bg-gradient-to-br from-white/60 via-white/40 to-[#EEF2FF]/45 relative overflow-hidden"
        >
          {/* Floating Left & Right Edge Arrows */}
          {spotlightList.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSpotlightIndex(
                    (prev) => (prev - 1 + spotlightList.length) % spotlightList.length
                  )
                }
                aria-label="Previous incident"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-white/80 hover:bg-white border border-[#E2E8F0] shadow-md flex items-center justify-center text-[#334155] hover:text-[#4F46E5] transition-all duration-150 hover:scale-110 active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setSpotlightIndex((prev) => (prev + 1) % spotlightList.length)
                }
                aria-label="Next incident"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-white/80 hover:bg-white border border-[#E2E8F0] shadow-md flex items-center justify-center text-[#334155] hover:text-[#4F46E5] transition-all duration-150 hover:scale-110 active:scale-95"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-mono tracking-[0.06em] rounded-full border ${
                  wsConnected
                    ? "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]"
                    : "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]"
                }`}
              >
                <Radio className={`w-3 h-3 ${wsConnected ? "animate-pulse" : ""}`} />
                {wsConnected ? "LIVE TELEMETRY" : "OFFLINE"}
              </span>
              <span className="text-[11px] font-mono text-[#64748B]">
                Operations Overview
              </span>
            </div>

            <button
              onClick={handleLoadDemo}
              disabled={loadingDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium bg-[#F8FAFC] hover:bg-white text-[#334155] border border-[#E2E8F0] rounded-md tm-btn-secondary disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5 text-[#4F46E5]" />
              {loadingDemo ? "Loading..." : "Load Demo Scenario"}
            </button>
          </div>

          {spotlightList.length > 0 ? (
            <div className="mt-5 overflow-hidden">
              <div
                className="flex transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${safeSpotlightIndex * 100}%)` }}
              >
                {spotlightList.map((item) => (
                  <div key={item.id} className="w-full shrink-0 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-medium text-[#4F46E5]">
                        {item.incident_code}
                      </span>
                      <SeverityBadge severity={item.severity} />
                      <StatusBadge status={item.status} />
                    </div>
                    <h1 className="text-xl font-semibold tracking-[-0.025em] text-[#0F172A]">
                      {item.title}
                    </h1>
                    <p className="text-xs text-[#475569] max-w-2xl leading-relaxed">
                      {item.description ||
                        `${item.file_count} log file(s) and ${item.event_count} normalized events ready for root-cause inspection.`}
                    </p>
                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <Link
                        to={`/incidents/${item.id}/investigation`}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-md tm-btn-primary"
                      >
                        Open Diagnostic Workspace
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                      <Link
                        to={`/incidents/${item.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] rounded-md tm-btn-secondary"
                      >
                        Inspect Files & Patterns
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {spotlightList.length > 1 && (
                <div className="mt-4 flex items-center gap-1.5">
                  {spotlightList.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSpotlightIndex(idx)}
                      aria-label={`Go to slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === safeSpotlightIndex
                          ? "w-5 bg-[#4F46E5]"
                          : "w-1.5 bg-[#CBD5E1] hover:bg-[#94A3B8]"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <h1 className="text-xl font-semibold tracking-[-0.025em] text-[#0F172A]">
                Production Incident Investigator
              </h1>
              <p className="text-xs text-[#475569] max-w-xl leading-relaxed">
                Upload application logs (.log, .txt, .jsonl, .json) or stream live events to
                generate evidence-grounded root-cause hypotheses.
              </p>
              <div className="pt-2 flex items-center gap-3">
                <Link
                  to="/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-md tm-btn-primary"
                >
                  <Plus className="w-3.5 h-3.5" /> Create First Incident
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* 2x2 Bento Telemetry Cluster */}
        <div className="xl:col-span-5 grid grid-cols-2 gap-4">
          <div className="tm-card-interactive rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#64748B]">
                Total Incidents
              </span>
              <span className="w-8 h-8 rounded-xl bg-[#F1F5F9]/90 border border-white flex items-center justify-center text-[#475569] shadow-xs">
                <Layers className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-3xl font-mono font-semibold tabular-nums tracking-[-0.03em] text-[#0F172A]">
                {loading ? "—" : data?.stats.total_incidents ?? 0}
              </span>
              <span className="text-[11px] font-mono text-[#64748B]">recorded</span>
            </div>
          </div>

          <div className="tm-card-interactive rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#64748B]">
                Active
              </span>
              <span className="w-8 h-8 rounded-xl bg-[#EEF2FF]/90 border border-white flex items-center justify-center text-[#4F46E5] shadow-xs">
                <Activity className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-3xl font-mono font-semibold tabular-nums tracking-[-0.03em] text-[#4F46E5]">
                {loading ? "—" : data?.stats.active_investigations ?? 0}
              </span>
              <span className="text-[11px] font-mono text-[#4F46E5]/80">in progress</span>
            </div>
          </div>

          <div className="tm-card-interactive rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#64748B]">
                Resolved
              </span>
              <span className="w-8 h-8 rounded-xl bg-[#F0FDF4]/90 border border-white flex items-center justify-center text-[#16A34A] shadow-xs">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-3xl font-mono font-semibold tabular-nums tracking-[-0.03em] text-[#15803D]">
                {loading ? "—" : data?.stats.resolved_incidents ?? 0}
              </span>
              <span className="text-[11px] font-mono text-[#16A34A]">closed</span>
            </div>
          </div>

          <div className="tm-card-interactive rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#64748B]">
                Critical
              </span>
              <span className="w-8 h-8 rounded-xl bg-[#FEF2F2]/90 border border-white flex items-center justify-center text-[#DC2626] shadow-xs">
                <Flame className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-3xl font-mono font-semibold tabular-nums tracking-[-0.03em] text-[#B91C1C]">
                {loading ? "—" : data?.stats.critical_incidents ?? 0}
              </span>
              <span className="text-[11px] font-mono text-[#DC2626]">high impact</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split */}
      {!loading && data && data.stats.total_incidents === 0 ? (
        <div className="tm-card rounded-xl p-10 text-center">
          <Sparkles className="w-7 h-7 text-[#4F46E5] mx-auto mb-2.5" />
          <p className="text-xs text-[#475569]">
            No incidents yet. Use <strong>New Investigation</strong> or <strong>Load Demo Scenario</strong> above to begin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Incident Stream */}
          <div className="xl:col-span-8 tm-card rounded-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0]/70 bg-white/35 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#475569]">
                  Incident Stream
                </h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#E2E8F0]/70 rounded text-[#475569]">
                  {filteredIncidents.length}
                </span>
              </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="relative mr-1">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-2" />
                    <input
                      type="text"
                      placeholder="Filter incidents..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-8 pr-2.5 py-1 text-xs bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 transition-all"
                    />
                  </div>
                  {(["", "CRITICAL", "HIGH", "MEDIUM", "LOW"] as const).map((sev) => (
                    <button
                      key={sev || "ALL"}
                      type="button"
                      onClick={() => setSevFilter(sev)}
                      className={`px-2 py-1 text-[10px] font-mono rounded-lg border tm-pill-tab ${
                        sevFilter === sev
                          ? "bg-[#0F172A] text-white border-[#0F172A]"
                          : "bg-white text-[#64748B] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                      }`}
                    >
                      {sev || "ALL"}
                    </button>
                  ))}
                </div>
            </div>

            <div className="divide-y divide-[#F1F5F9]">
              {filteredIncidents.map((inc) => {
                const leftBar =
                  inc.severity === "CRITICAL"
                    ? "border-l-[#EF4444]"
                    : inc.severity === "HIGH"
                    ? "border-l-[#F59E0B]"
                    : inc.severity === "MEDIUM"
                    ? "border-l-[#4F46E5]"
                    : "border-l-[#CBD5E1]";

                return (
                  <div
                    key={inc.id}
                    onClick={() => navigate(`/incidents/${inc.id}/investigation`)}
                    className={`group px-4 py-3.5 border-l-2 ${leftBar} hover:bg-[#F8FAFC] cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-medium text-[#4F46E5]">
                          {inc.incident_code}
                        </span>
                        <span className="font-medium text-xs sm:text-[13px] text-[#0F172A] truncate">
                          {inc.title}
                        </span>
                        <SeverityBadge severity={inc.severity} />
                        <StatusBadge status={inc.status} />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#64748B]">
                        <span>{new Date(inc.created_at).toLocaleString()}</span>
                        <span>·</span>
                        <span>{inc.file_count} files / {inc.event_count} events</span>
                        {inc.affected_services.slice(0, 3).map((svc) => (
                          <span
                            key={svc}
                            className="px-1.5 py-0.5 text-[10px] bg-[#F1F5F9] border border-[#E2E8F0] rounded-sm text-[#475569]"
                          >
                            {svc}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/incidents/${inc.id}/investigation`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#4F46E5] hover:text-white bg-[#EEF2FF] hover:bg-[#4F46E5] border border-[#C7D2FE] rounded-md transition-all duration-150"
                      >
                        Investigate <ArrowUpRight className="w-3 h-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, inc.id)}
                        title="Delete incident"
                        className="p-1.5 text-[#94A3B8] hover:text-[#DC2626] opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Telemetry Dock */}
          <div className="xl:col-span-4 space-y-5">
            <div className="tm-card rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#475569]">
                  Severity Distribution
                </h2>
                <span className="text-[10px] font-mono text-[#64748B] tabular-nums">
                  {totalSev} total
                </span>
              </div>

              {totalSev > 0 && (
                <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-[#F1F5F9] mb-3">
                  {(data?.severity_distribution || []).map((entry) =>
                    entry.count > 0 ? (
                      <div
                        key={entry.severity}
                        style={{
                          width: `${(entry.count / totalSev) * 100}%`,
                          backgroundColor: SEV_COLORS[entry.severity] || "#4F46E5",
                        }}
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
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      dataKey="severity"
                      tick={{ fill: "#64748B", fontSize: 10 }}
                      axisLine={{ stroke: "#E2E8F0" }}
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
                      cursor={{ fill: "#F8FAFC" }}
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#E2E8F0",
                        fontSize: "11px",
                        color: "#0F172A",
                        borderRadius: "6px",
                        boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                      }}
                    />
                    <Bar dataKey="count" radius={[3, 3, 0, 0]} maxBarSize={36}>
                      {(data?.severity_distribution || []).map((entry) => (
                        <Cell
                          key={entry.severity}
                          fill={SEV_COLORS[entry.severity] || "#4F46E5"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tm-card rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0]/70 bg-white/35 flex items-center justify-between">
                <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#475569]">
                  AI Investigation Runs
                </h2>
                <Cpu className="w-3.5 h-3.5 text-[#4F46E5]" />
              </div>
              <div className="divide-y divide-[#F1F5F9]/80">
                {(data?.investigation_activity || []).length === 0 ? (
                  <div className="p-4 text-xs text-[#64748B]">No AI runs yet.</div>
                ) : (
                  data?.investigation_activity.slice(0, 5).map((act) => (
                    <Link
                      key={act.id}
                      to={`/incidents/${act.incident_id}/investigation`}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/60 transition-colors text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate">
                          {act.incident_code && (
                            <span className="font-mono text-[11px] font-medium text-[#4F46E5] shrink-0">
                              {act.incident_code}
                            </span>
                          )}
                          <span className="font-medium text-[#0F172A] truncate">
                            {act.incident_title || `${act.provider} / ${act.model_name}`}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-[#64748B] mt-0.5 truncate">
                          {act.model_name} · {new Date(act.started_at).toLocaleTimeString()}
                          {act.insufficient_evidence
                            ? " · insufficient evidence"
                            : act.hypothesis_count
                            ? ` · ${act.hypothesis_count} hyp`
                            : ""}
                        </div>
                      </div>
                      <StatusBadge status={act.status} />
                    </Link>
                  ))
                )}
              </div>
            </div>

            <div className="tm-card rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0]/70 bg-white/35">
                <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#475569]">
                  Recent Log Ingestion
                </h2>
              </div>
              <div className="divide-y divide-[#F1F5F9]/80">
                {(data?.recent_files || []).length === 0 ? (
                  <div className="p-4 text-xs text-[#64748B]">No files uploaded yet.</div>
                ) : (
                  data?.recent_files.map((f) => (
                    <Link
                      key={f.id}
                      to={`/incidents/${f.incident_id}/investigation`}
                      className="px-4 py-2.5 flex items-center justify-between text-xs hover:bg-white/60 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileCode2 className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />
                        <span className="font-mono text-[11px] truncate text-[#0F172A]">
                          {f.original_filename}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-2 font-mono text-[10px] tabular-nums">
                        {f.error_count > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                            {f.error_count} err
                          </span>
                        )}
                        {f.warning_count > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                            {f.warning_count} warn
                          </span>
                        )}
                        <span className="text-[#64748B]">
                          {f.parsed_lines}/{f.total_lines}
                        </span>
                      </div>
                    </Link>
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
