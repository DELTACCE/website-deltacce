import React from 'react';

function Cottage({ x, y, size, color }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path fill="#1d3153" d="M28-66H43V-32H28Z" />
      <path d="M27-67H44" stroke="white" strokeWidth="6" strokeLinecap="round" />
      <path className="delta-smoke" d="M36-76C53-97 18-98 43-126" fill="none" stroke="#e4f5ff" strokeWidth="7" strokeLinecap="round" />
      <path fill={color} d="M-58 0V-42L-24-79 15-46V0Z" />
      <path fill="#203458" d="M15 0V-44H70V0Z" />
      <path fill="#9ec9ea" d="M-24-79H43L83-39H12Z" />
      <path d="M-67-39L-25-80H43L80-40H11L-25-80" fill="none" stroke="#f0fbff" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
      <path fill="#142746" d="M-35 0V-30H-14V0Z" />
      <g fill="#ffd57c">
        <circle cx="-25" cy="-48" r="7" />
        <path d="M-52-31H-41V-14H-52ZM-9-31H2V-14H-9ZM23-27H38V-11H23ZM47-27H62V-11H47Z" />
      </g>
      <path stroke="#7c3a38" strokeWidth="2" d="M30-27V-10M54-27V-10M22-20H62" />
      <path d="M-63-33L-25-70 10-33H75" stroke="#ffdc73" strokeWidth="4" strokeDasharray="1 9" strokeLinecap="round" fill="none" />
      <ellipse cx="-17" cy="-20" rx="72" ry="51" fill="url(#delta-lamplight)" opacity=".38" />
    </g>
  );
}

function LitTree() {
  return (
    <g transform="translate(748 273)">
      <use href="#delta-fir" fill="#06364a" transform="scale(1.55)" />
      {[45, 77, 112, 148].map((y,i) => (
        <g key={y} transform={`translate(0 ${y-197})`}>
          <path d={`M${-17-i*10} 0 Q0 26 ${17+i*10} 0`} fill="none" stroke="#ffcc6e" strokeWidth="2" />
          {Array.from({ length: 5+i*2 }, (_, j) => {
            const t = j / (4+i*2) * 2 - 1;
            return <circle className="delta-bulb" key={j} cx={t*(17+i*10)} cy={13*(1-t*t)} r="3.4"
              style={{ animationDelay: -j*.37+'s' }} fill={['#ffe779','#ff6879','#a5ffdf'][(i+j)%3]} />;
          })}
        </g>
      ))}
      <circle cy="-198" r="60" fill="url(#delta-lamplight)" />
      <path fill="#fff1a0" d="M0-220L5-205 20-205 8-195 12-180 0-189 -13-180 -8-195 -20-205 -5-205Z" />
    </g>
  );
}

export default function WinterVillage() {
  return (
    <div className="delta-winter">
      <div className="delta-aurora" />
      <div className="delta-moon" />
      <svg className="delta-stars" viewBox="0 0 1440 700" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 56 }, (_, i) => (
          <path key={i} className="delta-bulb" style={{ animationDelay: -i*.17+'s' }} fill="#fff6ba"
            transform={`translate(${(i*313)%1440} ${(i*i*17+50)%680}) scale(${.3+(i%5)*.18})`}
            d="M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9" />
        ))}
      </svg>
      <svg className="delta-woods" viewBox="0 0 1440 360" preserveAspectRatio="none">
        <defs>
          <radialGradient id="delta-lamplight">
            <stop stopColor="#fff2a0" /><stop offset=".4" stopColor="#ffb84f" stopOpacity=".48" />
            <stop offset="1" stopColor="#ffbd66" stopOpacity="0" />
          </radialGradient>
          <g id="delta-fir">
            <path d="M0-128L-18-86 -10-89 -29-57 -18-61 -37-26 -23-31 -44-4Q-3 7 44-4L23-31 37-26 18-61 29-57 10-89 18-86Z" />
            <path fill="#9ccef1" d="M0-128L0 1 44-4 23-31 37-26 18-61 29-57 10-89 18-86Z" opacity=".19" />
            <path fill="#d7f3ff" d="M0-128L-16-91 -5-99 -1-95 5-103 13-96ZM-18-75L-28-58 -14-66 -9-64 3-77 -10-71ZM12-74L27-58 17-62 12-60 2-69ZM-25-47L-35-28 -21-36 -15-34 -8-43 -19-41ZM15-48L35-27 22-33 17-32 6-42ZM-33-18L-43-4 -26-8 -13-18Z" />
          </g>
        </defs>
        <g className="delta-ridge">
          <path fill="#50659f" d="M-120 220L46 38 92 78 167 8 287 122 341 82 431 163 508 104 663 178 838 118 942 155 1102 32 1147 71 1256 0 1313 62 1389 28 1530 150V360H-120Z" />
          <path fill="#97b5dd" d="M93 80L167 8 243 82 190 51 199 69 164 40 146 67 148 51ZM1004 108L1102 32 1147 71 1256 0 1313 62 1250 32 1267 57 1227 43 1144 90 1109 55 1084 83 1080 66Z" />
          <path fill="#324d81" d="M-100 155Q90 75 395 173T923 154T1570 88V360H-100Z" />
          {Array.from({ length: 84 }, (_, i) => (
            <use key={i} href="#delta-fir" fill="#2c4a74"
              transform={`translate(${i*19-50} ${196+37*Math.sin(i/8)}) scale(${.2+(i*7%13)*.029})`} />
          ))}
        </g>
        <path fill="#87b8de" d="M-30 155Q317 136 630 237Q1010 141 1470 175V360H-30Z" />
        <Cottage x={350} y={202} size={.84} color="#6f4262" />
        <Cottage x={426} y={218} size={.67} color="#be5348" />
        <Cottage x={1060} y={199} size={.7} color="#9b3642" />
        <Cottage x={968} y={225} size={.93} color="#734865" />
        <path fill="#c3e3f6" d="M0 220Q314 161 605 228T1440 158V360H0Z" />
        <path fill="#9cc5e8" d="M0 284Q279 199 693 260T1440 204V360H0Z" />
        {[18,100,166,240,302,474,641,680,829,918,1044,1110,1170,1275,1333,1420].map((x,i) => (
          <use key={x} href="#delta-fir" fill="#134362"
            transform={`translate(${x} ${233+32*Math.sin(x*.01)}) scale(${.6+(i*7%11)*.076})`} />
        ))}
        <Cottage x={569} y={257} size={1.36} color="#ad4144" />
        <Cottage x={887} y={267} size={1.12} color="#9f3f56" />
        <LitTree />
        <path fill="#e5f6ff" d="M-25 192Q285 267 568 250T941 267T1460 163V360H-25Z" />
        <path fill="#bdddf2" d="M579 250Q410 270 685 303T684 360H810Q898 311 673 291T579 250Z" />
        <g className="delta-near-firs">
          {[12,92,189,310,350,435,1026,1103,1193,1283,1366,1440].map((x,i) => (
            <use key={x} href="#delta-fir" fill="#0a2a43"
              transform={`translate(${x} ${317+29*Math.cos(i)}) scale(${1.12+(i*3%7)*.24})`} />
          ))}
          <path fill="#fbfdff" d="M-60 230Q307 268 585 360H-60ZM891 360Q1200 267 1500 234V360Z" />
        </g>
      </svg>
    </div>
  );
}
