import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Calendar, Clock, MapPin } from 'lucide-react';
import StatusBadge from './StatusBadge';

/**
 * Brochure-styled Flagship EventCard for DATARA '27.
 * Inspired by the numbered magenta/violet event blocks on Page 2 of the brochure.
 */
export default function EventCard({ event }) {
  if (!event) return null;

  return (
    <article
      data-testid="datara-event-card"
      className="datara-card group flex flex-col overflow-hidden bg-white"
    >
      {/* 1. Date / Status Header */}
      <div
        data-testid="datara-event-card-topbar"
        className="flex min-h-[60px] shrink-0 items-center justify-between gap-2 border-b-2 border-[#14091E] bg-[#5B1E84] px-5 py-2.5 text-white"
      >
        <span className="datara-mono-label text-xs font-extrabold uppercase leading-snug tracking-[0.16em] text-[#F5E11B] break-words">
          {event.number ? `${event.number} / ` : ''}
          {event.date || 'TBD'}
        </span>
        <StatusBadge status={event.status || 'Upcoming'} className="shrink-0" />
      </div>

      {/* 2. Brochure hero with blurred poster background or violet pattern */}
      <div
        data-testid="datara-event-card-hero"
        className={`relative flex min-h-[212px] shrink-0 flex-col overflow-hidden border-b-2 border-[#14091E] px-5 py-5 ${
          event.poster ? 'bg-[#3D105E]' : 'datara-bg-violet'
        }`}
      >
        {event.poster && (
          <>
            <img
              data-testid="datara-event-card-hero-poster"
              src={event.poster}
              alt={event.posterAlt || `${event.title} poster`}
              className="pointer-events-none absolute inset-0 h-full w-full scale-[1.02] object-cover object-center blur-[0.75px] transition-transform duration-300 group-hover:scale-105"
            />
            <div
              data-testid="datara-event-card-hero-overlay"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[#3D105E]/40 bg-gradient-to-b from-[#3D105E]/35 via-[#2D0A47]/42 to-[#14091E]/50"
            />
          </>
        )}

        <div
          data-testid="datara-event-card-hero-content"
          className="relative z-10 flex flex-1 flex-col text-white"
        >
          <div className="mb-2.5 min-h-[26px]">
            {event.category && (
              <span className="datara-mono-label inline-block bg-[#E61C7A] border border-[#14091E] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
                {event.category}
              </span>
            )}
          </div>
          <h3 className="datara-display text-2xl font-extrabold text-white leading-tight break-words drop-shadow-[0_2px_4px_rgba(20,9,30,0.85)]">
            {event.title}
          </h3>
          {event.subtitle && (
            <p className="mt-auto pt-3 text-xs font-bold uppercase leading-snug tracking-wider text-white/95 break-words drop-shadow-[0_2px_4px_rgba(20,9,30,0.85)]">
              {event.subtitle}
            </p>
          )}
        </div>
      </div>

      {/* 3. White Description & Metadata Section */}
      <div
        data-testid="datara-event-card-body"
        className="flex flex-1 flex-col justify-between gap-4 p-5 sm:p-6"
      >
        <div>
          {event.summary && (
            <p className="text-sm leading-relaxed text-[#14091E]/85 whitespace-pre-line break-words">
              {event.summary}
            </p>
          )}
        </div>

        <dl className="space-y-2 text-xs font-semibold text-[#574864]">
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-3.5 w-3.5 text-[#E61C7A] shrink-0" aria-hidden="true" />
            <dt className="sr-only">Date</dt>
            <dd className="leading-snug break-words">{event.date || 'TBD'}</dd>
          </div>
          {event.time && (
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-3.5 w-3.5 text-[#E61C7A] shrink-0" aria-hidden="true" />
              <dt className="sr-only">Time</dt>
              <dd className="leading-snug break-words">{event.time}</dd>
            </div>
          )}
          {event.venue && (
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 text-[#E61C7A] shrink-0" aria-hidden="true" />
              <dt className="sr-only">Venue</dt>
              <dd className="leading-snug break-words">{event.venue}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* 4. View Details Footer */}
      <div
        data-testid="datara-event-card-footer"
        className="mt-auto flex min-h-[54px] shrink-0 items-center justify-between border-t-2 border-[#14091E]/10 px-5 py-3.5 sm:px-6"
      >
        <Link
          to={event.route || `/datara/events/${event.slug}`}
          className="datara-mono-label inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#5B1E84] hover:text-[#E61C7A] transition-colors"
        >
          View Details
          <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
