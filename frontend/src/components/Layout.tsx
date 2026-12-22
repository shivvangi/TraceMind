import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Command,
  FileSearch,
  FileText,
  LayoutDashboard,
  Menu,
  PlusSquare,
  Search,
  Settings,
  X,
} from "lucide-react";
import { TraceMindLogo } from "./TraceMindLogo";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, shortcut: "G D" },
  { to: "/incidents", label: "Incidents", icon: AlertTriangle, shortcut: "G I" },
  { to: "/new", label: "New Investigation", icon: PlusSquare, shortcut: "N" },
  { to: "/evidence", label: "Evidence Explorer", icon: FileSearch, shortcut: "G E" },
  { to: "/reports", label: "Reports", icon: FileText, shortcut: "G R" },
  { to: "/settings", label: "Settings", icon: Settings, shortcut: "G S" },
];

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredCmds = navItems.filter((item) =>
    item.label.toLowerCase().includes(cmdQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#090B10] text-[#F8FAFC] flex flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between px-4 h-12 bg-[#0E121B] border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <TraceMindLogo className="w-7 h-7" />
          <span className="font-semibold text-sm tracking-[-0.02em]">TraceMind</span>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1.5 text-[#94A3B8] hover:text-[#F8FAFC]"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Persistent Precision Sidebar */}
      <aside
        className={`${
          mobileOpen ? "block" : "hidden"
        } md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-[#0E121B] border-r border-white/[0.06] z-30`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <TraceMindLogo className="w-7 h-7 shrink-0" />
            <div className="flex flex-col">
              <span className="font-semibold text-[13.5px] tracking-[-0.02em] leading-none text-[#F8FAFC]">
                TraceMind
              </span>
              <span className="text-[9.5px] font-mono tracking-[0.08em] text-[#64748B] mt-1">
                OBSERVABILITY & RCA
              </span>
            </div>
          </div>
        </div>

        {/* Quick Command Trigger */}
        <div className="px-3 pt-3 pb-1">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs text-[#94A3B8] bg-[#090B10] hover:bg-[#131926] border border-white/[0.06] rounded transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Quick jump...</span>
            </span>
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-[#64748B] bg-white/[0.04] rounded border border-white/[0.06]">
              <Command className="w-2.5 h-2.5" />K
            </kbd>
          </button>
        </div>

        <div className="px-4 pt-3 pb-1">
          <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#475569]">
            Workspace
          </span>
        </div>

        <nav className="flex-1 px-2.5 py-1 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center justify-between px-2.5 py-1.5 rounded text-[12.5px] font-medium transition-colors ${
                    isActive
                      ? "bg-[#151C2C] text-[#F8FAFC] border border-white/[0.08]"
                      : "text-[#8B95A7] hover:text-[#F8FAFC] hover:bg-white/[0.03] border border-transparent"
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0 opacity-85" />
                  <span>{item.label}</span>
                </span>
                <span className="text-[10px] font-mono text-[#475569] opacity-0 group-hover:opacity-100 transition-opacity">
                  {item.shortcut}
                </span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-white/[0.06] bg-[#0B0E15]">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#CBD5E1]">
            <Activity className="w-3.5 h-3.5 text-[#22C55E]" />
            <span>Decision-support mode</span>
          </div>
          <p className="mt-1 text-[10px] text-[#64748B] leading-relaxed">
            Evidence-grounded read-only analysis. Never modifies production.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-60 min-w-0">
        <Outlet />
      </main>

      {/* Command Palette Modal (Cmd/Ctrl + K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-24 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#0E121B] border border-white/[0.1] rounded-md overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-white/[0.06]">
              <Search className="w-4 h-4 text-[#64748B]" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to view..."
                className="w-full bg-transparent text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none"
              />
              <span className="text-[10px] font-mono text-[#64748B]">ESC</span>
            </div>
            <div className="p-1.5 max-h-64 overflow-y-auto">
              {filteredCmds.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      navigate(item.to);
                      setCmdOpen(false);
                      setCmdQuery("");
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs text-[#CBD5E1] hover:bg-[#151C2C] hover:text-[#F8FAFC] rounded"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-[#818CF8]" />
                      {item.label}
                    </span>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      {item.shortcut}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
