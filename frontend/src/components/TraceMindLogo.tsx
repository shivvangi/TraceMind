export function TraceMindLogo({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="TraceMind logo"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="6"
        fill="#111827"
        stroke="#263247"
        strokeWidth="1.5"
      />
      {/* Trace path connecting diagnostic nodes */}
      <path
        d="M7 21L12.5 13.5L18 17.5L24.5 9.5"
        stroke="#6366F1"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 13.5L12.5 23"
        stroke="#263247"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 2"
      />
      <circle cx="7" cy="21" r="2.25" fill="#94A3B8" />
      <circle cx="12.5" cy="13.5" r="2.5" fill="#F59E0B" />
      <circle cx="18" cy="17.5" r="2.25" fill="#6366F1" />
      <circle cx="24.5" cy="9.5" r="2.75" fill="#EF4444" />
    </svg>
  );
}
