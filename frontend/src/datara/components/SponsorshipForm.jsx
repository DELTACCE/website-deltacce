import React from 'react';
import PrimaryButton from './PrimaryButton';

/**
 * SponsorshipForm component.
 * Props contract: { values, errors, status, onChange, onSubmit }
 */
export default function SponsorshipForm({
  values = {},
  errors = {},
  status = 'idle',
  onChange,
  onSubmit,
}) {
  const isSubmitting = status === 'submitting' || status === 'loading';

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {/* Hidden honeypot field for spam protection */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="sponsor-website">Website</label>
        <input
          id="sponsor-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website || ''}
          onChange={onChange}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="sponsor-name" className="block text-sm font-semibold text-[#170C2B] mb-1.5">
            Contact Name <span className="text-[#E6177C]">*</span>
          </label>
          <input
            id="sponsor-name"
            name="name"
            type="text"
            required
            value={values.name || ''}
            onChange={onChange}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'sponsor-name-error' : undefined}
            className="w-full rounded-xl border border-[#5E1A93]/25 bg-white px-4 py-2.5 text-sm text-[#170C2B]"
            placeholder="Your name"
          />
          {errors.name && (
            <p id="sponsor-name-error" role="alert" className="mt-1 text-xs font-medium text-[#E6177C]">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="sponsor-org" className="block text-sm font-semibold text-[#170C2B] mb-1.5">
            Organisation / Company <span className="text-[#E6177C]">*</span>
          </label>
          <input
            id="sponsor-org"
            name="organisation"
            type="text"
            required
            value={values.organisation || ''}
            onChange={onChange}
            aria-invalid={Boolean(errors.organisation)}
            aria-describedby={errors.organisation ? 'sponsor-org-error' : undefined}
            className="w-full rounded-xl border border-[#5E1A93]/25 bg-white px-4 py-2.5 text-sm text-[#170C2B]"
            placeholder="Organisation name"
          />
          {errors.organisation && (
            <p id="sponsor-org-error" role="alert" className="mt-1 text-xs font-medium text-[#E6177C]">
              {errors.organisation}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="sponsor-email" className="block text-sm font-semibold text-[#170C2B] mb-1.5">
            Email Address <span className="text-[#E6177C]">*</span>
          </label>
          <input
            id="sponsor-email"
            name="email"
            type="email"
            required
            value={values.email || ''}
            onChange={onChange}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'sponsor-email-error' : undefined}
            className="w-full rounded-xl border border-[#5E1A93]/25 bg-white px-4 py-2.5 text-sm text-[#170C2B]"
            placeholder="partner@company.com"
          />
          {errors.email && (
            <p id="sponsor-email-error" role="alert" className="mt-1 text-xs font-medium text-[#E6177C]">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="sponsor-phone" className="block text-sm font-semibold text-[#170C2B] mb-1.5">
            Phone Number
          </label>
          <input
            id="sponsor-phone"
            name="phone"
            type="tel"
            value={values.phone || ''}
            onChange={onChange}
            className="w-full rounded-xl border border-[#5E1A93]/25 bg-white px-4 py-2.5 text-sm text-[#170C2B]"
            placeholder="+91 ..."
          />
        </div>
      </div>

      <div>
        <label htmlFor="sponsor-message" className="block text-sm font-semibold text-[#170C2B] mb-1.5">
          Partnership Interest <span className="text-[#E6177C]">*</span>
        </label>
        <textarea
          id="sponsor-message"
          name="message"
          rows={4}
          required
          value={values.message || ''}
          onChange={onChange}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'sponsor-message-error' : undefined}
          className="w-full rounded-xl border border-[#5E1A93]/25 bg-white px-4 py-2.5 text-sm text-[#170C2B]"
          placeholder="Tell us about sponsorship, collaboration, or institutional partnership interest..."
        />
        {errors.message && (
          <p id="sponsor-message-error" role="alert" className="mt-1 text-xs font-medium text-[#E6177C]">
            {errors.message}
          </p>
        )}
      </div>

      {status === 'pending_backend' && (
        <div role="status" className="rounded-xl bg-[#FFE02E]/30 border border-[#170C2B]/25 px-4 py-3 text-sm font-medium text-[#170C2B]">
          Backend integration is pending - this form is not yet connected to a server. Please send your sponsorship enquiry to{' '}
          <a href="mailto:delta@cce.edu.in" className="font-bold underline">
            delta@cce.edu.in
          </a>
          .
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="rounded-xl bg-[#E6177C]/10 border border-[#E6177C]/30 px-4 py-3 text-sm font-medium text-[#E6177C]">
          Unable to submit your sponsorship enquiry right now. Please try again.
        </div>
      )}

      <PrimaryButton type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Submitting...' : 'Submit Sponsorship Enquiry'}
      </PrimaryButton>
    </form>
  );
}
