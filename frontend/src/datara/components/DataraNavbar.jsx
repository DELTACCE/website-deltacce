import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import dataraIcon from '../assets/datara-icon.webp';

const DATARA_NAV_LINKS = [
  { label: 'Home', to: '/datara', end: true },
  { label: 'About', to: '/datara/about' },
  { label: 'Events', to: '/datara/events' },
  { label: 'Schedule', to: '/datara/schedule' },
  { label: 'Team', to: '/datara/team' },
  { label: 'Contact', to: '/datara/contact' },
];

/**
 * DATARA '27 "Expedition" navigation: a floating ink pill that rides above the page,
 * with the wordmark on a paper plate and a yellow call-to-action.
 */
export default function DataraNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      data-datara-nav
      className="fixed left-1/2 top-3.5 z-[100] w-[min(calc(100%-24px),1000px)] -translate-x-1/2 rounded-[28px] bg-[#170C2B] text-[#F3E8CF] shadow-[0_14px_30px_-14px_rgba(23,12,43,0.6)] lg:rounded-full"
    >
      <div className="flex items-center justify-between gap-3 py-2 pl-[18px] pr-2.5">
        <Link
          to="/datara"
          aria-label="DATARA '27 home"
          onClick={() => setMobileOpen(false)}
          className="flex shrink-0 items-center gap-2 rounded-full bg-[#F3E8CF] py-1.5 pl-1.5 pr-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE02E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#170C2B]"
        >
          <img
            src={dataraIcon}
            alt=""
            width="320"
            height="320"
            loading="eager"
            decoding="async"
            className="block h-7 w-7"
          />
          <span className="datara-display whitespace-nowrap text-[13px] leading-none text-[#170C2B] md:text-[15px]">
            DATARA<span className="text-[#E6177C]">’27</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="DATARA navigation" className="hidden shrink-0 items-center gap-0.5 lg:flex">
          {DATARA_NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `datara-mono-label block rounded-full px-3.5 py-2 text-[12.5px] uppercase tracking-[0.08em] transition-colors ${
                  isActive
                    ? 'bg-[#E6177C] text-white'
                    : 'text-[#F3E8CF] hover:bg-white/15'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <Link
            to="/datara/partners"
            className="datara-mono-label ml-1 block rounded-full bg-[#FFE02E] px-3.5 py-2 text-[12.5px] uppercase tracking-[0.08em] text-[#170C2B] transition-colors hover:bg-[#E6177C] hover:text-white"
          >
            Partner
          </Link>
        </nav>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="datara-mobile-menu"
          aria-label={mobileOpen ? 'Close DATARA menu' : 'Open DATARA menu'}
          className="datara-mono-label inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#FFE02E] px-4 py-2.5 text-[12.5px] uppercase tracking-[0.08em] text-[#170C2B] lg:hidden"
        >
          {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          <span aria-hidden="true">Menu</span>
        </button>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <nav
          id="datara-mobile-menu"
          aria-label="DATARA mobile navigation"
          className="flex flex-col px-3 pb-3 pt-1 lg:hidden"
        >
          {DATARA_NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `datara-mono-label block rounded-full px-3.5 py-3 text-sm uppercase tracking-[0.08em] ${
                  isActive ? 'bg-[#E6177C] text-white' : 'text-[#F3E8CF] hover:bg-white/15'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <Link
            to="/datara/partners"
            onClick={() => setMobileOpen(false)}
            className="datara-mono-label mt-1.5 block rounded-full bg-[#FFE02E] px-3.5 py-3 text-center text-sm uppercase tracking-[0.08em] text-[#170C2B]"
          >
            Partner
          </Link>
        </nav>
      )}
    </header>
  );
}
