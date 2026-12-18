const SNOWFLAKES = Array.from({ length: 40 }, (_, index) => {
  const left = ((index * 29 + 7) % 98) + 1;
  const size = 10 + ((index * 5) % 12);
  const duration = 7 + ((index * 3) % 7);
  const delay = -((index * 1.7) % 14);
  const sway = (index % 2 === 0 ? 1 : -1) * (12 + ((index * 7) % 24));
  const opacity = 0.55 + ((index * 11) % 35) / 100;

  return {
    id: index,
    left: `${left}%`,
    size,
    duration: `${duration}s`,
    delay: `${delay.toFixed(1)}s`,
    sway: `${sway}px`,
    opacity,
  };
});

function SantaSleighSvg() {
  return (
    <svg
      width="180"
      height="68"
      viewBox="0 0 180 68"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="drop-shadow-md"
    >
      {/* Reins */}
      <path
        d="M78 36 C95 38, 110 34, 128 28"
        stroke="#d97706"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Sleigh runners */}
      <path
        d="M12 56 H68 C75 56, 80 51, 80 46"
        stroke="#b45309"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M24 48 V56 M58 48 V56" stroke="#b45309" strokeWidth="2.5" />

      {/* Sleigh body */}
      <path
        d="M16 32 C16 44, 22 49, 34 49 H64 C72 49, 76 43, 76 35 L68 35 C66 39, 62 41, 56 41 H32 C26 41, 23 37, 22 32 Z"
        fill="#dc2626"
      />
      <path
        d="M16 32 H24 M67 35 H76"
        stroke="#fbbf24"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Gift bag */}
      <circle cx="31" cy="31" r="8" fill="#15803d" />
      <rect x="27" y="21" width="8" height="5" rx="1.5" fill="#fbbf24" />

      {/* Santa body */}
      <ellipse cx="48" cy="33" rx="10" ry="9" fill="#dc2626" />
      <rect x="38" y="34" width="20" height="3" fill="#1c1917" />
      <rect x="46" y="33.5" width="4" height="4" rx="0.5" fill="#fbbf24" />

      {/* Santa head & beard */}
      <circle cx="49" cy="21" r="6" fill="#fed7aa" />
      <path
        d="M43 22 C43 28, 55 28, 55 22 Z"
        fill="#ffffff"
      />

      {/* Santa hat */}
      <path d="M43 18 C45 10, 54 10, 56 17 Z" fill="#dc2626" />
      <rect x="42" y="16.5" width="14" height="3" rx="1.5" fill="#ffffff" />
      <circle cx="43" cy="12" r="2.2" fill="#ffffff" />

      {/* Waving arm */}
      <path
        d="M55 29 L64 22"
        stroke="#dc2626"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="65" cy="21" r="2.3" fill="#ffffff" />

      {/* Reindeer body */}
      <ellipse cx="136" cy="37" rx="14" ry="8" fill="#92400e" />
      {/* Reindeer legs */}
      <path
        d="M126 43 L120 54 M132 44 L130 55 M142 44 L147 54 M147 42 L156 49"
        stroke="#78350f"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Reindeer tail */}
      <circle cx="121" cy="34" r="2.5" fill="#fef3c7" />
      {/* Reindeer neck & head */}
      <path
        d="M145 34 L154 22"
        stroke="#92400e"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <ellipse cx="157" cy="21" rx="6.5" ry="4.5" fill="#92400e" />
      {/* Rudolph red nose */}
      <circle cx="164" cy="21" r="2.4" fill="#ef4444" />
      {/* Reindeer eye */}
      <circle cx="157" cy="19.5" r="1" fill="#1c1917" />
      {/* Antlers */}
      <path
        d="M153 17 L150 8 M150 12 L146 10 M156 17 L158 8 M157 12 L162 10"
        stroke="#78350f"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Festive snowfall and a Santa sleigh crossing left-to-right every 10 seconds.
 */
export function FestiveOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
    >
      {SNOWFLAKES.map((flake) => (
        <span
          key={flake.id}
          className="animate-snowfall absolute -top-6 text-sky-300 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]"
          style={{
            left: flake.left,
            fontSize: `${flake.size}px`,
            opacity: flake.opacity,
            "--snow-duration": flake.duration,
            "--snow-delay": flake.delay,
            "--snow-sway": flake.sway,
          }}
        >
          ❄
        </span>
      ))}

      <div className="animate-santa-fly absolute top-1/2 left-0 -translate-y-1/2">
        <div className="animate-santa-bob">
          <SantaSleighSvg />
        </div>
      </div>
    </div>
  );
}
