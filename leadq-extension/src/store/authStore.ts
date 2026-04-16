/**
 * Backward-compat shim — consumers keep calling useAuthStore() unchanged.
 * All state now lives in useLeadQStore (persisted via zustand/middleware).
 */
import { useLeadQStore } from './useLeadQStore';
import type { User } from '../types';

export function useAuthStore() {
  const token = useLeadQStore((s) => s.token);
  const user = useLeadQStore((s) => s.user);
  const isAuthenticated = useLeadQStore((s) => s.isAuthenticated);
  const setAuth = useLeadQStore((s) => s.setAuth);
  const clearAuth = useLeadQStore((s) => s.clearAuth);

  return {
    token,
    user,
    isAuthenticated,
    /** @deprecated use setAuth(token, user) directly */
    setToken: (t: string) => setAuth(t, null),
    setAuth: (t: string, u: User | null) => setAuth(t, u),
    clearToken: clearAuth,
    clearAuth,
  };
}
