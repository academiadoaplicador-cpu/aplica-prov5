import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** Superfície padrão de conteúdo: listas, formulários, blocos de informação. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-xl border border-slate-800 bg-slate-900/50 shadow-(--shadow-card)', className)}
      {...props}
    />
  );
}

interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Ícone Lucide (já instanciado, ex.: <Users />). */
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** Cabeçalho de card: título 15px semibold, descrição opcional, ações à direita. */
export function CardHeader({ title, description, icon, actions, className }: CardHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4 px-5 pt-5 pb-4 border-b border-slate-800/80', className)}>
      <div className="flex items-start gap-3 min-w-0">
        {icon && (
          <span className="mt-0.5 grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-slate-300 [&_svg]:size-4">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-white leading-6">{title}</h3>
          {description && <p className="text-sm text-slate-400 mt-0.5 leading-relaxed">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-800/80 bg-slate-950/30 rounded-b-xl', className)}
      {...props}
    />
  );
}

export default Card;
