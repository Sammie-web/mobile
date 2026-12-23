import * as SecureStore from './sessionStorage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, setApiToken } from './api';
import { ApiError } from './api';
import { removeWebPush } from './webPush';
import type { Customer, SavedLocation } from './types';

const TOKEN_KEY = 'neybor.customer.token';
const LOCATION_KEY = 'neybor.customer.location';

type AppContextValue = {
  user: Customer | null;
  token: string | null;
  ready: boolean;
  startupError: string;
  onboardingComplete: boolean;
  completeOnboarding: () => Promise<void>;
  location: SavedLocation | null;
  setLocation: (location: SavedLocation | null) => Promise<void>;
  signIn: (user: Customer, token: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Customer | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [location, setLocationState] = useState<SavedLocation | null>(null);
  const [ready, setReady] = useState(false);
  const [startupError, setStartupError] = useState('');
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const [savedToken, savedLocation, onboarding] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(LOCATION_KEY),
          SecureStore.getItemAsync('neybor.onboarding.complete'),
        ]);
        if (active) {
          setOnboardingComplete(onboarding === '1');
        }
        if (savedLocation && active) {
          setLocationState(JSON.parse(savedLocation) as SavedLocation);
        }
        if (savedToken) {
          setApiToken(savedToken);
          const response = await api.me();
          if (active) {
            setToken(savedToken);
            setUser(response.data);
          }
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await SecureStore.deleteItemAsync(TOKEN_KEY);
          setApiToken(null);
          return;
        }
        setStartupError(
          error instanceof Error
            ? error.message
            : 'Could not restore the saved account session.',
        );
      } finally {
        if (active) {
          setReady(true);
        }
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (nextUser: Customer, nextToken: string) => {
    await SecureStore.setItemAsync(TOKEN_KEY, nextToken);
    setApiToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await removeWebPush().catch(() => {});
      const pushToken = await SecureStore.getItemAsync('neybor.push.token').catch(() => null);
      if (pushToken) {
        await api.unregisterPushToken(pushToken, user?.role === 'service_provider').catch(() => {});
        await SecureStore.deleteItemAsync('neybor.push.token');
      }
      await api.logout();
    } finally {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      setApiToken(null);
      setToken(null);
      setUser(null);
    }
  }, [user]);

  const refreshUser = useCallback(async () => {
    if (!token) {
      return;
    }
    const response = await api.me();
    setUser(response.data);
  }, [token]);

  const setLocation = useCallback(async (nextLocation: SavedLocation | null) => {
    if (nextLocation) {
      await SecureStore.setItemAsync(LOCATION_KEY, JSON.stringify(nextLocation));
    } else {
      await SecureStore.deleteItemAsync(LOCATION_KEY);
    }
    setLocationState(nextLocation);
  }, []);

  const completeOnboarding = useCallback(async () => {
    await SecureStore.setItemAsync('neybor.onboarding.complete', '1');
    setOnboardingComplete(true);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      ready,
      startupError,
      onboardingComplete,
      completeOnboarding,
      location,
      setLocation,
      signIn,
      signOut,
      refreshUser,
    }),
    [
      user,
      token,
      ready,
      startupError,
      onboardingComplete,
      completeOnboarding,
      location,
      setLocation,
      signIn,
      signOut,
      refreshUser,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider.');
  }
  return context;
}
