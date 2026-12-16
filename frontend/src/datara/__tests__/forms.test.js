import {
  HONEYPOT_FIELD,
  cleanLine,
  cleanMessage,
  isValidEmail,
  isValidPhone,
  validateContact,
  validateSponsorship,
} from '../forms/validation';
import {
  COOLDOWN_MS,
  MIN_FILL_MS,
  blockedMessage,
  createSubmitMemory,
  evaluateSubmission,
  isHoneypotTripped,
} from '../forms/spamGuard';

describe('cleaning', () => {
  test('cleanLine strips control characters and collapses whitespace', () => {
    expect(cleanLine('  Jane \r\n Doe\t ')).toBe('Jane Doe');
    expect(cleanLine('a\u0000b')).toBe('a b');
    expect(cleanLine(42)).toBe('');
    expect(cleanLine(null)).toBe('');
  });

  test('cleanMessage keeps paragraphs but limits blank lines and drops control chars', () => {
    expect(cleanMessage('Hi\r\n\r\n\r\n\r\nThere\u0007!')).toBe('Hi\n\nThere!');
    expect(cleanMessage(undefined)).toBe('');
  });
});

describe('isValidEmail', () => {
  test.each(['a@b.co', 'first.last+tag@sub.example.com', "o'neil@example.org"])('accepts %s', (v) => {
    expect(isValidEmail(v)).toBe(true);
  });

  test.each([
    '', 'plain', 'a@b', '@b.co', 'a@.co', 'a@b..co', '.a@b.co', 'a.@b.co', 'a b@c.co',
    'a@b.co\nBcc: x@y.co', 'a@-b.co', `${'x'.repeat(65)}@b.co`, `a@${'b'.repeat(250)}.co`, null, 5,
  ])('rejects %p', (v) => {
    expect(isValidEmail(v)).toBe(false);
  });
});

describe('isValidPhone', () => {
  test.each(['+91 98765 43210', '(0487) 123-4567', '9876543210'])('accepts %s', (v) => {
    expect(isValidPhone(v)).toBe(true);
  });
  test.each(['123', 'abcdefghij', '+91 98765 43210 99999 1', '12345678901234567890', '98765<script>'])('rejects %s', (v) => {
    expect(isValidPhone(v)).toBe(false);
  });
});

describe('validateContact', () => {
  const good = {
    name: 'Test User',
    email: 'test@example.com',
    subject: 'General enquiry',
    message: 'This is a long enough message.',
  };

  test('valid input passes and returns cleaned values', () => {
    const r = validateContact({ ...good, name: '  Test   User ' });
    expect(r.valid).toBe(true);
    expect(r.errors).toEqual({});
    expect(r.values.name).toBe('Test User');
  });

  test('reports every problem at once', () => {
    const r = validateContact({ name: '', email: 'nope', subject: '', message: 'short' });
    expect(r.valid).toBe(false);
    expect(Object.keys(r.errors).sort()).toEqual(['email', 'message', 'name', 'subject']);
    expect(r.errors.subject).toBe('Subject is required.');
    expect(r.errors.name).toBe('Name is required.');
    expect(r.errors.email).toBe('Enter a valid email address.');
    expect(r.errors.message).toMatch(/at least 10/);
  });

  test('enforces maximum lengths', () => {
    expect(validateContact({ ...good, name: 'x'.repeat(101) }).errors.name).toMatch(/100 characters or fewer/);
    expect(validateContact({ ...good, subject: 'x'.repeat(151) }).errors.subject).toMatch(/150 characters or fewer/);
    expect(validateContact({ ...good, message: 'x'.repeat(2001) }).errors.message).toMatch(/2000 characters or fewer/);
  });

  test('header injection attempts are flattened to one line', () => {
    const r = validateContact({ ...good, name: 'Eve\r\nBcc: victim@example.com' });
    expect(r.values.name).toBe('Eve Bcc: victim@example.com');
    expect(validateContact({ ...good, email: 'a@b.co\r\nBcc: x@y.co' }).valid).toBe(false);
  });

  test('non-object or missing input is handled', () => {
    expect(validateContact(null).valid).toBe(false);
    expect(validateContact(undefined).valid).toBe(false);
    expect(validateContact('x').valid).toBe(false);
  });

  test('whitespace-only message is treated as empty', () => {
    expect(validateContact({ ...good, message: '   \n  ' }).errors.message).toBe('Message is required.');
  });
});

describe('validateSponsorship', () => {
  const good = {
    name: 'Test Person',
    organisation: 'Test Org',
    email: 'test@example.com',
    phone: '',
    message: 'We would like to know about sponsorship.',
  };

  test('phone is optional', () => {
    expect(validateSponsorship(good).valid).toBe(true);
    expect(validateSponsorship({ ...good, phone: '+91 98765 43210' }).valid).toBe(true);
  });

  test('a provided phone must be valid', () => {
    expect(validateSponsorship({ ...good, phone: '12' }).errors.phone).toMatch(/valid phone/);
  });

  test('requires organisation, contact name, email and message', () => {
    const r = validateSponsorship({});
    expect(Object.keys(r.errors).sort()).toEqual(['email', 'message', 'name', 'organisation']);
  });
});

describe('spam guard', () => {
  const NOW = 1_000_000;

  test('honeypot field name matches the hidden input in Person 1 forms', () => {
    expect(HONEYPOT_FIELD).toBe('website');
  });

  test('honeypot', () => {
    expect(isHoneypotTripped({ [HONEYPOT_FIELD]: '' })).toBe(false);
    expect(isHoneypotTripped({ [HONEYPOT_FIELD]: '   ' })).toBe(false);
    expect(isHoneypotTripped({})).toBe(false);
    expect(isHoneypotTripped(undefined)).toBe(false);
    expect(isHoneypotTripped({ [HONEYPOT_FIELD]: 'http://spam.example' })).toBe(true);
    expect(isHoneypotTripped({ [HONEYPOT_FIELD]: true })).toBe(true);
  });

  test('a filled honeypot is blocked silently', () => {
    const r = evaluateSubmission({ values: { [HONEYPOT_FIELD]: 'x' }, startedAt: NOW - 60000, now: NOW });
    expect(r).toMatchObject({ allowed: false, reason: 'honeypot', silent: true });
  });

  test('submitting faster than the minimum fill time is blocked', () => {
    const r = evaluateSubmission({ values: {}, startedAt: NOW - (MIN_FILL_MS - 1), now: NOW });
    expect(r).toMatchObject({ allowed: false, reason: 'too-fast', silent: false });
    expect(r.retryInMs).toBe(1);
    expect(evaluateSubmission({ values: {}, startedAt: NOW - MIN_FILL_MS, now: NOW }).allowed).toBe(true);
  });

  test('cooldown after a recent submit', () => {
    const r = evaluateSubmission({ values: {}, startedAt: NOW - 10000, now: NOW, lastSubmittedAt: NOW - 1000 });
    expect(r).toMatchObject({ allowed: false, reason: 'cooldown' });
    expect(r.retryInMs).toBe(COOLDOWN_MS - 1000);
    expect(
      evaluateSubmission({ values: {}, startedAt: NOW - 10000, now: NOW, lastSubmittedAt: NOW - COOLDOWN_MS }).allowed
    ).toBe(true);
  });

  test('a last-submit time in the future (clock change) does not block', () => {
    expect(evaluateSubmission({ values: {}, startedAt: NOW - 10000, now: NOW, lastSubmittedAt: NOW + 5000 }).allowed).toBe(true);
  });

  test('missing timing information does not block real users', () => {
    expect(evaluateSubmission({ values: {}, now: NOW }).allowed).toBe(true);
    expect(evaluateSubmission().allowed).toBe(true);
  });

  test('blockedMessage', () => {
    expect(blockedMessage({ allowed: true })).toBe('');
    expect(blockedMessage({ allowed: false, reason: 'honeypot', retryInMs: 0 })).toBe('');
    expect(blockedMessage({ allowed: false, reason: 'too-fast', retryInMs: 500 })).toMatch(/review your message/);
    expect(blockedMessage({ allowed: false, reason: 'cooldown', retryInMs: 4200 })).toMatch(/wait 5 seconds/);
  });
});

describe('createSubmitMemory', () => {
  test('reads and writes through the given storage', () => {
    const data = {};
    const storage = { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } };
    const mem = createSubmitMemory(storage, 'k');
    expect(mem.get()).toBeUndefined();
    mem.set(123);
    expect(mem.get()).toBe(123);
  });

  test('survives storage that throws or is missing', () => {
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    const mem = createSubmitMemory(broken, 'k');
    expect(mem.get()).toBeUndefined();
    expect(() => mem.set(1)).not.toThrow();
    expect(createSubmitMemory(null, 'k').get()).toBeUndefined();
  });

  test('ignores garbage stored values', () => {
    const storage = { getItem: () => 'not a number', setItem: () => {} };
    expect(createSubmitMemory(storage, 'k').get()).toBeUndefined();
  });
});
