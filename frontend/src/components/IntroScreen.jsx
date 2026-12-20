import React, { useEffect, useRef } from 'react';
import DeltaWordmark from './DeltaWordmark';
import Sleigh from './winter/Sleigh';
import WinterVillage from './winter/WinterVillage';

export default function IntroScreen({ onComplete }) {
  const word = useRef(null);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) {
      onComplete();
      return undefined;
    }

    // The hero's own reveal and font loading finish during the flight. Align the
    // identical wordmarks just before the scene opens onto the actual page.
    const align = () => {
      word.current?.style.removeProperty('--landing-opacity');
      const target = document.querySelector('[data-delta-heading] > span');
      if (!target || !word.current) return;
      const box = target.getBoundingClientRect();
      if (!box.width || box.bottom < 0 || box.top > window.innerHeight) return;
      const logo = word.current;
      logo.style.setProperty('--landing-opacity', '1');
      logo.style.setProperty('--destination-x', box.left + box.width / 2 + 'px');
      logo.style.setProperty('--destination-y', box.top + box.height / 2 + 'px');
      logo.style.setProperty('--destination-scale', box.width / logo.offsetWidth);
    };
    const beforeLanding = setTimeout(align, 2750);
    const complete = setTimeout(onComplete, 4350);
    window.addEventListener('resize', align);
    preference.addEventListener('change', onComplete);
    return () => {
      clearTimeout(beforeLanding);
      clearTimeout(complete);
      window.removeEventListener('resize', align);
      preference.removeEventListener('change', onComplete);
    };
  }, [onComplete]);

  return (
    <div className="delta-intro" aria-hidden="true">
      <WinterVillage />
      <div className="delta-title" ref={word}>
        <div className="delta-monogram">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="55" fill="none" stroke="#ffdc94" strokeWidth="1" strokeDasharray="1 5" />
            <path fill="#ffefac" d="M60-4Q61 5 70 5Q61 5 60 15Q59 5 50 5Q59 5 60-4" />
          </svg>
          δ
        </div>
        <DeltaWordmark />
        <svg className="delta-hat" viewBox="0 0 120 86">
          <path fill="#ad0c37" d="M10 66Q52-39 108 48L90 46 83 71Z" />
          <path fill="#fb3046" d="M11 63Q58-35 108 48Q77 18 70 35L79 60Z" />
          <path fill="#ff8a77" d="M31 42Q45 19 62 19L43 31Z" />
          <path d="M12 65Q45 52 82 64" fill="none" stroke="#d3e6fc" strokeWidth="22" strokeLinecap="round" />
          <path d="M12 62Q45 49 82 61" fill="none" stroke="#fffdf2" strokeWidth="18" strokeLinecap="round" />
          <circle fill="#fffdf2" cx="105" cy="49" r="13" />
        </svg>
      </div>
      <div className="delta-intro-caption font-heading">Data Oriented Thinkers' Association</div>
      <Sleigh />
    </div>
  );
}
