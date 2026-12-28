import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '../lib/api';

export interface User {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

export function formatAuthUserLabel(user: User): string {
  if (user.name && user.email && user.name !== user.email) {
    return `${user.name} (${user.email})`;
  }
  return user.email || user.name || user.id;
}

interface AuthState {
  token: string | null;
  user: User | null;
  sessionUser: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  setToken: (token: string) => void;
  clearAuth: () => Promise<void>;
  fetchUser: () => Promise<void>;
  bootstrap: (bootstrapToken: string, email: string, name: string) => Promise<string>;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      sessionUser: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      setToken: (token: string) => {
        api.setToken(token);
        set({ token, isAuthenticated: true });
      },

      clearAuth: async () => {
        api.setToken(null);
        try {
          await api.logout();
        } catch {
          // Ignore when no browser session cookie is active or already expired.
        }
        set({
          token: null,
          user: null,
          sessionUser: null,
          isAuthenticated: false,
          error: null,
        });
      },

      fetchUser: async () => {
        const { token } = get();

        set({ isLoading: true, error: null });
        if (token) {
          api.setToken(token);
          const [tokenResult, sessionResult] = await Promise.allSettled([
            api.getMe(),
            api.getSessionMe(),
          ]);
          const sessionUser =
            sessionResult.status === 'fulfilled' ? sessionResult.value : null;

          if (tokenResult.status === 'fulfilled') {
            set({
              user: tokenResult.value,
              sessionUser,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
          } else {
            const err = tokenResult.reason;
            set({
              error: err instanceof Error ? err.message : 'Failed to fetch user',
              user: null,
              sessionUser,
              isAuthenticated: false,
              isLoading: false,
            });
          }
          return;
        }

        api.setToken(null);
        try {
          const sessionUser = await api.getSessionMe();
          set({
            user: sessionUser,
            sessionUser,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } catch {
          // A missing cookie session on initial load is the normal signed-out state.
          set({
            error: null,
            user: null,
            sessionUser: null,
            isLoading: false,
            isAuthenticated: false,
          });
        }
      },

      bootstrap: async (bootstrapToken: string, email: string, name: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await api.bootstrap({
            token: bootstrapToken,
            email,
            name,
          });

          api.setToken(response.api_token);
          set({
            token: response.api_token,
            isAuthenticated: true,
            isLoading: false,
            user: {
              id: response.user_id,
              email,
              name,
              roles: ['admin'],
            },
          });

          return response.api_token;
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Bootstrap failed';
          set({ error: message, isLoading: false });
          throw err;
        }
      },
    }),
    {
      name: 'fold-auth',
      partialize: (state) => ({ token: state.token }),
      onRehydrateStorage: () => (state) => {
        // After hydration, sync token to API client and set isAuthenticated
        if (state?.token) {
          api.setToken(state.token);
          state.isAuthenticated = true;
        }
      },
    }
  )
);
