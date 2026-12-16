import { useCallback, useEffect, useState } from 'react';

export const DATARA_ADMIN_THEME_STORAGE_KEY = 'datara_admin_theme';

export function getSavedAdminTheme() {
  try {
    const stored = window.localStorage.getItem(DATARA_ADMIN_THEME_STORAGE_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveAdminTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  try {
    window.localStorage.setItem(DATARA_ADMIN_THEME_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage errors when storage access is restricted
  }
  return normalized;
}

/**
 * Persists light/dark mode strictly for the DATARA admin shell.
 * Defaults to Light Mode and synchronizes across open admin tabs.
 */
export function useDataraAdminTheme() {
  const [theme, setThemeState] = useState(() => getSavedAdminTheme());

  const setTheme = useCallback((nextTheme) => {
    const normalized = saveAdminTheme(nextTheme);
    setThemeState(normalized);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => saveAdminTheme(prev === 'dark' ? 'light' : 'dark'));
  }, []);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === DATARA_ADMIN_THEME_STORAGE_KEY) {
        setThemeState(event.newValue === 'dark' ? 'dark' : 'light');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  };
}
