import React, { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { signOutDataraAdmin, verifyCurrentDataraAdmin } from '../../../services/dataraAuth';
import LoadingState from '../../components/LoadingState';
import { getSavedAdminTheme } from '../utils/adminTheme';
import '../../styles/datara.css';
import '../dataraAdmin.css';

/**
 * Auth route guard for /datara/admin/*.
 * Verifies the live Supabase session and active datara_admins row on the database.
 */
export default function DataraAdminGuard({ children }) {
  const location = useLocation();
  const [state, setState] = useState({
    loading: true,
    isAuthorized: false,
    role: null,
    adminProfile: null,
    error: null,
  });

  const runVerification = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    const result = await verifyCurrentDataraAdmin();
    if (!result.isAuthorized) {
      // Transient backend/network outage should offer retry without clearing session
      if (result.error?.category === 'network' || result.error?.category === 'configuration') {
        setState({
          loading: false,
          isAuthorized: false,
          role: null,
          adminProfile: null,
          error: result.error,
        });
        return;
      }

      // Sign out unauthorized/inactive Supabase Auth sessions cleanly before login redirect
      await Promise.resolve(signOutDataraAdmin()).catch(() => null);
      setState({
        loading: false,
        isAuthorized: false,
        role: null,
        adminProfile: null,
        error: result.error || null,
      });
      return;
    }

    setState({
      loading: false,
      isAuthorized: true,
      role: result.role,
      adminProfile: result.adminProfile,
      error: null,
    });
  }, []);

  useEffect(() => {
    runVerification();
  }, [runVerification]);

  const theme = getSavedAdminTheme();

  if (state.loading) {
    return (
      <div
        data-testid="datara-admin-shell"
        data-datara-admin-theme={theme}
        className="datara-root datara-admin-shell min-h-screen flex items-center justify-center px-4"
      >
        <div className="w-full max-w-md">
          <LoadingState message="Verifying DATARA administrator access..." />
        </div>
      </div>
    );
  }

  if (state.error?.category === 'network' || state.error?.category === 'configuration') {
    return (
      <div
        data-testid="datara-admin-shell"
        data-datara-admin-theme={theme}
        className="datara-root datara-admin-shell min-h-screen flex items-center justify-center px-4"
      >
        <div
          role="alert"
          className="da-card w-full max-w-md rounded-lg p-6"
        >
          <div className="mb-3 flex items-center gap-2 text-[#E61C7A]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <h1 className="datara-heading da-text text-lg font-extrabold">
              Verification Unavailable
            </h1>
          </div>
          <p className="da-muted text-sm">
            {state.error?.message || 'Unable to verify administrator session right now.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={runVerification}
              className="da-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded px-4 py-2 text-sm font-bold"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry Check
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!state.isAuthorized) {
    return (
      <Navigate
        to="/datara/admin/login"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          authError: state.error?.message || 'Administrator sign-in is required.',
        }}
      />
    );
  }

  return children({
    role: state.role,
    adminProfile: state.adminProfile,
    refreshAdmin: runVerification,
  });
}
