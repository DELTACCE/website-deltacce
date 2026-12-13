import { useEffect, useState } from 'react';

/**
 * Current time that refreshes every `intervalMs` (default 30 s), so status
 * labels such as Upcoming / Live / Completed stay correct on a page that is
 * left open.
 */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
