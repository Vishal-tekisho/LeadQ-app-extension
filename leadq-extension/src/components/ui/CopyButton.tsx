import React, { useState } from 'react';
import { Check, ClipboardCopy } from 'lucide-react';

export interface CopyButtonProps {
  text: string;
  size?: 'sm' | 'md';
}

export function CopyButton({ text, size = 'sm' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const btnSize  = size === 'sm' ? 'p-1' : 'p-1.5';

  return (
    <button
      onClick={() => void handleCopy()}
      title={copied ? 'Copied!' : 'Copy'}
      className={[
        'shrink-0 rounded transition-colors',
        btnSize,
        copied
          ? 'text-green-400'
          : 'text-gray-500 hover:bg-gray-700 hover:text-gray-200',
      ].join(' ')}
    >
      {copied ? (
        <Check className={iconSize} />
      ) : (
        <ClipboardCopy className={iconSize} />
      )}
    </button>
  );
}
