/**
 * Backward-compat shim — consumers keep calling useLeadsStore() unchanged.
 * State lives in useLeadQStore; API calls are made here so components stay clean.
 */
import { useLeadQStore } from './useLeadQStore';
import { api } from '../lib/api';
import type { StagedLead, StagedLeadCreate } from '../types';

export function useLeadsStore() {
  const stagedLeads = useLeadQStore((s) => s.stagedLeads);
  const isLoading = useLeadQStore((s) => s.isLoading);
  const error = useLeadQStore((s) => s.error);
  const setLoading = useLeadQStore((s) => s.setLoading);
  const setError = useLeadQStore((s) => s.setError);
  const clearError = useLeadQStore((s) => s.clearError);
  const addStagedLead = useLeadQStore((s) => s.addStagedLead);

  const fetchLeads = async () => {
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
  };

  const addLead = async (lead: StagedLeadCreate): Promise<StagedLead> => {
    const { data } = await api.post<StagedLead>('/api/v1/extension/leads', lead);
    addStagedLead(data);
    return data;
  };

  const markPromoted = (id: string) => {
    useLeadQStore.setState((state) => ({
      stagedLeads: state.stagedLeads.map((l) =>
        l.id === id ? { ...l, promoted: true } : l,
      ),
    }));
  };

  return {
    leads: stagedLeads,
    isLoading,
    error,
    fetchLeads,
    addLead,
    markPromoted,
    clearError,
  };
}
