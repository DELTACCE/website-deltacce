import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, LogIn } from 'lucide-react';
import {
  signInDataraAdmin,
  verifyCurrentDataraAdmin,
} from '../../../services/dataraAuth';
import LoadingState from '../../components/LoadingState';
import { AdminAlert, AdminThemeToggle } from '../components/AdminUiPrimitives';
import { useDataraAdminTheme } from '../utils/adminTheme';
import '../../styles/datara.css';
import '../dataraAdmin.css';

function getSafeRedirectTarget(from) {
  if (typeof from === 'string' && from.startsWith('/datara/admin') && !from.startsWith('/datara/admin/login')) {
    return from;
  }
  return '/datara/admin';
}

export default function DataraAdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useDataraAdminTheme();

  const [checkingSession, setCheckingSession] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(
    () => location.state?.authError || ''
  );

  const redirectTarget = getSafeRedirectTarget(location.state?.from);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Admin Sign In | DATARA '27";
    document.body.classList.remove('has-custom-cursor');
    document.documentElement.classList.add('datara-html');

    let mounted = true;
    verifyCurrentDataraAdmin()
      .then((res) => {
        if (!mounted) return;
        if (res.isAuthorized) {
          navigate(redirectTarget, { replace: true });
          return;
        }
        setCheckingSession(false);
      })
      .catch(() => {
        if (mounted) setCheckingSession(false);
      });

    return () => {
      mounted = false;
      document.title = previousTitle;
      document.documentElement.classList.remove('datara-html');
    };
  }, [navigate, redirectTarget]);

  const emailTrimmed = email.trim();
  const emailInvalid = touched.email && (!emailTrimmed || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailTrimmed));
  const passwordInvalid = touched.password && !password;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched({ email: true, password: true });
    setErrorMessage('');

    if (!emailTrimmed || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailTrimmed)) {
      setErrorMessage('Enter a valid administrator email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Password is required.');
      return;
    }

    setSubmitting(true);
    const result = await signInDataraAdmin(emailTrimmed, password);
    setSubmitting(false);

    if (result.error) {
      setErrorMessage(result.error.message || 'Sign in failed. Please check your credentials.');
      return;
    }

    navigate(redirectTarget, { replace: true });
  };

  return (
    <div
      data-testid="datara-admin-shell"
      data-datara-admin-theme={theme}
      className="datara-root datara-admin-shell min-h-screen flex flex-col justify-between px-4 py-8"
    >
      <div className="mx-auto w-full max-w-md flex-1 flex flex-col justify-center">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            to="/datara"
            className="da-accent inline-flex items-center gap-2 text-sm font-bold hover:text-[#E61C7A]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to DATARA &apos;27
          </Link>
          <AdminThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>

        <div className="da-card rounded-lg p-6 sm:p-8 shadow-[6px_6px_0_var(--da-shadow)]">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-md border-2 border-[var(--da-border)] bg-[#F5E11B] text-[#14091E]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="datara-mono-label da-accent text-[11px] font-bold uppercase tracking-widest">
                DATARA &apos;27 Operations
              </p>
              <h1 className="datara-heading da-text text-2xl font-extrabold">
                Administrator Sign In
              </h1>
            </div>
          </div>

          {checkingSession ? (
            <LoadingState message="Checking existing session..." />
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {errorMessage && (
                <AdminAlert
                  variant="error"
                  title="Authentication Notice"
                  message={errorMessage}
                  onDismiss={() => setErrorMessage('')}
                />
              )}

              <div>
                <label
                  htmlFor="datara-admin-email"
                  className="da-text mb-1.5 block text-sm font-bold"
                >
                  Administrator Email
                </label>
                <input
                  id="datara-admin-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  value={email}
                  aria-invalid={emailInvalid ? 'true' : undefined}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                  placeholder="admin@cce.edu.in"
                  className="datara-admin-input"
                />
                {emailInvalid && (
                  <p className="mt-1 text-xs font-semibold text-[#E61C7A]">
                    Enter a valid email address.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="datara-admin-password"
                  className="da-text mb-1.5 block text-sm font-bold"
                >
                  Password
                </label>
                <input
                  id="datara-admin-password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  enterKeyHint="done"
                  value={password}
                  aria-invalid={passwordInvalid ? 'true' : undefined}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                  className="datara-admin-input"
                />
                {passwordInvalid && (
                  <p className="mt-1 text-xs font-semibold text-[#E61C7A]">
                    Enter your password.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="da-btn-primary datara-mono-label mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded px-5 py-3 text-sm font-extrabold uppercase tracking-wider shadow-[4px_4px_0_var(--da-shadow)] disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {submitting ? 'Verifying Credentials...' : 'Sign In to Dashboard'}
              </button>
            </form>
          )}

          <p className="da-divider da-muted mt-6 border-t pt-4 text-xs leading-relaxed">
            Access is restricted to active DATARA administrators verified by database role policies.
          </p>
        </div>
      </div>

      <footer className="da-muted mt-8 text-center text-xs">
        DATARA &apos;27 &middot; Department of Data Science, CCE Irinjalakuda
      </footer>
    </div>
  );
}
