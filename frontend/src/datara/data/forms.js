// Initial form state helpers for ContactForm and SponsorshipForm.
// Follows Forms props contract: { values, errors, status, onChange, onSubmit }

export const INITIAL_CONTACT_VALUES = {
  name: '',
  email: '',
  subject: '',
  message: '',
  website: '', // honeypot field
};

export const INITIAL_SPONSORSHIP_VALUES = {
  name: '',
  organisation: '',
  email: '',
  phone: '',
  message: '',
  website: '', // honeypot field
};
