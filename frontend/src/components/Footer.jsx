import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Linkedin, Mail, MapPin } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-indigo/90 dark:bg-[#071936] text-paper pt-16 pb-8 px-6 border-t border-teal/30 transition-colors duration-300">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 lg:gap-12 mb-12">
        {/* Brand narrative block */}
        <div className="md:col-span-2 flex flex-col justify-between">
          <div>
            <Link to="/" className="text-2xl font-bold font-heading text-paper flex items-center gap-2 mb-4 select-none">
              <span className="text-3xl text-signal font-extrabold">δ</span> DELTA
            </Link>
            <p className="font-body text-sm max-w-sm leading-relaxed text-paper/80">
              Data Oriented Thinkers' Association. Linking academic discovery with technological innovation in Data Science, AI, and emerging computer fields at Christ College of Engineering.
            </p>
          </div>
          <div className="flex gap-4 mt-6">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-paper/60 hover:text-signal transition-colors duration-300"
              aria-label="Instagram"
            >
              <Instagram strokeWidth={1.5} className="w-5 h-5" />
            </a>
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-paper/60 hover:text-signal transition-colors duration-300"
              aria-label="LinkedIn"
            >
              <Linkedin strokeWidth={1.5} className="w-5 h-5" />
            </a>
            <a
              href="mailto:delta@cce.edu.in"
              className="text-paper/60 hover:text-signal transition-colors duration-300"
              aria-label="Email"
            >
              <Mail strokeWidth={1.5} className="w-5 h-5" />
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="font-heading text-sm text-paper tracking-wider uppercase mb-6">Quick Links</h4>
          <ul className="space-y-3 font-body text-sm">
            <li>
              <Link to="/datara" className="hover:text-signal transition-colors duration-300 text-paper/80 font-semibold">
                DATARA ’27
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-signal transition-colors duration-300 text-paper/80">
                About DELTA
              </Link>
            </li>
            <li>
              <Link to="/committee" className="hover:text-signal transition-colors duration-300 text-paper/80">
                Executive Committee
              </Link>
            </li>
            <li>
              <Link to="/brand" className="hover:text-signal transition-colors duration-300 text-paper/80">
                Brand Identity
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-signal transition-colors duration-300 text-paper/80">
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        {/* Address and Contact info */}
        <div>
          <h4 className="font-heading text-sm text-paper tracking-wider uppercase mb-6">Contact</h4>
          <ul className="space-y-4 font-body text-sm">
            <li className="flex items-start gap-3">
              <MapPin strokeWidth={1.5} className="w-5 h-5 text-signal shrink-0 mt-0.5" />
              <span className="text-paper/80">
                Christ College of Engineering,
                <br />
                Irinjalakuda, Thrissur,
                <br />
                Kerala — 680125
              </span>
            </li>
            <li className="flex items-center gap-3">
              <Mail strokeWidth={1.5} className="w-5 h-5 text-signal shrink-0" />
              <a href="mailto:delta@cce.edu.in" className="hover:text-signal transition-colors duration-300 text-paper/80">
                delta@cce.edu.in
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Footer Bottom */}
      <div className="max-w-7xl mx-auto pt-8 border-t border-paper/15 flex flex-col md:flex-row justify-between items-center gap-4 text-xs">
        <p className="font-heading text-paper/60">
          © 2026 DELTA — "Connecting the dots, driving the change."
        </p>
      </div>
    </footer>
  );
}
