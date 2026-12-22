export function TraceMindLogo({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="TraceMind brand mark"
    >
      {/* Architectural outer frame */}
      <path
        d="M18 2.5L31.5 10.25V25.75L18 33.5L4.5 25.75V10.25L18 2.5Z"
        fill="#0F1420"
        stroke="url(#tm_border)"
        strokeWidth="1.5"
      />
      {/* Bifurcated trace / root-cause convergence path */}
      <path
        d="M10.5 23.5L15.2 16.5L19.6 19.2L25.5 11.5"
        stroke="url(#tm_trace)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.2 16.5V25.5"
        stroke="#334155"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray="2 2.5"
      />
      {/* Precision diagnostic nodes */}
      <circle cx="10.5" cy="23.5" r="2" fill="#64748B" />
      <circle cx="15.2" cy="16.5" r="2.2" fill="#F59E0B" />
      <circle cx="19.6" cy="19.2" r="2" fill="#6366F1" />
      <circle cx="25.5" cy="11.5" r="2.5" fill="#F8FAFC" stroke="#6366F1" strokeWidth="1.5" />
      <defs>
        <linearGradient id="tm_border" x1="4.5" y1="2.5" x2="31.5" y2="33.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" stopOpacity="0.65" />
          <stop offset="0.5" stopColor="#263247" />
          <stop offset="1" stopColor="#38BDF8" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id="tm_trace" x1="10.5" y1="23.5" x2="25.5" y2="11.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#64748B" />
          <stop offset="0.45" stopColor="#818CF8" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
    </svg>
  );
}
