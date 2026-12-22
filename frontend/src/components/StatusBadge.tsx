import React from "react";

export function SeverityBadge({ severity }: { severity: string }) {
  const s = severity.toUpperCase();
  const styles: Record<string, string> = {
    CRITICAL: "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30",
    ERROR: "bg-[#EF4444]/10 text-[#F87171] border-[#EF4444]/25",
    HIGH: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
    WARNING: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
    MEDIUM: "bg-[#6366F1]/10 text-[#818CF8] border-[#6366F1]/30",
    LOW: "bg-[#94A3B8]/10 text-[#94A3B8] border-[#263247]",
    INFO: "bg-[#94A3B8]/10 text-[#94A3B8] border-[#263247]",
    DEBUG: "bg-[#151D2E] text-[#64748B] border-[#263247]",
  };
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono font-medium uppercase tracking-wider border rounded ${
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
    COMPLETED: "text-[#22C55E] border-[#22C55E]/30 bg-[#22C55E]/10",
    RESOLVED: "text-[#22C55E] border-[#22C55E]/30 bg-[#22C55E]/10",
    PARSED: "text-[#22C55E] border-[#22C55E]/30 bg-[#22C55E]/10",
    INVESTIGATING: "text-[#818CF8] border-[#6366F1]/30 bg-[#6366F1]/10",
    RUNNING: "text-[#818CF8] border-[#6366F1]/30 bg-[#6366F1]/10",
    PARSED_WITH_WARNINGS: "text-[#F59E0B] border-[#F59E0B]/30 bg-[#F59E0B]/10",
    OPEN: "text-[#F59E0B] border-[#F59E0B]/30 bg-[#F59E0B]/10",
    FAILED: "text-[#EF4444] border-[#EF4444]/30 bg-[#EF4444]/10",
    CLOSED: "text-[#94A3B8] border-[#263247] bg-[#151D2E]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium border rounded ${
        styles[s] || "text-[#94A3B8] border-[#263247] bg-[#151D2E]"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {s.replace(/_/g, " ")}
    </span>
  );
}
