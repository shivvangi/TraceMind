import React, { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  FileSearch,
  FileText,
  LayoutDashboard,
  Menu,
  PlusSquare,
  Settings,
  X,
} from "lucide-react";
import { TraceMindLogo } from "./TraceMindLogo";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/incidents", label: "Incidents", icon: AlertTriangle },
  { to: "/new", label: "New Investigation", icon: PlusSquare },
  { to: "/evidence", label: "Evidence Explorer", icon: FileSearch },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-[#F8FAFC] flex flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between px-4 h-12 bg-[#111827] border-b border-[#263247]">
        <div className="flex items-center gap-2.5">
          <TraceMindLogo className="w-6 h-6" />
          <span className="font-semibold text-sm tracking-tight">TraceMind</span>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1.5 text-[#94A3B8] hover:text-[#F8FAFC]"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Persistent Sidebar */}
      <aside
        className={`${
          mobileOpen ? "block" : "hidden"
        } md:flex md:w-56 md:flex-col md:fixed md:inset-y-0 bg-[#111827] border-r border-[#263247] z-30`}
      >
        <div className="h-12 px-4 flex items-center gap-2.5 border-b border-[#263247]">
          <TraceMindLogo className="w-6 h-6 shrink-0" />
          <div className="flex flex-col">
            <span className="font-semibold text-sm tracking-tight leading-none">
              TraceMind
            </span>
            <span className="text-[10px] font-mono text-[#94A3B8] mt-0.5">
              INCIDENT INVESTIGATOR
            </span>
          </div>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-[#151D2E] text-[#F8FAFC] border border-[#263247]"
                      : "text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#151D2E]/50 border border-transparent"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#263247] text-[11px] text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-[#22C55E]" />
            <span>Decision-support mode</span>
          </div>
          <p className="mt-1 text-[10px] text-[#64748B]">
            Read-only analysis. Never modifies production.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-56 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
