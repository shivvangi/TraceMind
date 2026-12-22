export function TraceMindLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <img
      src="/tracemind-logo.png"
      alt="TraceMind logo"
      className={`${className} object-contain rounded-lg border border-[#E2E8F0] shadow-xs bg-white`}
    />
  );
}
