import React, { useEffect } from 'react';
import DataraNavbar from './DataraNavbar';
import DataraFooter from './DataraFooter';
import '../styles/datara.css';

/**
 * Shared standalone layout wrapper for all DATARA '27 pages.
 * Enforces native OS cursor and full visual isolation from the main Delta CCE site.
 * The nav floats (fixed), so non-fluid pages get top padding to clear it.
 */
export default function DataraLayout({ children, flushTop = false }) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "DATARA '27 - Data Science Department Fest 2027";
    document.body.classList.remove('has-custom-cursor');
    document.documentElement.classList.add('datara-html');

    return () => {
      document.title = previousTitle;
      document.documentElement.classList.remove('datara-html');
    };
  }, []);

  return (
    <div className="datara-root min-h-screen flex flex-col">
      <a
        href="#datara-main"
        className="datara-mono-label absolute left-3 top-[-60px] z-[200] rounded-full bg-[#170C2B] px-4 py-2.5 text-sm font-semibold text-[#F3E8CF] focus:top-3"
      >
        Skip to content
      </a>
      <DataraNavbar />
      <main id="datara-main" className={`flex-1 min-w-0 w-full ${flushTop ? '' : 'pt-[84px]'}`}>
        {children}
      </main>
      <DataraFooter />
    </div>
  );
}
