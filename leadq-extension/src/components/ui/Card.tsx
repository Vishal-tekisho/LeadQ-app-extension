import React from 'react';

export interface CardProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function Card({ title, children, className = '' }: CardProps) {
  return (
    <div
      className={[
        'rounded-lg bg-gray-800 border border-gray-700 p-3',
        className,
      ].join(' ')}
    >
      {title && (
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          {title}
        </p>
      )}
      {children}
    </div>
  );
}
