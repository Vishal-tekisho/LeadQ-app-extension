import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';

export interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'info';
  duration?: number;
  onDismiss?: () => void;
}

const typeConfig = {
  success: { bg: 'bg-green-900 border-green-700', text: 'text-green-200', Icon: CheckCircle2 },
  error:   { bg: 'bg-red-900 border-red-700',     text: 'text-red-200',   Icon: XCircle      },
  info:    { bg: 'bg-blue-900 border-blue-700',    text: 'text-blue-200',  Icon: Info         },
} as const;

export function Toast({ message, type = 'info', duration = 3000, onDismiss }: ToastProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 16);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const slideOutAt   = Math.max(0, duration - 300);
    const hideTimer    = setTimeout(() => setVisible(false), slideOutAt);
    const dismissTimer = setTimeout(() => onDismiss?.(), duration);
    return () => { clearTimeout(hideTimer); clearTimeout(dismissTimer); };
  }, [duration, onDismiss]);

  const { bg, text, Icon } = typeConfig[type];

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'fixed bottom-4 left-2 right-2 z-50',
        'flex items-center gap-2 rounded-lg border px-3 py-2.5 shadow-lg',
        'transition-all duration-300',
        bg,
        visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0',
      ].join(' ')}
    >
      <Icon className={['h-4 w-4 shrink-0', text].join(' ')} />
      <p className={['text-xs font-medium', text].join(' ')}>{message}</p>
    </div>
  );
}
