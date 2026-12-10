import { Loader2 } from 'lucide-react';

export function Spinner({ size = 'md', className = '' }) {
  const sizeClass =
    size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  return (
    <Loader2
      className={`animate-spin shrink-0 ${sizeClass} ${className}`}
      aria-hidden="true"
    />
  );
}
