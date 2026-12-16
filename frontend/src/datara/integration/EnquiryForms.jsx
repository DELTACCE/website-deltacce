import React from 'react';
import ContactForm from '../components/ContactForm';
import SponsorshipForm from '../components/SponsorshipForm';
import { INITIAL_CONTACT_VALUES, INITIAL_SPONSORSHIP_VALUES } from '../data/forms';
import { useEnquiryForm } from '../hooks/useEnquiryForm';

// Person 1's forms show banners for 'pending_backend' and 'error' only. They
// show nothing on 'success', and cannot show the spam-guard sentence. These
// wrappers add both, outside their components, so their files stay untouched.

function Feedback({ status, message, successText }) {
  return (
    <>
      {status === 'success' ? (
        <p role="status" className="mt-4 rounded-xl border border-green-700/30 bg-green-50 px-4 py-3 text-sm font-medium text-green-900">
          {successText}
        </p>
      ) : null}
      {status === 'error' && message ? (
        <p role="alert" className="mt-4 text-sm font-medium text-[#D81B81]">
          {message}
        </p>
      ) : null}
    </>
  );
}

/** General enquiry form with validation, spam guard and honest status. */
export function ContactFormContainer() {
  const form = useEnquiryForm('contact', INITIAL_CONTACT_VALUES);
  return (
    <>
      <ContactForm
        values={form.values}
        errors={form.errors}
        status={form.status}
        onChange={form.onChange}
        onSubmit={form.onSubmit}
      />
      <Feedback status={form.status} message={form.message} successText="Thank you. Your message has been sent." />
    </>
  );
}

/** Sponsorship enquiry form. */
export function SponsorshipFormContainer() {
  const form = useEnquiryForm('sponsorship', INITIAL_SPONSORSHIP_VALUES);
  return (
    <>
      <SponsorshipForm
        values={form.values}
        errors={form.errors}
        status={form.status}
        onChange={form.onChange}
        onSubmit={form.onSubmit}
      />
      <Feedback status={form.status} message={form.message} successText="Thank you. Your enquiry has been sent." />
    </>
  );
}
