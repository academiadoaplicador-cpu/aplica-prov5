import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** Título pequeno de seção dentro de uma página/card (substitui os rótulos mono/uppercase antigos). */
export default function SectionLabel({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 mb-3', className)}>
      <h2 className="text-sm font-semibold text-slate-200">{children}</h2>
      {action}
    </div>
  );
}
