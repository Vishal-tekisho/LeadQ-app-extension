import { useCallback } from 'react';
import { useLeadQStore } from '../store/useLeadQStore';
import { api } from '../lib/api';
import type { StagedLeadCreate, StagedLead } from '../types';

export function useLeads() {
  const stagedLeads = useLeadQStore((s) => s.stagedLeads);
  const isLoading = useLeadQStore((s) => s.isLoading);
  const error = useLeadQStore((s) => s.error);
  const setLoading = useLeadQStore((s) => s.setLoading);
  const setError = useLeadQStore((s) => s.setError);
  const clearError = useLeadQStore((s) => s.clearError);
  const addStagedLead = useLeadQStore((s) => s.addStagedLead);
  const markPromoted = useLeadQStore.getState;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<StagedLead[]>('/api/v1/extension/leads');
      useLeadQStore.setState({ stagedLeads: data });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [setLoading, setError]);

  const save = useCallback(
    async (lead: StagedLeadCreate): Promise<StagedLead> => {
      const { data } = await api.post<StagedLead>('/api/v1/extension/leads', lead);
      addStagedLead(data);
      return data;
    },
    [addStagedLead],
  );

  const promote = useCallback((id: string) => {
    useLeadQStore.setState((state) => ({
      stagedLeads: state.stagedLeads.map((l) =>
        l.id === id ? { ...l, promoted: true } : l,
      ),
    }));
  }, []);

  return { leads: stagedLeads, isLoading, error, refresh, save, promote, clearError };
}
