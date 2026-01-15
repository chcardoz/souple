import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  children: ReactNode;
}

/**
 * Card component for grouping content.
 */
export function Card({ title, children, className = '', ...props }: CardProps) {
  return (
    <div className={`bg-white rounded-xl shadow-md overflow-hidden ${className}`} {...props}>
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="text-xl font-semibold text-gray-800">{title}</h2>
      </div>
      <div className="px-6 py-4">{children}</div>
    </div>
  );
}
