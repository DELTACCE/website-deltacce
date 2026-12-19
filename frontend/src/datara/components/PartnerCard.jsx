import React from 'react';
import { ExternalLink } from 'lucide-react';

/**
 * Reusable PartnerCard for approved sponsors and partners.
 */
export default function PartnerCard({ partner }) {
  if (!partner) return null;

  return (
    <div className="flex flex-col items-center justify-between rounded-2xl border border-[#5E1A93]/15 bg-white p-6 text-center shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#5E1A93]/35">
      {partner.logoUrl ? (
        <div className="mb-4 flex h-20 w-full items-center justify-center">
          <img
            src={partner.logoUrl}
            alt={`${partner.name} logo`}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      ) : (
        <div className="mb-4 flex h-20 w-full items-center justify-center rounded-xl bg-[#E9DAB4] px-4">
          <span className="datara-heading text-sm font-bold text-[#5E1A93]">{partner.name}</span>
        </div>
      )}

      <div>
        <h3 className="datara-heading text-base font-bold text-[#170C2B]">{partner.name}</h3>
        {partner.category && (
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#E6177C]">
            {partner.category}
          </p>
        )}
      </div>

      {partner.websiteUrl && (
        <a
          href={partner.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#5E1A93] hover:text-[#E6177C]"
        >
          Visit Website
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
