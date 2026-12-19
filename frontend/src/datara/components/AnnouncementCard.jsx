import React from 'react';
import { Pin } from 'lucide-react';
import StatusBadge from './StatusBadge';

/**
 * Reusable AnnouncementCard.
 */
export default function AnnouncementCard({ item }) {
  if (!item) return null;

  return (
    <article
      className={`rounded-2xl border p-5 transition-all duration-200 ${
        item.pinned
          ? 'border-[#E6177C]/40 bg-[#E9DAB4]/55 shadow-sm'
          : 'border-[#5E1A93]/15 bg-white hover:border-[#5E1A93]/30'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          {item.pinned && <StatusBadge status="Pinned" />}
          {item.category && (
            <span className="rounded-full bg-[#5E1A93]/10 px-2.5 py-0.5 text-xs font-semibold text-[#5E1A93]">
              {item.category}
            </span>
          )}
        </div>
        {item.publishedAt && (
          <time dateTime={item.publishedAt} className="text-xs font-medium text-[#170C2B]/60">
            {item.publishedAt}
          </time>
        )}
      </div>

      <h3 className="datara-heading text-lg font-bold text-[#170C2B] flex items-center gap-2">
        {item.pinned && <Pin className="h-4 w-4 text-[#E6177C] shrink-0" aria-hidden="true" />}
        {item.title}
      </h3>

      {item.summary && (
        <p className="mt-2 text-sm leading-relaxed text-[#170C2B]/75">{item.summary}</p>
      )}
    </article>
  );
}
