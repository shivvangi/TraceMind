import React from "react";

export function SeverityBadge({ severity }: { severity: string }) {
  const s = severity.toUpperCase();
  const styles: Record<string, string> = {
    CRITICAL: "bg-[#EF4444]/10 text-[#FCA5A5] border-[#EF4444]/30",
    ERROR: "bg-[#EF4444]/10 text-[#F87171] border-[#EF4444]/25",
    HIGH: "bg-[#F59E0B]/10 text-[#FCD34D] border-[#F59E0B]/30",
    WARNING: "bg-[#F59E0B]/10 text-[#FBBF24] border-[#F59E0B]/25",
    MEDIUM: "bg-[#6366F1]/10 text-[#A5B4FC] border-[#6366F1]/30",
    LOW: "bg-white/[0.04] text-[#94A3B8] border-white/[0.08]",
    INFO: "bg-white/[0.04] text-[#94A3B8] border-white/[0.08]",
    DEBUG: "bg-white/[0.02] text-[#64748B] border-white/[0.06]",
  };
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-medium uppercase tracking-[0.06em] border rounded-sm ${
        styles[s] || styles.INFO
      }`}
    >
      {s}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  const styles: Record<string, string> = {
    COMPLETED: "text-[#4ADE80] border-[#22C55E]/25 bg-[#22C55E]/10",
    RESOLVED: "text-[#4ADE80] border-[#22C55E]/25 bg-[#22C55E]/10",
    PARSED: "text-[#4ADE80] border-[#22C55E]/25 bg-[#22C55E]/10",
    INVESTIGATING: "text-[#A5B4FC] border-[#6366F1]/30 bg-[#6366F1]/10",
    RUNNING: "text-[#A5B4FC] border-[#6366F1]/30 bg-[#6366F1]/10",
    PARSED_WITH_WARNINGS: "text-[#FBBF24] border-[#F59E0B]/25 bg-[#F59E0B]/10",
    OPEN: "text-[#FBBF24] border-[#F59E0B]/25 bg-[#F59E0B]/10",
    FAILED: "text-[#FCA5A5] border-[#EF4444]/30 bg-[#EF4444]/10",
    CLOSED: "text-[#94A3B8] border-white/[0.08] bg-white/[0.03]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.05em] border rounded-sm ${
        styles[s] || "text-[#94A3B8] border-white/[0.08] bg-white/[0.03]"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {s.replace(/_/g, " ")}
    </span>
  );
}
