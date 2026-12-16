import React from 'react';
import { ExternalLink } from 'lucide-react';

/**
 * Reusable PartnerCard for approved sponsors and partners.
 */
export default function PartnerCard({ partner }) {
  if (!partner) return null;

  return (
    <div className="flex flex-col items-center justify-between rounded-2xl border border-[#48116D]/15 bg-white p-6 text-center shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#48116D]/35">
      {partner.logoUrl ? (
        <div className="mb-4 flex h-20 w-full items-center justify-center">
          <img
            src={partner.logoUrl}
            alt={`${partner.name} logo`}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      ) : (
        <div className="mb-4 flex h-20 w-full items-center justify-center rounded-xl bg-[#EAE5F0] px-4">
          <span className="datara-heading text-sm font-bold text-[#48116D]">{partner.name}</span>
        </div>
      )}

      <div>
        <h3 className="datara-heading text-base font-bold text-[#171717]">{partner.name}</h3>
        {partner.category && (
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#D81B81]">
            {partner.category}
          </p>
        )}
      </div>

      {partner.websiteUrl && (
        <a
          href={partner.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#48116D] hover:text-[#D81B81]"
        >
          Visit Website
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
