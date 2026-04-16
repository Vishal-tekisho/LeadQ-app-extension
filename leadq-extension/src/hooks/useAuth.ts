import { useLeadQStore } from '../store/useLeadQStore';

/**
 * Convenience hook for auth state.
 * Hydration from chrome.storage.local is handled by zustand/persist
 * automatically when the popup opens — no manual useEffect needed.
 */
export function useAuth() {
  const token = useLeadQStore((s) => s.token);
  const user = useLeadQStore((s) => s.user);
  const isAuthenticated = useLeadQStore((s) => s.isAuthenticated);
  const setAuth = useLeadQStore((s) => s.setAuth);
  const clearAuth = useLeadQStore((s) => s.clearAuth);

  return { token, user, isAuthenticated, setAuth, clearAuth };
}
