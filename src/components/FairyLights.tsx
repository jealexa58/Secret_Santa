const BULB_COLORS = [
  { bg: 'bg-[#FF4D5A]', glow: 'shadow-[0_0_12px_3px_rgba(255,77,90,0.85)]' },
  { bg: 'bg-[#FFD166]', glow: 'shadow-[0_0_12px_3px_rgba(255,209,102,0.85)]' },
  { bg: 'bg-[#2EE59D]', glow: 'shadow-[0_0_12px_3px_rgba(46,229,157,0.8)]' },
  { bg: 'bg-[#FFF5D6]', glow: 'shadow-[0_0_12px_3px_rgba(255,245,214,0.9)]' },
  { bg: 'bg-[#E63946]', glow: 'shadow-[0_0_12px_3px_rgba(230,57,70,0.85)]' },
  { bg: 'bg-[#F4B942]', glow: 'shadow-[0_0_12px_3px_rgba(244,185,66,0.85)]' },
];

export function FairyLights() {
  const bulbs = Array.from({ length: 22 }, (_, i) => i);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-6 w-full overflow-hidden bg-gradient-to-b from-[#071D15] to-transparent"
    >
      {/* Subtle dark green wire */}
      <svg
        viewBox="0 0 1200 24"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-5 w-full opacity-70"
      >
        <path
          d="M0,4 Q60,18 120,5 T240,5 T360,5 T480,5 T600,5 T720,5 T840,5 T960,5 T1080,5 T1200,5"
          fill="none"
          stroke="#1E4D3B"
          strokeWidth="2"
        />
      </svg>

      <div className="mx-auto flex max-w-7xl items-start justify-around px-2 pt-1">
        {bulbs.map((idx) => {
          const color = BULB_COLORS[idx % BULB_COLORS.length];
          const delayClass = idx % 2 === 0 ? 'animate-twinkle-a' : 'animate-twinkle-b';
          const dropClass = idx % 3 === 1 ? 'mt-2' : idx % 3 === 2 ? 'mt-1' : 'mt-0.5';
          return (
            <div key={idx} className={`flex flex-col items-center ${dropClass}`}>
              <span className="h-1.5 w-1.5 rounded-t-xs bg-[#264639]" />
              <span
                className={`h-2.5 w-2 rounded-full ${color.bg} ${color.glow} ${delayClass}`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
