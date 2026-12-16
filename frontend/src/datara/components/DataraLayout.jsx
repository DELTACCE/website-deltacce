import React, { useEffect } from 'react';
import DataraNavbar from './DataraNavbar';
import DataraFooter from './DataraFooter';
import '../styles/datara.css';

/**
 * Shared standalone layout wrapper for all DATARA '27 pages.
 * Enforces native OS cursor and full visual isolation from the main Delta CCE site.
 */
export default function DataraLayout({ children }) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "DATARA '27 — Data Science Department Fest 2027";
    document.body.classList.remove('has-custom-cursor');
    document.documentElement.classList.add('datara-html');

    return () => {
      document.title = previousTitle;
      document.documentElement.classList.remove('datara-html');
    };
  }, []);

  return (
    <div className="datara-root min-h-screen flex flex-col">
      <DataraNavbar />
      <main className="flex-1 min-w-0 w-full">{children}</main>
      <DataraFooter />
    </div>
  );
}
