import { useEffect, useState } from "react";

/**
 * String state persisted in localStorage. Initial render uses the fallback so
 * SSR and the first client paint match; the stored value is read in an effect.
 */
export function usePersistentState(key: string, initial: string) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    const stored = window.localStorage.getItem(key);
    if (stored != null) setValue(stored);
  }, [key]);
  const set = (next: string) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, next);
    } catch {
      /* storage unavailable */
    }
  };
  return [value, set] as const;
}
