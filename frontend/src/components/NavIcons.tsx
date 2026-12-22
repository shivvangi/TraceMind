import React from "react";

type IconProps = { className?: string };

export function OverviewIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.75" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="2.5" width="6.5" height="4.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.75" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="9" width="6.5" height="8.5" rx="1.75" fill="#4F46E5" fillOpacity="0.18" stroke="#4F46E5" strokeWidth="1.5" />
    </svg>
  );
}

export function IncidentsIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 10.5H6.2L8.2 5.2L11.4 14.8L13.5 10.5H17"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16.5" cy="5.5" r="2" fill="#EF4444" />
    </svg>
  );
}

export function InvestigateIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <circle cx="8.75" cy="8.75" r="5.5" fill="#4F46E5" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12.8 12.8L16.8 16.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M8.75 6.5V11M6.5 8.75H11" stroke="#4F46E5" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function EvidenceIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="3" width="14" height="14" rx="2.5" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6.2 7.2H13.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M6.2 10.2H11.5" stroke="#4F46E5" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M6.2 13.2H9.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ReportsIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 3.25H12.2L15.5 6.55V16.75C15.5 17.3 15.05 17.75 14.5 17.75H5.5C4.95 17.75 4.5 17.3 4.5 16.75V4.25C4.5 3.7 4.72 3.25 5 3.25Z"
        fill="currentColor"
        fillOpacity="0.06"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M7.5 13.8V11.2M10 13.8V9.2M12.5 13.8V10.5" stroke="#4F46E5" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SettingsIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path d="M3.5 6H16.5M3.5 14H16.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="7" cy="6" r="2.1" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="1.6" />
      <circle cx="13" cy="14" r="2.1" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
