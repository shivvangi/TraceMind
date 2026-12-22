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
import { ParticleBackground } from "./ParticleBackground";

const navItems = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true, shortcut: "G O" },
  { to: "/incidents", label: "Incidents", icon: AlertTriangle, shortcut: "G I" },
  { to: "/new", label: "Investigate", icon: PlusSquare, shortcut: "N" },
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
          "--my": "30%",
          backgroundColor: "#FAF9FF",
          backgroundImage: [
            "radial-gradient(340px circle at var(--mx) var(--my), rgba(99, 102, 241, 0.14), rgba(168, 85, 247, 0.08) 42%, transparent 72%)",
            "radial-gradient(80% 60% at 15% 15%, rgba(199, 210, 254, 0.50), transparent 65%)",
            "radial-gradient(80% 60% at 85% 25%, rgba(233, 213, 255, 0.52), transparent 65%)",
            "radial-gradient(85% 65% at 50% 85%, rgba(186, 230, 253, 0.45), transparent 65%)",
          ].join(", "),
        } as React.CSSProperties
      }
    >
      {/* Floating Blue & Purple Logo-Toned Particle Field */}
      <ParticleBackground />

      {/* Floating Glassmorphic Pill-Dock Navigation */}
      <div className="sticky top-0 z-40 px-4 lg:px-8 pt-3.5 pb-1">
        <header className="h-14 bg-white/65 backdrop-blur-xl border border-white/80 rounded-full shadow-[0_8px_30px_-6px_rgba(79,70,229,0.10),0_2px_8px_rgba(15,23,42,0.04)] px-5 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <TraceMindLogo className="w-8 h-8 rounded-lg transition-transform duration-200 group-hover:scale-105 group-hover:rotate-[-2deg]" />
            <span className="font-semibold text-[15px] tracking-[-0.025em] text-[#0F172A]">
              TraceMind
            </span>
          </Link>

          {/* Pill-Segmented Navigation */}
          <nav className="hidden lg:flex items-center gap-1 p-1 bg-[#F1F5F9]/80 border border-[#E2E8F0]/70 rounded-xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium rounded-lg tm-pill-tab ${
                      isActive
                        ? "bg-white text-[#0F172A] shadow-[0_1px_3px_rgba(15,23,42,0.08)] border border-[#E2E8F0]/80"
                        : "text-[#64748B] hover:text-[#0F172A] hover:bg-white/50 border border-transparent"
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 opacity-80" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 text-xs text-[#64748B] bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] rounded-xl tm-btn-secondary"
            >
              <span className="flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-[#94A3B8]" />
                <span>Jump...</span>
              </span>
              <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-[#64748B] bg-white rounded border border-[#E2E8F0]">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>

            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono text-[#475569] border border-[#E2E8F0] rounded-xl bg-[#F8FAFC]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
              <span>Read-only</span>
            </div>

            <Link
              to="/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-xl tm-btn-primary"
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
          <div className="lg:hidden mt-2 bg-white border border-[#E2E8F0] rounded-xl p-2 space-y-1 shadow-lg">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium ${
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
      </div>

      {/* Main Content */}
      <main className="flex-1 min-w-0 relative z-10">
        <Outlet />
      </main>

      {/* Command Palette Modal */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/25 backdrop-blur-[3px] flex items-start justify-center pt-24 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#E2E8F0]">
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
            <div className="p-2 max-h-64 overflow-y-auto">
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
                    className="w-full flex items-center justify-between px-3 py-2 text-xs text-[#334155] hover:bg-[#F8FAFC] hover:text-[#4F46E5] rounded-lg transition-colors"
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
