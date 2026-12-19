/**
 * Lightweight top-down SVG quadcopter silhouette with 4 spinning rotors
 * (CSS spin + translucent motion-blur rotor discs) and blinking nav strobe.
 */
const ROTOR_POSITIONS = [
  { id: 'fl', cx: 24, cy: 24 },
  { id: 'fr', cx: 96, cy: 24 },
  { id: 'bl', cx: 24, cy: 96 },
  { id: 'br', cx: 96, cy: 96 },
];

export default function DroneSilhouette({
  className = 'h-12 w-12',
  bodyColor = '#162438',
  strokeColor = '#00C8E8',
  navColor = '#00C8E8',
  reducedMotion = false,
  spinRotors = true,
  blinkNav = true,
}) {
  const shouldSpin = spinRotors && !reducedMotion;

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Diagonal carbon arms */}
      <path
        d="M24 24 L96 96 M96 24 L24 96"
        stroke={strokeColor}
        strokeOpacity="0.65"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M24 24 L96 96 M96 24 L24 96"
        stroke="#080F1B"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* 4 Spinning Rotors */}
      {ROTOR_POSITIONS.map((rotor, index) => (
        <g key={rotor.id} transform={`translate(${rotor.cx}, ${rotor.cy})`}>
          {/* Motion-blur rotor disc */}
          <circle
            cx="0"
            cy="0"
            r="19"
            fill={strokeColor}
            fillOpacity={shouldSpin ? '0.12' : '0.07'}
            stroke={strokeColor}
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeDasharray="6 4"
          />
          {/* Rotating dual-blade propeller */}
          <g
            className={shouldSpin ? 'origin-center animate-spin' : ''}
            style={
              shouldSpin
                ? {
                    animationDuration: `${0.26 + (index % 2) * 0.04}s`,
                    animationDirection: index % 2 === 0 ? 'normal' : 'reverse',
                  }
                : undefined
            }
          >
            <line
              x1="-16"
              y1="0"
              x2="16"
              y2="0"
              stroke="#F5F8FC"
              strokeOpacity="0.88"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <line
              x1="0"
              y1="-14"
              x2="0"
              y2="14"
              stroke={strokeColor}
              strokeOpacity="0.55"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>
          {/* Motor hub */}
          <circle cx="0" cy="0" r="3.8" fill={bodyColor} stroke={strokeColor} strokeWidth="1.5" />
        </g>
      ))}

      {/* Central fuselage */}
      <path
        d="M60 32 L72 48 L70 76 L60 88 L50 76 L48 48 Z"
        fill={bodyColor}
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Forward EO/IR sensor nose */}
      <circle cx="60" cy="40" r="3.5" fill="#080F1B" stroke={strokeColor} strokeWidth="1.5" />

      {/* Tail nav strobe light */}
      <circle
        cx="60"
        cy="78"
        r="2.6"
        fill={navColor}
        className={blinkNav && !reducedMotion ? 'animate-pulse' : ''}
      />
    </svg>
  );
}
