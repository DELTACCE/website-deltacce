import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Run an async `loader` on mount and expose its state.
 * Returns { status: 'loading' | 'ready' | 'error', data, error, reload }.
 * Ignores results that arrive after unmount, and ignores stale results if
 * `reload` is called while an earlier request is still running.
 * `loader` must be a stable reference (a module-level function).
 */
export function useAsyncResource(loader) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const requestId = useRef(0);
  const mounted = useRef(true);

  const run = useCallback(() => {
    const id = ++requestId.current;
    setState((prev) => (prev.status === 'loading' ? prev : { ...prev, status: 'loading', error: null }));
    Promise.resolve()
      .then(loader)
      .then(
        (data) => {
          if (mounted.current && id === requestId.current) setState({ status: 'ready', data, error: null });
        },
        (error) => {
          if (mounted.current && id === requestId.current) setState({ status: 'error', data: null, error });
        }
      );
  }, [loader]);

  useEffect(() => {
    mounted.current = true;
    run();
    return () => {
      mounted.current = false;
    };
  }, [run]);

  return { ...state, reload: run };
}
