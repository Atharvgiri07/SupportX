import { useEffect, useState } from 'react';
import './CopilotAmbientBg.css';

/**
 * Lightweight, GPU-accelerated ambient background for the Copilot workspace.
 * Automatically pauses animations when the workspace is inactive or the browser tab is hidden.
 */
const CopilotAmbientBg = ({ active = true, state = 'idle' }) => {
  const [tabVisible, setTabVisible] = useState(
    typeof document !== 'undefined' ? !document.hidden : true
  );

  useEffect(() => {
    const onVisChange = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  const isPaused = !active || !tabVisible;

  return (
    <div
      className={`sx-ambient-bg sx-ambient-${state}${isPaused ? ' is-paused' : ''}`}
      aria-hidden="true"
    >
      {/* Soft drifting gradient mesh */}
      <div className="sx-ambient-aurora sx-aurora-one" />
      <div className="sx-ambient-aurora sx-aurora-two" />

      {/* Abstract geometric vector layer */}
      <svg className="sx-ambient-geo" viewBox="0 0 400 500" fill="none">
        <g className="sx-geo-float-1">
          <polygon
            points="68,40 94,55 94,85 68,100 42,85 42,55"
            stroke="currentColor"
            strokeWidth="1"
          />
          <circle cx="68" cy="70" r="3" fill="currentColor" opacity="0.45" />
        </g>

        <g className="sx-geo-float-2">
          <circle cx="328" cy="145" r="34" stroke="currentColor" strokeWidth="1" strokeDasharray="6 6" />
          <circle cx="328" cy="145" r="14" stroke="currentColor" strokeWidth="1" opacity="0.7" />
        </g>

        <g className="sx-geo-float-3">
          <rect
            x="270"
            y="340"
            width="44"
            height="44"
            rx="12"
            transform="rotate(24 292 362)"
            stroke="currentColor"
            strokeWidth="1"
          />
        </g>

        <path
          className="sx-geo-trace"
          d="M 24 260 Q 140 215, 220 265 T 386 230"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
      </svg>

      {/* Subtle drifting particles */}
      <span className="sx-ambient-dot sx-dot-1" />
      <span className="sx-ambient-dot sx-dot-2" />
      <span className="sx-ambient-dot sx-dot-3" />
      <span className="sx-ambient-dot sx-dot-4" />
    </div>
  );
};

export default CopilotAmbientBg;
