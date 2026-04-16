import React, { useEffect } from 'react';
import { UserPlus, ArrowUpRight, Loader2 } from 'lucide-react';
import { useLeadsStore } from '../../store/leadsStore';
import { api } from '../../lib/api';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export function LeadsTab() {
  const { leads, isLoading, error, fetchLeads, markPromoted } = useLeadsStore();

  useEffect(() => {
    void fetchLeads();
  }, [fetchLeads]);

  const promote = async (id: string) => {
    await api.post(`/api/v1/extension/leads/${id}/promote`);
    markPromoted(id);
  };

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center text-gray-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading leads…
      </div>
    );
  }

  if (error) {
    return <p className="p-4 text-sm text-red-500">{error}</p>;
  }

  if (leads.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-2 text-gray-400">
        <UserPlus className="h-8 w-8" />
        <p className="text-sm">No staged leads yet</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-gray-100">
      {leads.map((lead) => (
        <li key={lead.id} className="flex items-start justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-gray-900">
              {lead.name ?? '(No name)'}
            </p>
            {lead.title && (
              <p className="truncate text-xs text-gray-500">
                {lead.title}
                {lead.company ? ` · ${lead.company}` : ''}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {lead.promoted ? (
              <Badge variant="success">Promoted</Badge>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void promote(lead.id)}
                title="Promote to contact"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
