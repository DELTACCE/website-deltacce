import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import StatusBadge from './StatusBadge';

// Rotating admit-one colourways from the Expedition palette.
const TICKET_SKINS = [
  { bg: '#5E1A93', fg: '#FFFFFF', r: '-0.8deg' },
  { bg: '#E6177C', fg: '#FFFFFF', r: '0.9deg' },
  { bg: '#F26D1F', fg: '#170C2B', r: '0.7deg' },
  { bg: '#087A93', fg: '#FFFFFF', r: '-0.9deg' },
];

function skinFor(event) {
  const n = parseInt(String(event.number || '').replace(/\D/g, ''), 10);
  if (Number.isFinite(n) && n > 0) return TICKET_SKINS[(n - 1) % TICKET_SKINS.length];
  const key = String(event.slug || event.title || '');
  let h = 0;
  for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return TICKET_SKINS[h % TICKET_SKINS.length];
}

/**
 * "Admit one" ticket card for DATARA '27 events.
 * A coloured ticket with notches, a dashed perforation and a barcode stub.
 */
export default function EventCard({ event }) {
  if (!event) return null;

  const skin = skinFor(event);
  const numberLabel = String(event.number || '').replace(/\D/g, '').padStart(2, '0').slice(-2) || '★';

  return (
    <article
      data-testid="datara-event-card"
      className="datara-ticket group"
      style={{ '--tk-bg': skin.bg, '--tk-fg': skin.fg, '--tk-r': skin.r }}
    >
      <div className="relative isolate flex min-h-[330px] min-w-0 flex-col overflow-hidden rounded-l-[20px] p-[clamp(20px,2.4vw,32px)]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.16]"
          style={{
            background: 'radial-gradient(circle at 1px 1px, currentColor 1.2px, transparent 1.6px) 0 0 / 9px 9px',
            WebkitMaskImage: 'linear-gradient(115deg, transparent 40%, #000)',
            maskImage: 'linear-gradient(115deg, transparent 40%, #000)',
          }}
        />

        {/* 1. Date / Status Header */}
        <div
          data-testid="datara-event-card-topbar"
          className="datara-mono-label flex shrink-0 flex-wrap items-center justify-between gap-2 text-[11.5px] uppercase tracking-[0.14em]"
        >
          <span className="break-words">
            {event.number ? `${event.number} / ` : ''}
            {event.date || 'TBD'}
          </span>
          <StatusBadge status={event.status || 'Upcoming'} className="shrink-0" />
        </div>

        {/* 2. Title block (poster becomes a framed strip when present) */}
        <div
          data-testid="datara-event-card-hero"
          className={`relative mt-4 flex flex-col overflow-hidden ${
            event.poster ? 'min-h-[150px] rounded-xl border-2 border-current p-4' : 'pt-6'
          }`}
        >
          {event.poster && (
            <>
              <img
                data-testid="datara-event-card-hero-poster"
                src={event.poster}
                alt={event.posterAlt || `${event.title} poster`}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
              />
              <div
                data-testid="datara-event-card-hero-overlay"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#170C2B]/40 via-[#170C2B]/45 to-[#170C2B]/70"
              />
            </>
          )}

          <div data-testid="datara-event-card-hero-content" className="relative z-10 flex flex-1 flex-col">
            {event.category && (
              <span className="datara-mono-label mb-2.5 inline-block w-fit rounded-full border-[1.5px] border-current px-2.5 py-0.5 text-[11px] uppercase tracking-[0.12em]">
                {event.category}
              </span>
            )}
            <h3
              className={`datara-display mt-auto break-words text-[clamp(1.4rem,2.6vw,2.2rem)] font-extrabold leading-none tracking-[-0.05em] ${
                event.poster ? 'text-white drop-shadow-[0_2px_4px_rgba(23,12,43,0.85)]' : ''
              }`}
            >
              {event.title}
            </h3>
            {event.subtitle && (
              <p
                className={`mt-2.5 break-words text-[1.02rem] font-bold leading-snug ${
                  event.poster ? 'text-white drop-shadow-[0_2px_4px_rgba(23,12,43,0.85)]' : ''
                }`}
              >
                {event.subtitle}
              </p>
            )}
          </div>
        </div>

        {/* 3. Description & Metadata */}
        <div data-testid="datara-event-card-body" className="mt-3 flex flex-1 flex-col justify-between gap-4">
          {event.summary && (
            <p className="max-w-[44ch] whitespace-pre-line break-words text-[15px] leading-relaxed opacity-95">
              {event.summary}
            </p>
          )}

          <dl className="grid grid-cols-[repeat(auto-fit,minmax(88px,max-content))] gap-x-6 gap-y-2 border-t-2 border-dashed border-current pt-4">
            <div>
              <dt className="datara-mono-label text-[10.5px] uppercase tracking-[0.14em] opacity-70">Date</dt>
              <dd className="datara-mono-label mt-0.5 break-words text-[13px] uppercase">{event.date || 'TBD'}</dd>
            </div>
            {event.time && (
              <div>
                <dt className="datara-mono-label text-[10.5px] uppercase tracking-[0.14em] opacity-70">Time</dt>
                <dd className="datara-mono-label mt-0.5 break-words text-[13px] uppercase">{event.time}</dd>
              </div>
            )}
            {event.venue && (
              <div>
                <dt className="datara-mono-label text-[10.5px] uppercase tracking-[0.14em] opacity-70">Gate</dt>
                <dd className="datara-mono-label mt-0.5 break-words text-[13px] uppercase">{event.venue}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* 4. View Details Footer */}
        <div data-testid="datara-event-card-footer" className="mt-5 flex shrink-0 items-center">
          <Link
            to={event.route || `/datara/events/${event.slug}`}
            className="datara-mono-label inline-flex items-center gap-1.5 rounded-full border-2 border-current px-4 py-2 text-[12.5px] uppercase tracking-[0.1em] transition-colors hover:bg-[#FFE02E] hover:text-[#170C2B] hover:border-[#170C2B]"
          >
            View Details
            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="datara-ticket-stub" aria-hidden="true">
        <span className="no">{numberLabel}</span>
        <span className="vt">Admit one</span>
        <div className="datara-barcode" />
      </div>
    </article>
  );
}
