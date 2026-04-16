import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, Mail, Search } from 'lucide-react';

type RevealStatus = 'idle' | 'loading' | 'revealed' | 'unavailable' | 'error';

interface RevealButtonProps {
  status: RevealStatus;
  value?: string;
  label?: string;
  onClick: () => void;
}

export function RevealButton({ status, value, label = 'Reveal', onClick }: RevealButtonProps) {
  if (status === 'revealed') {
    return (
      <div className="flex items-center gap-1 rounded border border-green-500/30 bg-green-500/10 px-2 py-1 text-[11px] text-green-300">
        <CheckCircle2 className="h-3 w-3" />
        <span className="font-mono">{value ?? 'Revealed'}</span>
      </div>
    );
  }

  if (status === 'unavailable') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-gray-600 bg-gray-800 px-2 py-1 text-[11px] text-gray-400">
        <Search className="h-3 w-3" /> Not found
      </span>
    );
  }

  if (status === 'error') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1 rounded border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] text-red-300 hover:bg-red-500/20"
      >
        <AlertCircle className="h-3 w-3" /> Retry
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={status === 'loading'}
      className="inline-flex items-center gap-1 rounded bg-green-600 px-2 py-1 text-[11px] font-medium text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {status === 'loading' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />}
      {status === 'loading' ? 'Revealing...' : label}
    </button>
  );
}

export default RevealButton;
