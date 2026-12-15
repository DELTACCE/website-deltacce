import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

const DATARA_NAV_LINKS = [
  { label: 'Home', to: '/datara', end: true },
  { label: 'About', to: '/datara/about' },
  { label: 'Events', to: '/datara/events' },
  { label: 'Schedule', to: '/datara/schedule' },
  { label: 'Team', to: '/datara/team' },
  { label: 'Contact', to: '/datara/contact' },
];

/**
 * Independent DATARA '27 Navigation Bar.
 * Styled directly from the official DATARA '27 brochure palette.
 */
export default function DataraNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-[#14091E] bg-[#5B1E84] text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 py-3">
        {/* Brochure-inspired DATARA '27 Brand Mark */}
        <Link
          to="/datara"
          onClick={() => setMobileOpen(false)}
          className="group flex items-center gap-3"
        >
          <span className="inline-flex items-center justify-center border-2 border-[#14091E] bg-[#F5E11B] px-2.5 py-1 text-xs font-extrabold tracking-wider text-[#14091E] shadow-[3px_3px_0_#14091E] transition-transform group-hover:-translate-y-0.5">
            D’27
          </span>
          <div className="leading-none">
            <span className="datara-display block text-lg sm:text-xl font-extrabold tracking-tight text-white">
              DATARA <span className="text-[#F5E11B]">’27</span>
            </span>
            <span className="datara-mono-label hidden sm:block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F5E11B]/90">
              Data Science Fest
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="DATARA navigation" className="hidden lg:flex items-center gap-1.5">
          {DATARA_NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `datara-mono-label px-3 py-1.5 text-sm font-bold uppercase tracking-wide transition-colors border-2 ${
                  isActive
                    ? 'border-[#14091E] bg-[#E61C7A] text-white shadow-[3px_3px_0_#14091E]'
                    : 'border-transparent text-white/90 hover:border-[#F5E11B]/50 hover:text-[#F5E11B]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="datara-mobile-menu"
          aria-label={mobileOpen ? 'Close DATARA menu' : 'Open DATARA menu'}
          className="inline-flex lg:hidden items-center justify-center border-2 border-[#14091E] bg-[#F5E11B] p-2 text-[#14091E] shadow-[3px_3px_0_#14091E]"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <nav
          id="datara-mobile-menu"
          aria-label="DATARA mobile navigation"
          className="lg:hidden border-t-[3px] border-[#14091E] bg-[#3D105E] px-4 py-4 space-y-2"
        >
          {DATARA_NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `datara-mono-label block px-3.5 py-2.5 text-sm font-bold uppercase tracking-wide border-2 ${
                  isActive
                    ? 'border-[#14091E] bg-[#E61C7A] text-white shadow-[3px_3px_0_#14091E]'
                    : 'border-white/15 bg-white/5 text-white hover:border-[#F5E11B] hover:text-[#F5E11B]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
