import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { Tone } from './Badge';

interface EmptyStateProps {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Estado vazio: ícone, título, explicação e (de preferência) a próxima ação. */
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center px-6 py-12', className)}>
      {icon && (
        <span className="mb-4 grid place-items-center size-12 rounded-xl bg-slate-800/70 text-slate-400 ring-1 ring-slate-700/60 [&_svg]:size-5">
          {icon}
        </span>
      )}
      <p className="text-sm font-semibold text-white">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-400 leading-relaxed">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const alertStyles: Record<Exclude<Tone, 'neutral' | 'brand'>, { box: string; icon: ReactNode }> = {
  info: { box: 'border-sky-500/25 bg-sky-500/5 text-sky-200', icon: <Info className="text-sky-400" /> },
  success: { box: 'border-emerald-500/25 bg-emerald-500/5 text-emerald-200', icon: <CheckCircle2 className="text-emerald-400" /> },
  warning: { box: 'border-amber-500/25 bg-amber-500/5 text-amber-200', icon: <AlertTriangle className="text-amber-400" /> },
  danger: { box: 'border-red-500/25 bg-red-500/5 text-red-200', icon: <XCircle className="text-red-400" /> },
};

interface AlertProps {
  tone?: keyof typeof alertStyles;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Aviso inline (erro de carregamento, sucesso ao salvar, atenção). */
export function Alert({ tone = 'info', title, children, action, className }: AlertProps) {
  const s = alertStyles[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-lg border px-4 py-3 text-sm', s.box, className)}>
      <span className="mt-0.5 shrink-0 [&_svg]:size-4">{s.icon}</span>
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className="font-medium text-white">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'opacity-90')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

/** Bloco de carregamento (shimmer). Use no formato do conteúdo que vai chegar. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-slate-800/70', className)} />;
}

/** Spinner centralizado para áreas inteiras. Prefira Skeleton em listas. */
export function LoadingBlock({ label = 'Carregando…', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex items-center justify-center gap-3 py-12 text-sm text-slate-400', className)}>
      <span className="size-4 rounded-full border-2 border-slate-700 border-t-brand-500 animate-spin" />
      {label}
    </div>
  );
}
