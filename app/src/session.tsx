import * as SecureStore from 'expo-secure-store';
import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { ApiError, request } from '@/api';

const KEY = 'session';

// The sign-in token lives in the phone's secure storage (local storage on web).
async function loadToken() {
  return Platform.OS === 'web' ? localStorage.getItem(KEY) : SecureStore.getItemAsync(KEY);
}
async function saveToken(token: string | null) {
  if (Platform.OS === 'web') {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } else if (token) await SecureStore.setItemAsync(KEY, token);
  else await SecureStore.deleteItemAsync(KEY);
}

type Call = <T = void>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: object) => Promise<T>;

const SessionContext = createContext<{
  token: string | null;
  isLoading: boolean;
  setToken: (token: string | null) => Promise<void>;
  /** Calls the server as the signed-in owner. Signs out if the session has ended. */
  call: Call;
} | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [token, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadToken()
      .then(setTokenState)
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  const setToken = useCallback(async (next: string | null) => {
    await saveToken(next);
    setTokenState(next);
  }, []);

  const call = useCallback<Call>(
    async (method, path, body) => {
      try {
        return await request(token, method, path, body);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await setToken(null);
        throw error;
      }
    },
    [token, setToken],
  );

  return <SessionContext value={{ token, isLoading, setToken, call }}>{children}</SessionContext>;
}
