import React from "react";

export function SeverityBadge({ severity }: { severity: string }) {
  const s = severity.toUpperCase();
  const styles: Record<string, string> = {
    CRITICAL: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
    ERROR: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
    HIGH: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    WARNING: "bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]",
    MEDIUM: "bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]",
    LOW: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
    INFO: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
    DEBUG: "bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]",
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
    COMPLETED: "text-[#15803D] border-[#BBF7D0] bg-[#F0FDF4]",
    RESOLVED: "text-[#15803D] border-[#BBF7D0] bg-[#F0FDF4]",
    PARSED: "text-[#15803D] border-[#BBF7D0] bg-[#F0FDF4]",
    INVESTIGATING: "text-[#4338CA] border-[#C7D2FE] bg-[#EEF2FF]",
    RUNNING: "text-[#4338CA] border-[#C7D2FE] bg-[#EEF2FF]",
    PARSED_WITH_WARNINGS: "text-[#B45309] border-[#FDE68A] bg-[#FFFBEB]",
    OPEN: "text-[#B45309] border-[#FDE68A] bg-[#FFFBEB]",
    FAILED: "text-[#B91C1C] border-[#FECACA] bg-[#FEF2F2]",
    CLOSED: "text-[#475569] border-[#E2E8F0] bg-[#F1F5F9]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.05em] border rounded-sm ${
        styles[s] || "text-[#475569] border-[#E2E8F0] bg-[#F1F5F9]"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {s.replace(/_/g, " ")}
    </span>
  );
}
