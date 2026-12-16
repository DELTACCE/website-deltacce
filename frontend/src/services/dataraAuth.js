import { supabase } from '../lib/supabaseClient';

export const DATARA_ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  EDITOR: 'editor',
});

const ALLOWED_DATARA_ROLE_SET = new Set(Object.values(DATARA_ROLES));

export const DATARA_PERMISSIONS = Object.freeze({
  CONTENT_READ: 'content:read',
  CONTENT_CREATE_DRAFT: 'content:create_draft',
  CONTENT_UPDATE_DRAFT: 'content:update_draft',
  CONTENT_PUBLISH: 'content:publish',
  CONTENT_SCHEDULE: 'content:schedule',
  CONTENT_ARCHIVE: 'content:archive',
  CONTENT_DELETE: 'content:delete',
  CONTENT_MANAGE: 'content:manage',
  SETTINGS_READ_PUBLIC: 'settings:read_public',
  SETTINGS_READ_ALL: 'settings:read_all',
  SETTINGS_MANAGE: 'settings:manage',
  ENQUIRIES_READ: 'enquiries:read',
  ENQUIRIES_MANAGE: 'enquiries:manage',
  AUDIT_LOGS_READ: 'audit_logs:read',
  MEDIA_READ: 'media:read',
  MEDIA_UPLOAD_STAGING: 'media:upload_staging',
  MEDIA_PROMOTE: 'media:promote',
  MEDIA_MANAGE: 'media:manage',
  ADMINS_READ_OWN: 'admins:read_own',
  ADMINS_READ_LIST: 'admins:read_list',
  ADMINS_MANAGE: 'admins:manage',
});

const EDITOR_PERMISSION_SET = new Set([
  DATARA_PERMISSIONS.CONTENT_READ,
  DATARA_PERMISSIONS.CONTENT_CREATE_DRAFT,
  DATARA_PERMISSIONS.CONTENT_UPDATE_DRAFT,
  DATARA_PERMISSIONS.SETTINGS_READ_PUBLIC,
  DATARA_PERMISSIONS.MEDIA_READ,
  DATARA_PERMISSIONS.MEDIA_UPLOAD_STAGING,
  DATARA_PERMISSIONS.ADMINS_READ_OWN,
]);

const ADMIN_PERMISSION_SET = new Set([
  ...EDITOR_PERMISSION_SET,
  DATARA_PERMISSIONS.CONTENT_PUBLISH,
  DATARA_PERMISSIONS.CONTENT_SCHEDULE,
  DATARA_PERMISSIONS.CONTENT_ARCHIVE,
  DATARA_PERMISSIONS.CONTENT_DELETE,
  DATARA_PERMISSIONS.CONTENT_MANAGE,
  DATARA_PERMISSIONS.SETTINGS_READ_ALL,
  DATARA_PERMISSIONS.SETTINGS_MANAGE,
  DATARA_PERMISSIONS.ENQUIRIES_READ,
  DATARA_PERMISSIONS.ENQUIRIES_MANAGE,
  DATARA_PERMISSIONS.AUDIT_LOGS_READ,
  DATARA_PERMISSIONS.MEDIA_PROMOTE,
  DATARA_PERMISSIONS.MEDIA_MANAGE,
  DATARA_PERMISSIONS.ADMINS_READ_LIST,
]);

const SUPER_ADMIN_PERMISSION_SET = new Set([
  ...ADMIN_PERMISSION_SET,
  DATARA_PERMISSIONS.ADMINS_MANAGE,
]);

const ROLE_PERMISSION_MAP = Object.freeze({
  [DATARA_ROLES.EDITOR]: EDITOR_PERMISSION_SET,
  [DATARA_ROLES.ADMIN]: ADMIN_PERMISSION_SET,
  [DATARA_ROLES.SUPER_ADMIN]: SUPER_ADMIN_PERMISSION_SET,
});

function createDataraAuthError(message, code, category, cause = null) {
  const err = new Error(message);
  err.code = code;
  err.category = category;
  if (cause) {
    err.cause = cause;
    if (cause.status !== undefined) {
      err.status = cause.status;
    }
  }
  return err;
}

function getConfiguredClient() {
  if (!supabase) {
    return {
      client: null,
      error: createDataraAuthError(
        'Supabase client is not configured. Ensure REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY are set.',
        'AUTH_NOT_CONFIGURED',
        'config'
      ),
    };
  }
  return { client: supabase, error: null };
}

function isNetworkOrTransientError(error) {
  if (!error) return false;
  const status = typeof error.status === 'number' ? error.status : null;
  const msg = String(error.message || '').toLowerCase();
  const name = String(error.name || '');

  if (status !== null && (status === 0 || status >= 500 || status === 429)) {
    return true;
  }
  if (
    name === 'AuthRetryableFetchError' ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('etimedout')
  ) {
    return true;
  }
  return false;
}

function classifySupabaseAuthError(error, defaultMessage) {
  if (isNetworkOrTransientError(error)) {
    return createDataraAuthError(
      'Unable to reach authentication service. Please check your connection and try again.',
      'NETWORK_OR_DB_ERROR',
      'network_or_db',
      error
    );
  }

  const msg = String(error?.message || '').toLowerCase();
  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid email or password') ||
    msg.includes('email not confirmed')
  ) {
    return createDataraAuthError(
      'Invalid administrator email or password.',
      'AUTH_INVALID_CREDENTIALS',
      'auth',
      error
    );
  }

  if (
    msg.includes('jwt') ||
    msg.includes('token') ||
    msg.includes('expired') ||
    msg.includes('session') ||
    error?.status === 401 ||
    error?.status === 403
  ) {
    return createDataraAuthError(
      'Authentication session is invalid or expired. Please sign in again.',
      'AUTH_SESSION_EXPIRED',
      'auth',
      error
    );
  }

  return createDataraAuthError(
    error?.message || defaultMessage,
    'AUTH_FAILED',
    'auth',
    error
  );
}

function classifyDatabaseError(error, defaultMessage) {
  if (!error) {
    return createDataraAuthError(defaultMessage, 'NETWORK_OR_DB_ERROR', 'network_or_db');
  }
  return createDataraAuthError(
    `${defaultMessage}. Temporary database or network error.`,
    'NETWORK_OR_DB_ERROR',
    'network_or_db',
    error
  );
}

function normalizeAdminProfile(row) {
  if (!row) return null;
  return {
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

async function safeForceSignOut(client) {
  try {
    await client.auth.signOut();
  } catch {
    // Ignore secondary signOut failure while failing closed
  }
}

async function fetchAdminRecordForUser(client, userId) {
  try {
    const { data, error } = await client
      .from('datara_admins')
      .select('user_id, email, full_name, role, is_active, created_at, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      return {
        row: null,
        error: classifyDatabaseError(error, 'Failed to verify DATARA administrator allowlist'),
      };
    }

    return { row: data || null, error: null };
  } catch (err) {
    return {
      row: null,
      error: classifyDatabaseError(err, 'Failed to verify DATARA administrator allowlist'),
    };
  }
}

function evaluateAdminRecord(row) {
  if (!row) {
    return {
      authorized: false,
      role: null,
      adminProfile: null,
      error: createDataraAuthError(
        'Access denied: account is not an authorized DATARA administrator.',
        'AUTH_UNAUTHORIZED',
        'authorization'
      ),
    };
  }

  if (row.is_active !== true) {
    return {
      authorized: false,
      role: null,
      adminProfile: null,
      error: createDataraAuthError(
        'Access denied: this DATARA administrator account is inactive.',
        'AUTH_INACTIVE_ADMIN',
        'authorization'
      ),
    };
  }

  if (!ALLOWED_DATARA_ROLE_SET.has(row.role)) {
    return {
      authorized: false,
      role: null,
      adminProfile: null,
      error: createDataraAuthError(
        'Access denied: unrecognized DATARA administrator role.',
        'AUTH_UNAUTHORIZED',
        'authorization'
      ),
    };
  }

  return {
    authorized: true,
    role: row.role,
    adminProfile: normalizeAdminProfile(row),
    error: null,
  };
}

/**
 * Authenticates a DATARA administrator via Supabase Auth and verifies an active
 * `datara_admins` allowlist entry (`super_admin`, `admin`, or `editor`).
 * Signs out immediately if the authenticated account is unauthorized or inactive.
 *
 * @param {string} email - Administrator email address.
 * @param {string} password - Administrator password.
 * @returns {Promise<{ user: Object|null, session: Object|null, role: string|null, adminProfile: Object|null, error: Error|null }>}
 */
export async function signInDataraAdmin(email, password) {
  if (typeof email !== 'string' || !email.trim()) {
    return {
      user: null,
      session: null,
      role: null,
      adminProfile: null,
      error: createDataraAuthError(
        'A valid administrator email is required.',
        'VALIDATION_ERROR',
        'validation'
      ),
    };
  }

  if (typeof password !== 'string' || password.length === 0) {
    return {
      user: null,
      session: null,
      role: null,
      adminProfile: null,
      error: createDataraAuthError(
        'Password is required.',
        'VALIDATION_ERROR',
        'validation'
      ),
    };
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) {
    return { user: null, session: null, role: null, adminProfile: null, error: clientError };
  }

  let signInData;
  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      return {
        user: null,
        session: null,
        role: null,
        adminProfile: null,
        error: classifySupabaseAuthError(error, 'Sign-in failed.'),
      };
    }

    signInData = data;
  } catch (err) {
    return {
      user: null,
      session: null,
      role: null,
      adminProfile: null,
      error: classifySupabaseAuthError(err, 'Sign-in failed.'),
    };
  }

  if (!signInData?.session || !signInData?.user?.id) {
    await safeForceSignOut(client);
    return {
      user: null,
      session: null,
      role: null,
      adminProfile: null,
      error: createDataraAuthError(
        'Authentication failed: no active session was established.',
        'AUTH_FAILED',
        'auth'
      ),
    };
  }

  let verifiedUser;
  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData?.user?.id) {
      await safeForceSignOut(client);
      return {
        user: null,
        session: null,
        role: null,
        adminProfile: null,
        error: classifySupabaseAuthError(
          userError,
          'Unable to verify authenticated user with Supabase Auth.'
        ),
      };
    }
    verifiedUser = userData.user;
  } catch (err) {
    await safeForceSignOut(client);
    return {
      user: null,
      session: null,
      role: null,
      adminProfile: null,
      error: classifySupabaseAuthError(err, 'Unable to verify authenticated user.'),
    };
  }

  const { row: adminRow, error: adminQueryError } = await fetchAdminRecordForUser(
    client,
    verifiedUser.id
  );

  if (adminQueryError) {
    await safeForceSignOut(client);
    return {
      user: null,
      session: null,
      role: null,
      adminProfile: null,
      error: adminQueryError,
    };
  }

  const check = evaluateAdminRecord(adminRow);
  if (!check.authorized) {
    await safeForceSignOut(client);
    return {
      user: null,
      session: null,
      role: null,
      adminProfile: null,
      error: check.error,
    };
  }

  return {
    user: verifiedUser,
    session: signInData.session,
    role: check.role,
    adminProfile: check.adminProfile,
    error: null,
  };
}

/**
 * Signs out the current Supabase Auth session.
 *
 * @returns {Promise<{ error: Error|null }>}
 */
export async function signOutDataraAdmin() {
  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { error: clientError };

  try {
    const { error } = await client.auth.signOut();
    if (error) {
      return {
        error: classifySupabaseAuthError(error, 'Failed to sign out.'),
      };
    }
    return { error: null };
  } catch (err) {
    return {
      error: classifySupabaseAuthError(err, 'Failed to sign out.'),
    };
  }
}

/**
 * Retrieves the current Supabase session and server-verifies the user identity
 * via `supabase.auth.getUser()`. Rejects stale or expired sessions.
 *
 * @returns {Promise<{ session: Object|null, user: Object|null, error: Error|null }>}
 */
export async function getDataraSession() {
  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { session: null, user: null, error: clientError };

  let currentSession = null;
  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      return {
        session: null,
        user: null,
        error: classifySupabaseAuthError(error, 'Failed to retrieve authentication session.'),
      };
    }
    currentSession = data?.session || null;
  } catch (err) {
    return {
      session: null,
      user: null,
      error: classifySupabaseAuthError(err, 'Failed to retrieve authentication session.'),
    };
  }

  if (!currentSession) {
    return { session: null, user: null, error: null };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData?.user?.id) {
      return {
        session: null,
        user: null,
        error: classifySupabaseAuthError(
          userError,
          'Session is invalid or expired. Please sign in again.'
        ),
      };
    }

    const { data: latestSessionData } = await client.auth.getSession();
    return {
      session: latestSessionData?.session || currentSession,
      user: userData.user,
      error: null,
    };
  } catch (err) {
    return {
      session: null,
      user: null,
      error: classifySupabaseAuthError(err, 'Failed to verify authentication session.'),
    };
  }
}

/**
 * Verifies that the current authenticated session belongs to an active
 * `datara_admins` member (`super_admin`, `admin`, or `editor`). Always fails closed.
 *
 * @returns {Promise<{ isAuthorized: boolean, role: string|null, adminProfile: Object|null, error: Error|null }>}
 */
export async function verifyCurrentDataraAdmin() {
  const { session, user, error: sessionError } = await getDataraSession();

  if (sessionError) {
    return {
      isAuthorized: false,
      role: null,
      adminProfile: null,
      error: sessionError,
    };
  }

  if (!session || !user?.id) {
    return {
      isAuthorized: false,
      role: null,
      adminProfile: null,
      error: createDataraAuthError(
        'Authentication required.',
        'AUTH_UNAUTHENTICATED',
        'auth'
      ),
    };
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) {
    return {
      isAuthorized: false,
      role: null,
      adminProfile: null,
      error: clientError,
    };
  }

  const { row: adminRow, error: adminQueryError } = await fetchAdminRecordForUser(
    client,
    user.id
  );

  if (adminQueryError) {
    return {
      isAuthorized: false,
      role: null,
      adminProfile: null,
      error: adminQueryError,
    };
  }

  const check = evaluateAdminRecord(adminRow);
  return {
    isAuthorized: check.authorized,
    role: check.role,
    adminProfile: check.adminProfile,
    error: check.error,
  };
}

/**
 * UI-visibility permission helper reflecting DATARA RLS policies.
 * Database RLS remains the sole authoritative security boundary.
 *
 * @param {'super_admin'|'admin'|'editor'|null|undefined} role
 * @param {string} action - One of `DATARA_PERMISSIONS`.
 * @returns {boolean}
 */
export function hasDataraPermission(role, action) {
  if (typeof role !== 'string' || typeof action !== 'string') {
    return false;
  }
  const allowedActions = ROLE_PERMISSION_MAP[role];
  if (!allowedActions) {
    return false;
  }
  return allowedActions.has(action);
}
