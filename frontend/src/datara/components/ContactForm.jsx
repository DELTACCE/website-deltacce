import React from 'react';
import PrimaryButton from './PrimaryButton';

/**
 * ContactForm component.
 * Props contract: { values, errors, status, onChange, onSubmit }
 */
export default function ContactForm({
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
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website || ''}
          onChange={onChange}
        />
      </div>

      <div>
        <label htmlFor="contact-name" className="block text-sm font-semibold text-[#171717] mb-1.5">
          Full Name <span className="text-[#D81B81]">*</span>
        </label>
        <input
          id="contact-name"
          name="name"
          type="text"
          required
          value={values.name || ''}
          onChange={onChange}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'contact-name-error' : undefined}
          className="w-full rounded-xl border border-[#48116D]/25 bg-white px-4 py-2.5 text-sm text-[#171717] focus:border-[#48116D]"
          placeholder="Your name"
        />
        {errors.name && (
          <p id="contact-name-error" role="alert" className="mt-1 text-xs font-medium text-[#D81B81]">
            {errors.name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="contact-email" className="block text-sm font-semibold text-[#171717] mb-1.5">
          Email Address <span className="text-[#D81B81]">*</span>
        </label>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          value={values.email || ''}
          onChange={onChange}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'contact-email-error' : undefined}
          className="w-full rounded-xl border border-[#48116D]/25 bg-white px-4 py-2.5 text-sm text-[#171717] focus:border-[#48116D]"
          placeholder="you@example.com"
        />
        {errors.email && (
          <p id="contact-email-error" role="alert" className="mt-1 text-xs font-medium text-[#D81B81]">
            {errors.email}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="contact-subject" className="block text-sm font-semibold text-[#171717] mb-1.5">
          Subject <span className="text-[#D81B81]">*</span>
        </label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          required
          value={values.subject || ''}
          onChange={onChange}
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
          className="w-full rounded-xl border border-[#48116D]/25 bg-white px-4 py-2.5 text-sm text-[#171717] focus:border-[#48116D]"
          placeholder="General enquiry / Event question"
        />
        {errors.subject && (
          <p id="contact-subject-error" role="alert" className="mt-1 text-xs font-medium text-[#D81B81]">
            {errors.subject}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-sm font-semibold text-[#171717] mb-1.5">
          Message <span className="text-[#D81B81]">*</span>
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={4}
          required
          value={values.message || ''}
          onChange={onChange}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'contact-message-error' : undefined}
          className="w-full rounded-xl border border-[#48116D]/25 bg-white px-4 py-2.5 text-sm text-[#171717] focus:border-[#48116D]"
          placeholder="How can we help?"
        />
        {errors.message && (
          <p id="contact-message-error" role="alert" className="mt-1 text-xs font-medium text-[#D81B81]">
            {errors.message}
          </p>
        )}
      </div>

      {status === 'pending_backend' && (
        <div role="status" className="rounded-xl bg-[#F5E11B]/30 border border-[#14091E]/25 px-4 py-3 text-sm font-medium text-[#14091E]">
          Backend integration is pending — this form is not yet connected to a server. Please send your enquiry to{' '}
          <a href="mailto:delta@cce.edu.in" className="font-bold underline">
            delta@cce.edu.in
          </a>
          .
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="rounded-xl bg-[#D81B81]/10 border border-[#D81B81]/30 px-4 py-3 text-sm font-medium text-[#D81B81]">
          Unable to submit your enquiry right now. Please try again.
        </div>
      )}

      <PrimaryButton type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Sending...' : 'Send Enquiry'}
      </PrimaryButton>
    </form>
  );
}
