import React from 'react';
import { CalendarClock } from 'lucide-react';

/**
 * Reusable empty state for unconfirmed or not-yet-published sections.
 */
export default function EmptyState({
  title = 'Coming Soon',
  description = 'Details will be published here once confirmed by the organisers.',
  icon: Icon = CalendarClock,
  action = null,
}) {
  return (
    <div className="datara-status-card rounded-2xl border border-dashed border-[#48116D]/25 bg-[#EAE5F0]/45 px-6 py-12 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#48116D]/10 text-[#48116D]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="datara-heading text-lg font-bold text-[#171717]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#171717]/70">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
