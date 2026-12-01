import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Linha pequena acima do título (ex.: "Administração", link de voltar). */
  eyebrow?: ReactNode;
  actions?: ReactNode;
  /** Conteúdo abaixo (abas, filtros, avisos). */
  footer?: ReactNode;
  className?: string;
}

/**
 * Cabeçalho padrão de página: título 24px semibold, descrição em slate-400,
 * ações à direita no desktop e empilhadas no mobile.
 */
export default function PageHeader({ title, description, eyebrow, actions, footer, className }: PageHeaderProps) {
  return (
    <header className={cn('space-y-4', className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          {eyebrow && <div className="text-sm text-slate-400">{eyebrow}</div>}
          <h1 className="text-2xl font-semibold tracking-tight text-white leading-tight">{title}</h1>
          {description && <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">{description}</p>}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 [&>*]:max-sm:flex-1">{actions}</div>
        )}
      </div>
      {footer}
    </header>
  );
}
