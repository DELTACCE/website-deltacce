import React, { useLayoutEffect, useRef, useState } from 'react';
import d from '../../assets/dawn/whole0.webp';
import a from '../../assets/dawn/whole1.webp';
import t from '../../assets/dawn/whole2.webp';
import secondA from '../../assets/dawn/whole3.webp';
import r from '../../assets/dawn/whole4.webp';
import lastA from '../../assets/dawn/whole5.webp';
import mark from '../../assets/dawn/mark.webp';
import year from '../../assets/dawn/year.webp';
import science from '../../assets/dawn/sub0.webp';
import department from '../../assets/dawn/sub1.webp';
import festival from '../../assets/dawn/sub2.webp';
import '../../styles/dawnIntro.css';

// Original 2258 × 892 artwork. Only the top row occupies layout space so the
// same six letters can land in the heading without moving the boarding pass.
const letters = [
  [d, 1, 5, 417, 423], [a, 304, 0, 533, 428], [t, 685, 0, 400, 427],
  [secondA, 937, 0, 526, 427], [r, 1410, 0, 404, 427], [lastA, 1720, 0, 538, 427],
];

let visited = false;
const motionQuery = '(prefers-reduced-motion: reduce)';

export function useDawnIntro() {
  const [playing, setPlaying] = useState(() =>
    !visited && typeof window !== 'undefined' && !window.location.hash &&
    !window.scrollY && typeof window.matchMedia === 'function' && !window.matchMedia(motionQuery).matches
  );

  useLayoutEffect(() => {
    visited = true;
    if (!playing) return undefined;
    const stop = () => setPlaying(false);
    const onScroll = () => { if (window.scrollY > 0) stop(); };
    const onKey = (event) => {
      if (event.key === 'Escape') stop();
    };
    const preference = window.matchMedia?.(motionQuery);
    preference?.addEventListener?.('change', stop);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    const timeout = window.setTimeout(stop, 4250);
    return () => {
      preference?.removeEventListener?.('change', stop);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timeout);
    };
  }, [playing]);

  function replay() {
    if (window.matchMedia?.(motionQuery).matches) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    setPlaying(true);
  }
  return { playing, replay, skip: () => setPlaying(false) };
}

export function DawnWordmark({ playing }) {
  const logo = useRef(null);
  useLayoutEffect(() => {
    if (!playing) return undefined;
    const node = logo.current;
    const title = node.parentElement;
    const hero = title.closest('.hero');
    // Measure the resting layout, never the animated bounds.
    const align = () => {
      const width = node.clientWidth;
      const height = window.innerHeight;
      const top = title.getBoundingClientRect().top - hero.getBoundingClientRect().top;
      const scale = Math.min(1.1, height * 0.94 / width);
      const center = height * (width > height ? 0.365 : 0.405);
      const logoTop = Math.max(84, center - width * scale * 446 / 2258);
      node.style.setProperty('--start-x', (title.clientWidth - width) / 2 + 'px');
      node.style.setProperty('--start-y', logoTop - top + 'px');
      node.style.setProperty('--start-scale', scale);
    };
    align();
    window.addEventListener('resize', align);
    return () => window.removeEventListener('resize', align);
  }, [playing]);

  return (
    <svg ref={logo} className="dawn-logo" viewBox="0 0 2258 428" aria-hidden="true">
      {letters.map(([src, x, y, width, height], i) => (
        <image key={x} href={src} x={x} y={y} width={width} height={height}
          className="dawn-letter" style={{ animationDelay: 0.08 + i * 0.21 + 's' }} />
      ))}
      {playing && (
        <g className="dawn-signature">
          <image className="dawn-mark" href={mark} y="428" width="461" height="464" />
          <image className="dawn-year" href={year} x="1380" y="428" width="878" height="463" />
          <image className="dawn-caption" href={science} x="562" y="428" width="818" height="165" />
          <image className="dawn-caption" href={department} x="562" y="633" width="688" height="75" style={{ animationDelay: '2.39s' }} />
          <image className="dawn-caption" href={festival} x="562" y="733" width="762" height="119" style={{ animationDelay: '2.5s' }} />
        </g>
      )}
    </svg>
  );
}

export function DawnLandscape() {
  return (
    <div className="dawn" aria-hidden="true">
      <div className="dawn-night" />
      <div className="dawn-sun" />
      <svg className="dawn-peaks" viewBox="0 0 1200 340" preserveAspectRatio="none">
        <g fill="#753662">
          <path d="M0 118 82 39 103 44 147 13 189 34 232 86 266 70 367 154 456 110 482 112 565 30 585 35 612 10 673 48 724 101 748 90 842 140 920 92 947 96 1045 22 1114 51 1200 124V340H0Z" />
          <path fill="#54254f" d="M147 13 232 86 266 70 367 154 176 195 195 92 165 97ZM612 10 673 48 724 101 748 90 842 140 635 207 663 99 644 110ZM1045 22 1114 51 1200 124V205L1080 126 1092 115Z" />
          <path fill="#dfa6a9" d="M54 66 82 39 103 44 147 13 189 34 211 61 166 44 171 57 141 39 113 59 117 50ZM523 72 565 30 585 35 612 10 673 48 687 63 649 49 650 58 606 32 572 59 578 47ZM982 70 1045 22 1114 51 1131 66 1069 48 1084 62 1041 44 1007 63 1016 52Z" />
        </g>
        <g className="dawn-mid">
          <path fill="#452452" d="M-90 211 101 143 130 152 239 67 280 90 318 136 357 116 454 186 512 161 608 203 776 111 822 116 871 80 946 113 999 170 1091 144 1290 214V350H-90Z" />
          <path fill="#321844" d="M239 67 280 90 318 136 357 116 454 186 339 265 256 161 282 177ZM871 80 946 113 999 170 1091 144 1290 214 998 279 909 166 931 172Z" />
          <path fill="#957394" d="M184 110 239 67 280 90 300 115 247 89 253 102 231 90ZM776 111 822 116 871 80 946 113 963 131 877 99 891 112 855 101 825 128Z" />
        </g>
        <path className="dawn-near" fill="#1e1036" d="M-110 218 14 168 90 199 128 186 269 253 410 187 465 208 539 166 748 251 846 208 909 221 1056 171 1091 197 1300 136V350H-110Z" />
      </svg>
    </div>
  );
}
