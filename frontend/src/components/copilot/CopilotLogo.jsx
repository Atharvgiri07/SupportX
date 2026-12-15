import { useId } from 'react';
import './CopilotLogo.css';

/**
 * Custom SupportX AI Copilot geometric SVG emblem ("Nexus Spark").
 * Visual states: 'idle' | 'thinking' | 'generating' | 'success' | 'error'
 */
const CopilotLogo = ({ size = 28, state = 'idle', className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const coreGradId = `sx-core-${uid}`;
  const ringGradId = `sx-ring-${uid}`;
  const glowGradId = `sx-glow-${uid}`;

  return (
    <span
      className={`sx-copilot-logo sx-state-${state} ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id={glowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--sx-logo-glow, #60a5fa)" stopOpacity="0.45" />
            <stop offset="65%" stopColor="var(--sx-logo-accent, #3b82f6)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--sx-logo-accent, #3b82f6)" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={ringGradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="50%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#818cf8" />
          </linearGradient>

          <linearGradient id={coreGradId} x1="20" y1="18" x2="44" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#bfdbfe" />
            <stop offset="100%" stopColor="#60a5fa" />
          </linearGradient>
        </defs>

        {/* Soft radial aura */}
        <circle className="sx-logo-aura" cx="32" cy="32" r="28" fill={`url(#${glowGradId})`} />

        {/* Outer telemetry orbit & particles */}
        <g className="sx-logo-orbit-outer">
          <circle
            cx="32"
            cy="32"
            r="25"
            stroke={`url(#${ringGradId})`}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="24 12 8 12"
            opacity="0.85"
          />
          <circle className="sx-logo-particle" cx="32" cy="7" r="2.2" fill="#38bdf8" />
          <circle className="sx-logo-particle" cx="53.6" cy="44.5" r="1.8" fill="#a5b4fc" />
        </g>

        {/* Inner counter-rotating connectivity ring */}
        <g className="sx-logo-orbit-inner">
          <circle
            cx="32"
            cy="32"
            r="18.5"
            stroke={`url(#${ringGradId})`}
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeDasharray="16 14"
            opacity="0.7"
          />
          <circle className="sx-logo-node" cx="13.5" cy="32" r="1.8" fill="#60a5fa" />
        </g>

        {/* SupportX precision X-lattice frame */}
        <g className="sx-logo-frame" opacity="0.9">
          <path
            d="M21 21L26.5 26.5M37.5 37.5L43 43M43 21L37.5 26.5M26.5 37.5L21 43"
            stroke={`url(#${ringGradId})`}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect
            x="19.5"
            y="19.5"
            width="25"
            height="25"
            rx="7"
            transform="rotate(45 32 32)"
            stroke={`url(#${ringGradId})`}
            strokeWidth="1.2"
            strokeOpacity="0.4"
          />
        </g>

        {/* Central 4-point neural spark core */}
        <path
          className="sx-logo-core"
          d="M32 19.5C33.4 27 37 30.6 44.5 32C37 33.4 33.4 37 32 44.5C30.6 37 27 33.4 19.5 32C27 30.6 30.6 27 32 19.5Z"
          fill={`url(#${coreGradId})`}
        />

        {/* Core center beacon */}
        <circle className="sx-logo-beacon" cx="32" cy="32" r="2.6" fill="#ffffff" />
      </svg>
    </span>
  );
};

export default CopilotLogo;
