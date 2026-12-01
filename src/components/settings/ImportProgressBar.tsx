import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

interface ImportProgressBarProps {
  progress: number;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export default function ImportProgressBar({
  progress,
  label,
  size = 'md',
  className,
}: ImportProgressBarProps) {
  if (progress <= 0) return null;
  const value = Math.min(progress, 100);

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-slate-400">{label || 'Processando…'}</span>
        <span className="font-medium text-slate-200 tabular-nums">{Math.round(progress)}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
        aria-label={label || 'Processando'}
        className={cn('rounded-full bg-slate-800 overflow-hidden', size === 'sm' ? 'h-1.5' : 'h-2')}
      >
        {size === 'sm' ? (
          <div
            className="h-full rounded-full bg-brand-500 transition-all duration-200"
            style={{ width: `${value}%` }}
          />
        ) : (
          <motion.div
            className="h-full rounded-full bg-brand-500"
            initial={{ width: 0 }}
            animate={{ width: `${value}%` }}
            transition={{ ease: 'easeOut', duration: 0.25 }}
          />
        )}
      </div>
    </div>
  );
}
