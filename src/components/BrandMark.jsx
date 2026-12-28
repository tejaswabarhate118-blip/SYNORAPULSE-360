export function BrandSymbol({ size = 36, light = false, className = '' }) {
  const primary = light ? '#FFFFFF' : '#102A4C';
  const accent = light ? '#14B8A6' : '#0F766E';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Connected campus network nodes */}
      <path
        d="M19 14L32 8L45 14"
        stroke={accent}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="19" cy="14" r="2.6" fill={accent} />
      <circle cx="32" cy="8" r="3.1" fill={accent} />
      <circle cx="45" cy="14" r="2.6" fill={accent} />
      {/* Geometric SP monogram */}
      <text
        x="32"
        y="40.5"
        textAnchor="middle"
        fontFamily="Inter, 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        fontSize="28"
        fontWeight="800"
        letterSpacing="-0.8"
        fill={primary}
      >
        SP
      </text>
      {/* Open book base */}
      <path
        d="M9 50C16.5 46 24.5 46 32 51C39.5 46 47.5 46 55 50"
        stroke={primary}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 55.5C18 52 25 52 32 56.5C39 52 46 52 53 55.5"
        stroke={accent}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="32" y1="51" x2="32" y2="56.5" stroke={accent} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function BrandMark({ compact = false, light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <BrandSymbol size={34} light={light} />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-display text-sm font-bold tracking-tight ${
              light ? 'text-white' : 'text-[#102A4C]'
            }`}
          >
            SYNORAPULSE{' '}
            <span className={light ? 'text-[#14B8A6]' : 'text-[#0F766E]'}>360</span>
          </span>
          <span
            className={`mt-0.5 text-[10px] font-medium tracking-wider uppercase ${
              light ? 'text-slate-300' : 'text-[#64748B]'
            }`}
          >
            Campus Management
          </span>
        </span>
      )}
    </span>
  );
}
