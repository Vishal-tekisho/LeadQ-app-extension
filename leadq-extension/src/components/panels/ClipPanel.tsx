import React, { useState } from 'react';
import { Clipboard, CheckCircle2 } from 'lucide-react';
import { MESSAGE_TYPES } from '../../lib/constants';
import { useLeadsStore } from '../../store/leadsStore';
import { Button } from '../ui/Button';
import type { StagedLeadCreate } from '../../types';

/** Shape the content scripts return */
interface ClipResponse {
  success: boolean;
  data?: Partial<StagedLeadCreate>;
  error?: string;
}

export function ClipPanel() {
  const { addLead } = useLeadsStore();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clip = async () => {
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      // Ask content script to scrape the current page
      const res = await browser.runtime.sendMessage({
        type: MESSAGE_TYPES.CLIP_PAGE,
        payload: {},
      }) as ClipResponse;

      if (!res?.success) {
        throw new Error(res?.error ?? 'Failed to clip page');
      }

      // Merge scraped data with required defaults before saving
      const lead: StagedLeadCreate = {
        name: res.data?.name ?? '(Clipped lead)',
        source: res.data?.source ?? 'website',
        ...res.data,
      };
      await addLead(lead);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border-b border-gray-100 px-4 py-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500">Save the current page as a lead</p>
        <Button size="sm" onClick={() => void clip()} isLoading={loading}>
          {success ? (
            <>
              <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-green-500" />
              Saved
            </>
          ) : (
            <>
              <Clipboard className="mr-1 h-3.5 w-3.5" />
              Clip
            </>
          )}
        </Button>
      </div>
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

