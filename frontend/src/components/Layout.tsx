import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Command,
  FileSearch,
  FileText,
  LayoutDashboard,
  Menu,
  Plus,
  PlusSquare,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { TraceMindLogo } from "./TraceMindLogo";

const navItems = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true, shortcut: "G O" },
  { to: "/incidents", label: "Incidents", icon: AlertTriangle, shortcut: "G I" },
  { to: "/new", label: "New Investigation", icon: PlusSquare, shortcut: "N" },
  { to: "/evidence", label: "Evidence", icon: FileSearch, shortcut: "G E" },
  { to: "/reports", label: "Reports", icon: FileText, shortcut: "G R" },
  { to: "/settings", label: "Settings", icon: Settings, shortcut: "G S" },
];

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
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

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    containerRef.current.style.setProperty("--mx", `${x.toFixed(1)}%`);
    containerRef.current.style.setProperty("--my", `${y.toFixed(1)}%`);
  };

  const filteredCmds = navItems.filter((item) =>
    item.label.toLowerCase().includes(cmdQuery.toLowerCase())
  );

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col relative overflow-x-hidden"
      style={
        {
          "--mx": "50%",
          "--my": "15%",
          backgroundImage:
            "radial-gradient(720px circle at var(--mx) var(--my), rgba(79, 70, 229, 0.065), rgba(14, 165, 233, 0.035) 42%, transparent 74%)",
        } as React.CSSProperties
      }
    >
      {/* Top Global Navigation Bar */}
      <header className="sticky top-0 z-40 h-14 bg-white/85 backdrop-blur-md border-b border-[#E2E8F0] px-4 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 h-full">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <TraceMindLogo className="w-7 h-7 transition-transform duration-200 group-hover:scale-105" />
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[15px] tracking-[-0.025em] text-[#0F172A]">
                TraceMind
              </span>
              <span className="hidden sm:inline-block px-1.5 py-0.5 text-[9.5px] font-mono uppercase tracking-[0.08em] text-[#4F46E5] bg-[#EEF2FF] border border-[#C7D2FE] rounded-sm">
                RCA
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 h-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `h-full inline-flex items-center gap-2 px-3 text-[12.5px] font-medium border-b-2 transition-all duration-150 ${
                      isActive
                        ? "border-[#4F46E5] text-[#0F172A]"
                        : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 opacity-80" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="hidden sm:flex items-center gap-3 px-3 py-1.5 text-xs text-[#64748B] bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] rounded-md tm-btn-secondary"
          >
            <span className="flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span>Quick jump...</span>
            </span>
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-[#64748B] bg-white rounded border border-[#E2E8F0]">
              <Command className="w-2.5 h-2.5" />K
            </kbd>
          </button>

          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono text-[#475569] border border-[#E2E8F0] rounded-md bg-[#F8FAFC]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
            <span>Read-only RCA</span>
          </div>

          <Link
            to="/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-md tm-btn-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Investigation</span>
          </Link>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-1.5 text-[#64748B] hover:text-[#0F172A]"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Dropdown Nav */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-b border-[#E2E8F0] px-4 py-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded text-xs font-medium ${
                    isActive
                      ? "bg-[#EEF2FF] text-[#4F46E5]"
                      : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]"
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 relative z-10">
        <Outlet />
      </main>

      {/* Command Palette Modal */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/30 backdrop-blur-[2px] flex items-start justify-center pt-24 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-lg overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-[#E2E8F0]">
              <Search className="w-4 h-4 text-[#94A3B8]" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to view..."
                className="w-full bg-transparent text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none"
              />
              <span className="text-[10px] font-mono text-[#94A3B8]">ESC</span>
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
                    className="w-full flex items-center justify-between px-3 py-2 text-xs text-[#334155] hover:bg-[#F8FAFC] hover:text-[#4F46E5] rounded transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-[#4F46E5]" />
                      {item.label}
                    </span>
                    <span className="font-mono text-[10px] text-[#94A3B8]">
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
