import React from 'react';
import './winter.css';

function Reindeer({ x, y, delay, lead }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="delta-deer" style={{ '--beat': delay + 's' }}>
        {/* The far and near legs alternate as the deer bounds. */}
        <g fill="none" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
          <path className="hind far" stroke="#632e30" d="M38 61L24 81 1 92" />
          <path className="fore far" stroke="#632e30" d="M85 62L103 84 114 71" />
          <path className="hind" stroke="#9d4e31" d="M29 59L22 77 -5 76 -10 81" />
          <path className="fore" stroke="#9d4e31" d="M78 61L104 68 125 55" />
        </g>
        <path fill="#fff2cf" d="M25 54Q6 54 6 36Q25 38 30 51Z" />
        <path fill="#b96032" d="M17 56Q20 34 57 43Q80 50 92 24L111 27Q104 72 79 74L42 70Q16 80 17 56Z" />
        <path fill="#ffdfa5" d="M108 32Q108 65 82 74L70 72Q94 62 96 33Z" />
        <path fill="#693439" d="M88 26Q69 27 68 11Q81 9 91 21" />
        <g fill="none" stroke="#582838" strokeWidth="4" strokeLinecap="round">
          <path d="M97 20Q85 10 85 -4L75 -11M85 -4L88 -17M87 6L74 1M101 20Q105 9 100 1L99 -12M101 3L112 -7" />
        </g>
        <path fill="#ca713a" d="M87 25Q89 11 107 16L119 25 134 25Q142 40 118 42L99 40Z" />
        <path fill="#ffe7b5" d="M117 27L134 25Q142 42 113 42Z" />
        <circle cx="108" cy="25" r="3.2" fill="#29162b" />
        <circle cx="109" cy="24" r="1" fill="white" />
        {lead && <circle cx="134" cy="26" r="23" fill="url(#delta-nose)" />}
        <circle cx="134" cy="26" r={lead ? 6 : 4} fill={lead ? '#ff334a' : '#29162b'} />
        <path d="M84 37L104 48" stroke="#d21e40" strokeWidth="7" />
        <circle cx="95" cy="48" r="4.5" fill="#ffcf51" />
        <path d="M53 43L47 71" stroke="#563043" strokeWidth="7" />
        <path d="M32 52L36 53M40 48L43 49M60 51L64 52" stroke="#ffdfa5" strokeWidth="3" strokeLinecap="round" />
      </g>
    </g>
  );
}

function Santa() {
  return (
    <g transform="translate(8 48)">
      {/* Presents and sack */}
      <path fill="#126c62" d="M34 41L24 15 45 20 64 7 64 37Q102 40 111 97H16Q-3 65 34 41" />
      <path d="M31 40L65 33" stroke="#ffc245" strokeWidth="7" />
      <g transform="rotate(-12 60 80)">
        <path fill="#ffaf28" d="M26 58H78V102H26Z" />
        <path stroke="#dc2940" strokeWidth="7" d="M52 58V102M24 62H80" />
      </g>
      <path fill="#a71736" d="M79 100Q77 36 128 43Q170 43 175 111Z" />
      <path fill="#f33642" d="M100 63Q155 39 171 104H84Z" />
      <path fill="#241833" d="M87 82L166 79 171 91 85 96Z" />
      <path fill="none" stroke="#ffc647" strokeWidth="4" d="M137 81L152 80 154 93 139 94Z" />
      {/* Waving mitten */}
      <g className="delta-wave">
        <path fill="none" stroke="#e12836" strokeLinecap="round" strokeWidth="21" d="M103 65L80 58 70 35" />
        <path fill="#133d47" d="M62 40Q40 18 55 14Q65 10 70 25Q79 12 78 34Z" />
        <path d="M57 43L79 32" stroke="#fff8dd" strokeWidth="10" />
      </g>
      {/* Hat, face and beard */}
      <path fill="#fff8e4" d="M99 22Q79 44 102 56Q115 83 155 69Q181 60 151 32L130 18Z" />
      <path fill="#ffbd89" d="M109 21Q101 42 127 46Q153 50 148 25Z" />
      <circle fill="#fc7965" cx="128" cy="37" r="5" />
      <circle fill="#f89367" cx="150" cy="36" r="6" />
      <path d="M134 32Q137 28 140 32" fill="none" stroke="#28172e" strokeWidth="3" strokeLinecap="round" />
      <path fill="#801a33" d="M134 47H150Q145 60 134 47" />
      <path fill="white" d="M145 39Q137 36 122 46Q135 52 145 45Q156 53 164 44Z" />
      <path fill="#ec2442" d="M85 17Q114 -28 149 20L98 27 102 12Z" />
      <path d="M100 25Q120 16 149 23" fill="none" stroke="#fff8eb" strokeWidth="12" strokeLinecap="round" />
      <circle cx="83" cy="18" r="10" fill="white" />
      <path d="M151 62L178 72 201 63" fill="none" stroke="#ef3743" strokeWidth="17" strokeLinecap="round" />
      <path d="M190 59L195 75" stroke="white" strokeWidth="9" />
      <ellipse cx="205" cy="62" rx="11" ry="9" fill="#153f47" />
      {/* Gold runners and lacquered sleigh */}
      <path d="M47 119L38 141M170 117L163 141M13 142H213Q241 142 232 125Q227 118 220 126" stroke="#f5b638" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path fill="#ad153b" d="M6 73Q29 79 36 89H167Q189 93 208 78L195 112Q185 130 159 130H55Q25 130 6 73" />
      <path fill="#ea2544" d="M9 74Q40 74 49 98H158Q190 98 209 77Q204 116 150 116H41Z" />
      <path d="M6 73Q31 72 48 96H159Q188 96 208 77Q218 64 224 76Q228 86 218 85" fill="none" stroke="#ffcd56" strokeWidth="6" strokeLinecap="round" />
      <path fill="#fff1ae" d="M111 97L116 107 128 109 119 116 122 127 111 121 100 127 103 116 94 109 106 107Z" />
    </g>
  );
}

export default function Sleigh() {
  return (
    <svg className="delta-flight" aria-hidden="true" viewBox="0 0 800 220">
      <defs>
        <linearGradient id="delta-trail"><stop stopColor="#ffe095" stopOpacity="0" /><stop offset="1" stopColor="#ffe095" /></linearGradient>
        <radialGradient id="delta-nose"><stop stopColor="#ff613a" /><stop offset="1" stopColor="#f44" stopOpacity="0" /></radialGradient>
      </defs>
      <g className="delta-stardust">
        <path d="M28 180Q-102 154 -280 201T-521 184" fill="none" stroke="url(#delta-trail)" strokeWidth="2" />
        <path d="M28 180Q-84 195 -293 171T-560 205" fill="none" stroke="url(#delta-trail)" strokeWidth="1" />
        {Array.from({ length: 18 }, (_, i) => (
          <path key={i} transform={`translate(${-i*24} ${180 + 34*Math.sin(i*12.3)}) scale(${.4 + (i%5)/5})`}
            fill="#ffefac" opacity={1-i/19} d="M0-9Q0 0 7 0Q0 0 0 9Q0 0-7 0Q0 0 0-9" />
        ))}
      </g>
      {Array.from({length: 36}, (_, i) => (
        <circle key={i} cx={30-i*7} cy={182+Math.sin(i*3)*i*.85} r={i%4+1} opacity={1-i/37} fill="#ffdf88" />
      ))}
      <path d="M210 109Q254 133 327 124Q417 136 498 101Q571 116 672 78" fill="none" stroke="#ffd27b" strokeWidth="3" />
      <Santa />
      <Reindeer x={276} y={72} delay={0} />
      <Reindeer x={447} y={49} delay={-0.19} />
      <Reindeer x={621} y={26} delay={-0.38} lead />
    </svg>
  );
}
