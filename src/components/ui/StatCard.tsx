import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { toneClasses, type Tone } from './Badge';

interface StatCardProps {
  label: ReactNode;
  value: ReactNode;
  /** Texto auxiliar abaixo do valor. */
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  onClick?: () => void;
  className?: string;
}

/** Indicador (KPI): rótulo, valor grande em tabular-nums, dica opcional. */
export default function StatCard({ label, value, hint, icon, tone = 'neutral', onClick, className }: StatCardProps) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'rounded-xl border border-slate-800 bg-slate-900/50 p-5 text-left shadow-(--shadow-card)',
        onClick && 'transition-colors hover:border-slate-700 hover:bg-slate-900/80 cursor-pointer',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-400">{label}</p>
        {icon && (
          <span className={cn('grid place-items-center size-8 shrink-0 rounded-lg [&_svg]:size-4', toneClasses[tone].icon)}>
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-white tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Comp>
  );
}
