import { act, renderHook } from '@testing-library/react';
import { useEnquiryForm } from '../hooks/useEnquiryForm';
import { INITIAL_CONTACT_VALUES } from '../../datara/data/forms';

jest.mock('../services', () => ({ submitEnquiry: jest.fn() }));
const service = require('../services');

const START = new Date('2027-01-10T10:00:00Z');

const filled = {
  name: 'Test User',
  email: 'test@example.com',
  subject: 'General enquiry',
  message: 'This is a long enough message.',
  website: '',
};

const change = (result, name, value) => act(() => result.current.onChange({ target: { name, value } }));
const fillAll = (result, values = filled) => Object.entries(values).forEach(([k, v]) => change(result, k, v));
const submit = (result) => act(async () => { await result.current.onSubmit({ preventDefault() {} }); });

function setup(kind = 'contact', initial = INITIAL_CONTACT_VALUES) {
  const view = renderHook(() => useEnquiryForm(kind, initial));
  // A real person needs more than the 3 s minimum fill time.
  act(() => { jest.setSystemTime(new Date(START.getTime() + 10000)); });
  return view;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(START);
  window.sessionStorage.clear();
  service.submitEnquiry.mockReset();
});
afterEach(() => jest.useRealTimers());

describe('useEnquiryForm', () => {
  test('exposes exactly the props the forms expect', () => {
    const { result } = setup();
    expect(Object.keys(result.current).sort()).toEqual(['errors', 'message', 'onChange', 'onSubmit', 'status', 'values']);
    expect(result.current.status).toBe('idle');
    expect(result.current.values).toEqual(INITIAL_CONTACT_VALUES);
  });

  test('throws on an unknown kind', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useEnquiryForm('nope', {}))).toThrow(/unknown kind/);
    spy.mockRestore();
  });

  test('onChange updates the value and clears only that field error', async () => {
    const { result } = setup();
    await submit(result);
    expect(Object.keys(result.current.errors).length).toBeGreaterThan(1);
    change(result, 'name', 'Abc');
    expect(result.current.values.name).toBe('Abc');
    expect(result.current.errors.name).toBeUndefined();
    expect(result.current.errors.email).toBeDefined();
  });

  test('invalid input shows field errors and sends nothing', async () => {
    const { result } = setup();
    fillAll(result, { ...filled, email: 'not-an-email', message: 'short' });
    await submit(result);
    expect(result.current.errors.email).toBe('Enter a valid email address.');
    expect(result.current.errors.message).toMatch(/at least 10/);
    expect(result.current.status).toBe('idle');
    expect(service.submitEnquiry).not.toHaveBeenCalled();
  });

  test('a valid submit with no endpoint reports pending_backend, never success', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'not_configured' });
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('pending_backend');
    expect(result.current.status).not.toBe('success');
    expect(result.current.values.name).toBe('Test User'); // the user keeps what they typed
  });

  test('sends the cleaned values and the kind to the service', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'not_configured' });
    const { result } = setup();
    fillAll(result, { ...filled, name: '  Test   User ', message: 'Hello there\r\n\r\n\r\n\r\nfriend!!' });
    await submit(result);
    expect(service.submitEnquiry).toHaveBeenCalledTimes(1);
    const [kind, sent] = service.submitEnquiry.mock.calls[0];
    expect(kind).toBe('contact');
    expect(sent).toEqual({
      name: 'Test User',
      email: 'test@example.com',
      subject: 'General enquiry',
      message: 'Hello there\n\nfriend!!',
    });
    expect(sent).not.toHaveProperty('website'); // the honeypot is never sent
  });

  test('success clears the form and sets success', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: true });
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('success');
    expect(result.current.values).toEqual(INITIAL_CONTACT_VALUES);
  });

  test('a second send within the cooldown is blocked with a clear message', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: true });
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('success');

    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('error');
    expect(result.current.message).toMatch(/wait \d+ seconds/);
    expect(service.submitEnquiry).toHaveBeenCalledTimes(1);

    act(() => { jest.setSystemTime(new Date(Date.now() + 61000)); });
    await submit(result);
    expect(result.current.status).toBe('success');
    expect(service.submitEnquiry).toHaveBeenCalledTimes(2);
  });

  test('submitting faster than a human can type is blocked', async () => {
    const view = renderHook(() => useEnquiryForm('contact', INITIAL_CONTACT_VALUES)); // no time passes
    fillAll(view.result);
    await submit(view.result);
    expect(view.result.current.status).toBe('error');
    expect(view.result.current.message).toMatch(/review your message/);
    expect(service.submitEnquiry).not.toHaveBeenCalled();
  });

  test('a filled honeypot sends nothing and gives the bot no signal', async () => {
    const { result } = setup();
    fillAll(result, { ...filled, website: 'http://spam.example' });
    await submit(result);
    expect(service.submitEnquiry).not.toHaveBeenCalled();
    expect(result.current.status).toBe('pending_backend'); // same as a normal user right now
    expect(result.current.message).toBe('');
  });

  test('rate limiting shows a clear message and keeps what the user typed', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'rate_limited' });
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('error');
    expect(result.current.message).toMatch(/too many enquiries/i);
    expect(result.current.values.name).toBe('Test User');
  });

  test('server validation errors appear on the matching fields only', async () => {
    service.submitEnquiry.mockResolvedValue({
      ok: false,
      reason: 'validation',
      fieldErrors: { email: 'Please provide a valid email address.', sponsorship_interest: 'not a field here' },
    });
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.errors).toEqual({ email: 'Please provide a valid email address.' });
    expect(result.current.status).toBe('idle');
  });

  test('server validation with no usable field errors falls back to a general message', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'validation', fieldErrors: null });
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('error');
    expect(result.current.message).toMatch(/check your details/i);
  });

  test('a real server failure shows an error', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'server_error' });
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('error');
    expect(result.current.message).toMatch(/could not send/i);
  });

  test('a rejected request shows an error and the form works again', async () => {
    service.submitEnquiry.mockRejectedValueOnce(new Error('network'));
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('error');

    service.submitEnquiry.mockResolvedValueOnce({ ok: true });
    await submit(result);
    expect(result.current.status).toBe('success');
  });

  test('a double click sends one request', async () => {
    let finish;
    service.submitEnquiry.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { result } = setup();
    fillAll(result);

    let first;
    let second;
    await act(async () => {
      first = result.current.onSubmit({ preventDefault() {} });
      second = result.current.onSubmit({ preventDefault() {} });
    });
    expect(result.current.status).toBe('submitting');
    expect(service.submitEnquiry).toHaveBeenCalledTimes(1);

    await act(async () => { finish({ ok: true }); await first; await second; });
    expect(result.current.status).toBe('success');
  });

  test('typing after an error clears the old banner', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'server_error' });
    const { result } = setup();
    fillAll(result);
    await submit(result);
    expect(result.current.status).toBe('error');
    change(result, 'message', 'A different long enough message');
    expect(result.current.status).toBe('idle');
    expect(result.current.message).toBe('');
  });

  test('works without sessionStorage (private mode)', async () => {
    const original = Object.getOwnPropertyDescriptor(window, 'sessionStorage');
    Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('denied'); }, configurable: true });
    try {
      service.submitEnquiry.mockResolvedValue({ ok: true });
      const { result } = setup();
      fillAll(result);
      await submit(result);
      expect(result.current.status).toBe('success');
    } finally {
      Object.defineProperty(window, 'sessionStorage', original);
    }
  });
});
