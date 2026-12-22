export function TraceMindLogo({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="TraceMind brand mark"
    >
      <path
        d="M18 2.5L31.5 10.25V25.75L18 33.5L4.5 25.75V10.25L18 2.5Z"
        fill="#FFFFFF"
        stroke="url(#tm_light_border)"
        strokeWidth="1.6"
      />
      <path
        d="M10.5 23.5L15.2 16.5L19.6 19.2L25.5 11.5"
        stroke="url(#tm_light_trace)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.2 16.5V25.5"
        stroke="#CBD5E1"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray="2 2.5"
      />
      <circle cx="10.5" cy="23.5" r="2" fill="#94A3B8" />
      <circle cx="15.2" cy="16.5" r="2.2" fill="#D97706" />
      <circle cx="19.6" cy="19.2" r="2" fill="#4F46E5" />
      <circle cx="25.5" cy="11.5" r="2.5" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="1.7" />
      <defs>
        <linearGradient id="tm_light_border" x1="4.5" y1="2.5" x2="31.5" y2="33.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" stopOpacity="0.7" />
          <stop offset="0.5" stopColor="#CBD5E1" />
          <stop offset="1" stopColor="#0284C7" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="tm_light_trace" x1="10.5" y1="23.5" x2="25.5" y2="11.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#64748B" />
          <stop offset="0.45" stopColor="#4F46E5" />
          <stop offset="1" stopColor="#0284C7" />
        </linearGradient>
      </defs>
    </svg>
  );
}
