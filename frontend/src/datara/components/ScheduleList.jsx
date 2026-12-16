import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin } from 'lucide-react';
import EmptyState from './EmptyState';
import StatusBadge from './StatusBadge';

/**
 * Chronological ScheduleList component.
 * Props contract: { groups: [{ dateLabel, items }], isEmpty }
 */
export default function ScheduleList({ groups = [], isEmpty = false }) {
  if (isEmpty || !groups || groups.length === 0) {
    return (
      <EmptyState
        title="Schedule will be announced soon"
        description="Confirmed session timings and venues (Asia/Kolkata) will appear here once published by the organisers."
      />
    );
  }

  return (
    <div className="space-y-10">
      {groups.map((group) => (
        <section key={group.dateLabel} aria-label={group.dateLabel}>
          <div className="mb-4 flex items-center gap-3">
            <span className="inline-block rounded-full bg-[#48116D] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#FAF8F5]">
              {group.dateLabel}
            </span>
            <div className="h-px flex-1 bg-[#48116D]/15" aria-hidden="true" />
          </div>

          <div className="space-y-3">
            {(group.items || []).map((item) => (
              <div
                key={item.id || item.title}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#48116D]/15 bg-white p-5 shadow-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="datara-heading text-lg font-bold text-[#171717] break-words">
                      {item.route ? (
                        <Link
                          to={item.route}
                          className="hover:text-[#D81B81] transition-colors focus:outline-none focus-visible:underline"
                        >
                          {item.title}
                        </Link>
                      ) : (
                        item.title
                      )}
                    </h3>
                    {item.status && <StatusBadge status={item.status} />}
                  </div>
                  {item.description && (
                    <p className="mt-1 text-sm text-[#171717]/75 break-words">{item.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap sm:flex-col sm:items-end gap-2 text-xs font-medium text-[#171717]/70 shrink-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE5F0] px-3 py-1 text-[#48116D]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.startTime || 'TBD'}
                    {item.endTime && item.endTime !== 'TBD' ? ` – ${item.endTime}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#171717]/70">
                    <MapPin className="h-3.5 w-3.5 text-[#D81B81]" aria-hidden="true" />
                    {item.venue || 'TBD'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
