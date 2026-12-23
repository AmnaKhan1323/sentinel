'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  sm: 'h-4 w-4 border-2',
  md: 'h-8 w-8 border-2',
  lg: 'h-12 w-12 border-[3px]',
};

export default function Spinner({ size = 'md', className }: SpinnerProps) {
  return (
    <div
      className={cn(
        'animate-spin rounded-full border-sentinel-accent border-t-transparent',
        sizeMap[size],
        className
      )}
    />
  );
}

export function FullPageSpinner({ onRetry }: { onRetry?: () => void }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="flex items-center justify-center min-h-[400px] px-4">
      <div className="flex flex-col items-center gap-3 text-center max-w-sm">
        <Spinner size="lg" />
        <p className="text-sentinel-text-muted text-sm" role="status">
          {slow
            ? 'Waking the demo server — the free-tier backend sleeps when idle, so the first load can take up to a minute. Hang tight, it retries automatically.'
            : 'Loading...'}
        </p>
        {slow && onRetry && (
          <button
            onClick={onRetry}
            className="mt-1 px-4 py-2 rounded-lg bg-sentinel-accent/10 border border-sentinel-accent/30 text-sm font-medium text-sentinel-accent hover:bg-sentinel-accent/20 transition-colors"
          >
            Retry now
          </button>
        )}
      </div>
    </div>
  );
}
