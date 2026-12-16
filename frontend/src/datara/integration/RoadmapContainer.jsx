import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, RefreshCw } from 'lucide-react';
import { useEvents } from '../hooks/useDataraData';
import { buildRoadmapItems, ROADMAP_MAX_ITEMS } from '../utils/roadmap';
import { StaggerGroup, StaggerItem } from '../components/motion/MotionPrimitives';

const LOADING_PLACEHOLDERS = [0, 1, 2];

/**
 * Dynamic Festival Roadmap list for the DATARA home page.
 * Reads published dated events through `useEvents()` so it stays in sync with `/datara/schedule`.
 */
export default function RoadmapContainer({ maxItems = ROADMAP_MAX_ITEMS }) {
  const { events, status, reload } = useEvents();

  const items = useMemo(
    () => buildRoadmapItems(events, new Date(), maxItems),
    [events, maxItems]
  );

  if (status === 'loading') {
    return (
      <div
        className="space-y-3 border-l border-[#E61C7A]/35 pl-4"
        role="status"
        aria-busy="true"
        aria-label="Loading festival roadmap"
      >
        <span className="sr-only">Loading festival roadmap...</span>
        {LOADING_PLACEHOLDERS.map((slot) => (
          <div
            key={slot}
            className="datara-living-card flex flex-col sm:flex-row sm:items-center overflow-hidden animate-pulse"
          >
            <div className="sm:w-32 shrink-0 border-b sm:border-b-0 sm:border-r border-white/10 bg-[#E61C7A]/15 px-4 py-4">
              <div className="mx-auto h-3 w-16 rounded bg-white/15" />
            </div>
            <div className="flex flex-1 items-center justify-between gap-3 px-4 py-4">
              <div className="h-3.5 w-44 rounded bg-white/15" />
              <div className="hidden md:block h-3 w-28 rounded bg-[#F5E11B]/20" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        role="region"
        aria-label="Festival Roadmap"
        className="border-l border-[#E61C7A]/35 pl-4"
      >
        <div
          role="status"
          className="datara-living-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
        >
          <p className="datara-mono-label text-xs sm:text-sm font-bold uppercase tracking-wide text-white/85">
            Unable to load festival dates right now.
          </p>
          {typeof reload === 'function' && (
            <button
              type="button"
              onClick={reload}
              className="datara-mono-label inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#F5E11B]/50 bg-[#F5E11B]/10 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F5E11B] transition hover:bg-[#F5E11B]/20"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div
        role="region"
        aria-label="Festival Roadmap"
        className="border-l border-[#E61C7A]/35 pl-4"
      >
        <div className="datara-living-card flex items-center gap-3 px-5 py-4">
          <Calendar className="h-4 w-4 shrink-0 text-[#FF7FC2]" aria-hidden="true" />
          <p className="datara-mono-label text-xs sm:text-sm font-bold uppercase tracking-wide text-white/85">
            Schedule will be announced soon
          </p>
        </div>
      </div>
    );
  }

  return (
    <div role="region" aria-label="Festival Roadmap">
      <StaggerGroup className="space-y-3 border-l border-[#E61C7A]/35 pl-4">
      {items.map((item) => {
        const content = (
          <>
            <div className="sm:w-32 shrink-0 border-b sm:border-b-0 sm:border-r border-white/10 bg-[#E61C7A]/20 px-4 py-3 text-center">
              <span className="datara-mono-label text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#FF7FC2]">
                {item.shortDate}
              </span>
            </div>
            <div className="flex flex-1 min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3">
              <span className="datara-mono-label min-w-0 break-words text-sm sm:text-base font-bold uppercase tracking-wide text-white">
                {item.title}
              </span>
              {item.timeLabel && (
                <span className="datara-mono-label max-w-full break-words text-[11px] font-bold uppercase text-[#F5E11B]/90">
                  {item.timeLabel}
                </span>
              )}
            </div>
          </>
        );

        return (
          <StaggerItem key={item.id || item.title}>
            {item.route ? (
              <Link
                to={item.route}
                className="datara-living-card flex flex-col sm:flex-row sm:items-center overflow-hidden no-underline transition hover:border-[#F5E11B]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5E11B]"
              >
                {content}
              </Link>
            ) : (
              <div className="datara-living-card flex flex-col sm:flex-row sm:items-center overflow-hidden">
                {content}
              </div>
            )}
          </StaggerItem>
        );
      })}
      </StaggerGroup>
    </div>
  );
}
