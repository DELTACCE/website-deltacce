import React, { useEffect, useRef, useState } from 'react';
import './lights.css';

const colors = [
  ['#ff827d', '#ee2144', '#a6103c'],
  ['#fff486', '#ffb700', '#c0610c'],
  ['#73ffcc', '#02b780', '#007262'],
  ['#9de9ff', '#3988ff', '#3346ba'],
  ['#ff9ccc', '#f13581', '#ad165a'],
];

function Lamp({ x, y, tilt, color, spacing }) {
  const lamp = useRef(null);
  const light = () => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      lamp.current?.classList.add('lit');
    }
  };
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}
      onPointerEnter={light} onPointerDown={light}>
      <rect x={-spacing/2} y="-8" width={spacing} height="43" fill="transparent" />
      <g ref={lamp} className="delta-lamp" onAnimationEnd={e => {
        if (e.target === lamp.current) lamp.current.classList.remove('lit');
      }}>
        <circle className="delta-glow" cy="19" r="23" fill={`url(#festive-glow-${color})`} />
        <path d="M0 0V6" stroke="#173a33" strokeWidth="2.4" />
        <path d="M-4.5 10C-10 21-4 30 0 31C4 30 10 21 4.5 10Z"
          fill={`url(#festive-glass-${color})`} stroke={colors[color][2]} strokeWidth=".7" />
        <path d="M-3.5 15Q-5 20-2.5 23" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" opacity=".83" />
        <rect x="-5" y="4" width="10" height="8" rx="2" fill="#153c36" />
        <path d="M-4 8H4" stroke="#ddae57" strokeWidth="1.4" />
        <path d="M-2 5V7" stroke="#6b9986" strokeWidth="1.5" />
      </g>
    </g>
  );
}

export default function ChristmasLights() {
  const strip = useRef(null);
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const measure = () => setWidth(strip.current.clientWidth);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const mobile = width < 768;
  const spans = Math.max(1, Math.round(width / (mobile ? 205 : 315)));
  const perSpan = mobile ? 5 : 6;
  const span = width / spans;
  const spacing = span / perSpan;
  const sag = mobile ? 10 : 15;
  const cord = Array.from({ length: spans }, () => `q${span/2} ${sag*2} ${span} 0`).join(' ');
  return (
    <div ref={strip} className="delta-lights" aria-hidden="true">
      <svg width="100%" height="50" focusable="false">
        <defs>
          {colors.map(([shine, glass, edge], i) => (
            <React.Fragment key={glass}>
              <radialGradient id={`festive-glass-${i}`} cx=".38" cy=".4" r=".7">
                <stop stopColor={shine} /><stop offset=".61" stopColor={glass} /><stop offset="1" stopColor={edge} />
              </radialGradient>
              <radialGradient id={`festive-glow-${i}`}>
                <stop stopColor={glass} stopOpacity=".85" /><stop offset="1" stopColor={glass} stopOpacity="0" />
              </radialGradient>
            </React.Fragment>
          ))}
        </defs>
        <path d={`M0 1 ${cord}`} fill="none" stroke="#153c36" strokeWidth="2.3" />
        {Array.from({ length: spans * perSpan }, (_, i) => {
          // Sample the same quadratic as the cord so every socket stays attached.
          const t = (i % perSpan + .5) / perSpan;
          return <Lamp key={i} x={(i+.5)*spacing} y={1 + 4*sag*t*(1-t)}
            tilt={Math.atan(4*sag*(1-2*t)/span)*180/Math.PI + (i%2 ? 7 : -7)}
            color={i % colors.length} spacing={spacing} />;
        })}
      </svg>
    </div>
  );
}
