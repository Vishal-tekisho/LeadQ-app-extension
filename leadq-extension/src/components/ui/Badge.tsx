import React from 'react';

export type BadgeVariant = 'linkedin' | 'website' | 'manual' | 'success' | 'warning' | 'error';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  linkedin: 'bg-blue-900/60 text-blue-300',
  website:  'bg-yellow-900/60 text-yellow-300',
  manual:   'bg-gray-700 text-gray-300',
  success:  'bg-green-900/60 text-green-300',
  warning:  'bg-amber-900/60 text-amber-300',
  error:    'bg-red-900/60 text-red-300',
};

export function Badge({ variant = 'manual', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-medium',
        variantClasses[variant],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}
