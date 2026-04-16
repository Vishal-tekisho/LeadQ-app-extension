import React from 'react';

interface CreditsIndicatorProps {
  credits: number | null;
}

export function CreditsIndicator({ credits }: CreditsIndicatorProps) {
  const lowCredits = typeof credits === 'number' && credits <= 10;

  return (
    <div
      className={[
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
        lowCredits
          ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
          : 'border-green-500/30 bg-green-500/10 text-green-300',
      ].join(' ')}
      title="Remaining credits"
    >
      Credits: {typeof credits === 'number' ? credits : '--'}
    </div>
  );
}

export default CreditsIndicator;
