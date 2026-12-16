// Validation for the DATARA contact and sponsorship enquiry forms.
//
// Field names match Person 1's form components (ContactForm, SponsorshipForm).
// Person 2's enquiry columns are still unconfirmed, so the names may change.
// Each validator returns cleaned values: submit `result.values`, never raw input.

export const LIMITS = Object.freeze({
  name: { min: 2, max: 100 },
  organisation: { min: 2, max: 150 },
  subject: { min: 3, max: 150 },
  email: { max: 254 },
  phone: { minDigits: 7, maxDigits: 15, max: 25 },
  message: { min: 10, max: 2000 },
});

/**
 * Name of the hidden anti-bot field. Real users never see or fill it.
 * Matches the hidden input named "website" in Person 1's forms.
 */
export const HONEYPOT_FIELD = 'website';

// Single-line fields: drop every control character, including newlines.
// Messages keep \n and \t but lose all other control characters.
/* eslint-disable no-control-regex */
const CONTROL_ALL = /[\u0000-\u001F\u007F]/g;
const CONTROL_EXCEPT_NEWLINE_TAB = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
/* eslint-enable no-control-regex */

export function cleanLine(value) {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_ALL, ' ').replace(/\s+/g, ' ').trim();
}

export function cleanMessage(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_EXCEPT_NEWLINE_TAB, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function isValidEmail(value) {
  if (typeof value !== 'string' || value.length > LIMITS.email.max) return false;
  const [local] = value.split('@');
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || value.includes('..')) {
    return false;
  }
  return EMAIL_RE.test(value);
}

const PHONE_CHARS_RE = /^\+?[0-9 ()\-.]+$/;

export function isValidPhone(value) {
  if (typeof value !== 'string' || value.length > LIMITS.phone.max || !PHONE_CHARS_RE.test(value)) return false;
  const digits = value.replace(/\D/g, '').length;
  return digits >= LIMITS.phone.minDigits && digits <= LIMITS.phone.maxDigits;
}

function checkLength(errors, field, label, value, { min = 1, max }) {
  if (!value) {
    errors[field] = `${label} is required.`;
  } else if (value.length < min) {
    errors[field] = `${label} must be at least ${min} characters.`;
  } else if (value.length > max) {
    errors[field] = `${label} must be ${max} characters or fewer.`;
  }
}

function checkEmail(errors, value) {
  if (!value) errors.email = 'Email is required.';
  else if (!isValidEmail(value)) errors.email = 'Enter a valid email address.';
}

function finish(errors, values) {
  return { valid: Object.keys(errors).length === 0, errors, values };
}

/** Contact form: name, email, subject, message. */
export function validateContact(input) {
  const src = input && typeof input === 'object' ? input : {};
  const values = {
    name: cleanLine(src.name),
    email: cleanLine(src.email),
    subject: cleanLine(src.subject),
    message: cleanMessage(src.message),
  };
  const errors = {};
  checkLength(errors, 'name', 'Name', values.name, LIMITS.name);
  checkEmail(errors, values.email);
  checkLength(errors, 'subject', 'Subject', values.subject, LIMITS.subject);
  checkLength(errors, 'message', 'Message', values.message, LIMITS.message);
  return finish(errors, values);
}

/** Sponsorship enquiry: name, organisation, email, phone (optional), message. */
export function validateSponsorship(input) {
  const src = input && typeof input === 'object' ? input : {};
  const values = {
    name: cleanLine(src.name),
    organisation: cleanLine(src.organisation),
    email: cleanLine(src.email),
    phone: cleanLine(src.phone),
    message: cleanMessage(src.message),
  };
  const errors = {};
  checkLength(errors, 'name', 'Contact name', values.name, LIMITS.name);
  checkLength(errors, 'organisation', 'Organisation', values.organisation, LIMITS.organisation);
  checkEmail(errors, values.email);
  if (values.phone && !isValidPhone(values.phone)) {
    errors.phone = 'Enter a valid phone number, or leave it blank.';
  }
  checkLength(errors, 'message', 'Message', values.message, LIMITS.message);
  return finish(errors, values);
}
