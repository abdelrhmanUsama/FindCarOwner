import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { useSession } from '@/session';

const REFRESH_MS = 15_000;

/** Loads a path while the screen is visible, and again every 15 seconds. */
export function useServerData<T>(path: string) {
  const { call } = useSession();
  // Not useFocusEffect: it does not fire for the first screen shown after signing in.
  const isFocused = useIsFocused();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setData(await call<T>('GET', path));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [call, path]);

  useEffect(() => {
    if (!isFocused) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the server answers
    reload();
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [isFocused, reload]);

  return { data, error, reload };
}
