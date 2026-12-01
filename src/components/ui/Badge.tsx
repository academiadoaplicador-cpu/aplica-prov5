import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export const toneClasses: Record<Tone, { badge: string; dot: string; icon: string; text: string }> = {
  neutral: {
    badge: 'bg-slate-800/80 text-slate-300 ring-slate-700/60',
    dot: 'bg-slate-400',
    icon: 'bg-slate-800 text-slate-300',
    text: 'text-slate-300',
  },
  brand: {
    badge: 'bg-brand-500/10 text-brand-300 ring-brand-500/25',
    dot: 'bg-brand-400',
    icon: 'bg-brand-500/10 text-brand-400',
    text: 'text-brand-400',
  },
  success: {
    badge: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25',
    dot: 'bg-emerald-400',
    icon: 'bg-emerald-500/10 text-emerald-400',
    text: 'text-emerald-400',
  },
  warning: {
    badge: 'bg-amber-500/10 text-amber-300 ring-amber-500/25',
    dot: 'bg-amber-400',
    icon: 'bg-amber-500/10 text-amber-400',
    text: 'text-amber-400',
  },
  danger: {
    badge: 'bg-red-500/10 text-red-300 ring-red-500/25',
    dot: 'bg-red-400',
    icon: 'bg-red-500/10 text-red-400',
    text: 'text-red-400',
  },
  info: {
    badge: 'bg-sky-500/10 text-sky-300 ring-sky-500/25',
    dot: 'bg-sky-400',
    icon: 'bg-sky-500/10 text-sky-400',
    text: 'text-sky-400',
  },
};

interface BadgeProps {
  tone?: Tone;
  /** Bolinha colorida antes do texto (status). */
  dot?: boolean;
  icon?: ReactNode;
  size?: 'sm' | 'md';
  className?: string;
  children: ReactNode;
}

/** Etiqueta de status/categoria. Texto em caixa normal (não usar uppercase). */
export default function Badge({ tone = 'neutral', dot, icon, size = 'sm', className, children }: BadgeProps) {
  const t = toneClasses[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md font-medium ring-1 ring-inset whitespace-nowrap [&_svg]:size-3',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm',
        t.badge,
        className,
      )}
    >
      {dot && <span className={cn('size-1.5 rounded-full shrink-0', t.dot)} />}
      {icon}
      {children}
    </span>
  );
}

/** Mapeia os status de orçamento usados no sistema para um tom. */
export function budgetStatusTone(status: string): Tone {
  const s = status.toLowerCase();
  // Ordem importa: "Proposta aguardando aceite" é atenção, não sucesso.
  if (s.includes('cancel') || s.includes('recus') || s.includes('expir')) return 'danger';
  if (s.includes('pend') || s.includes('negoc') || s.includes('aguard')) return 'warning';
  if (s.includes('finaliz') || s.includes('aprov') || s.includes('conclu') || s.includes('aceit')) return 'success';
  return 'neutral';
}
