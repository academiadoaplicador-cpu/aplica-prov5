import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface PagePanelProps {
  children: ReactNode;
  className?: string;
}

/** Painel de conteúdo abaixo do cabeçalho (lista, formulários, etc.) */
export default function PagePanel({ children, className }: PagePanelProps) {
  return (
    <section
      className={cn('rounded-xl border border-slate-800 bg-slate-900/50 shadow-(--shadow-card) overflow-hidden', className)}
    >
      {children}
    </section>
  );
}
