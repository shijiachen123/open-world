'use client';

import * as React from 'react';
import {cn} from '@/lib/utils';

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number | null;
}

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(({className, value, ...props}, ref) => {
  const v = Math.min(100, Math.max(0, value ?? 0));
  return (
    <div
      ref={ref}
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('relative h-4 w-full overflow-hidden rounded-full bg-secondary', className)}
      {...props}
    >
      <div className="h-full bg-primary transition-[width] duration-300 ease-out" style={{width: `${v}%`}} />
    </div>
  );
});
Progress.displayName = 'Progress';

export {Progress};
