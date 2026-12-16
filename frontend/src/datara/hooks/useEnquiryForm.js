import { useCallback, useRef, useState } from 'react';
import * as service from '../services';
import { validateContact, validateSponsorship } from '../forms/validation';
import { blockedMessage, createSubmitMemory, evaluateSubmission } from '../forms/spamGuard';

// Form state for Person 1's ContactForm and SponsorshipForm.
// Returns exactly their props contract: { values, errors, status, onChange, onSubmit }
// plus `message` (a sentence explaining a blocked or failed submit).
//
// status values:
//   'idle'             nothing sent yet, or the form has validation errors
//   'submitting'       request in flight
//   'success'          the enquiry was received
//   'pending_backend'  no submission endpoint exists yet. NOTHING was sent.
//   'error'            blocked by the spam guard, or the request failed

const KINDS = {
  contact: { validate: validateContact, memoryKey: 'datara:last-contact' },
  sponsorship: { validate: validateSponsorship, memoryKey: 'datara:last-sponsorship' },
};

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch (e) {
    return null;
  }
}

/**
 * @param {'contact'|'sponsorship'} kind
 * @param {object} initialValues  must include the hidden honeypot field (see data/forms.js)
 */
export function useEnquiryForm(kind, initialValues) {
  const config = KINDS[kind];
  if (!config) throw new Error(`useEnquiryForm: unknown kind "${kind}"`);

  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const startedAt = useRef(Date.now());
  const inFlight = useRef(false);
  const memory = useRef(createSubmitMemory(getStorage(), config.memoryKey));

  const onChange = useCallback((event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
    // Typing again clears an old banner so it never describes stale input.
    setStatus((prev) => (prev === 'submitting' ? prev : 'idle'));
    setMessage('');
  }, []);

  const onSubmit = useCallback(
    async (event) => {
      if (event && event.preventDefault) event.preventDefault();
      if (inFlight.current) return;

      const result = config.validate(values);
      if (!result.valid) {
        setErrors(result.errors);
        setStatus('idle');
        setMessage('');
        return;
      }
      setErrors({});

      const guard = evaluateSubmission({
        values, // raw values: the honeypot is not part of the cleaned output
        startedAt: startedAt.current,
        now: Date.now(),
        lastSubmittedAt: memory.current.get(),
      });
      if (!guard.allowed) {
        if (guard.silent) {
          // Bot caught. Show the same state a real user would see and send nothing.
          setStatus('pending_backend');
          setMessage('');
        } else {
          setStatus('error');
          setMessage(blockedMessage(guard));
        }
        return;
      }

      inFlight.current = true;
      setStatus('submitting');
      setMessage('');
      try {
        const response = await service.submitEnquiry(kind, result.values);
        if (response && response.ok) {
          memory.current.set(Date.now());
          setValues(initialValues);
          setStatus('success');
        } else if (response && response.reason === 'not_configured') {
          setStatus('pending_backend');
        } else if (response && response.reason === 'rate_limited') {
          setStatus('error');
          setMessage('Too many enquiries have been sent recently. Please wait a while and try again.');
        } else if (response && response.reason === 'validation') {
          // The server rejected specific fields. Show its messages on the matching inputs.
          const shown = {};
          Object.keys(initialValues).forEach((field) => {
            const text = response.fieldErrors && response.fieldErrors[field];
            if (typeof text === 'string' && text) shown[field] = text;
          });
          if (Object.keys(shown).length > 0) {
            setErrors(shown);
            setStatus('idle');
          } else {
            setStatus('error');
            setMessage('Please check your details and try again.');
          }
        } else {
          setStatus('error');
          setMessage('We could not send your enquiry. Please try again.');
        }
      } catch (e) {
        setStatus('error');
        setMessage('We could not send your enquiry. Please try again.');
      } finally {
        inFlight.current = false;
      }
    },
    [config, kind, values, initialValues]
  );

  return { values, errors, status, message, onChange, onSubmit };
}
