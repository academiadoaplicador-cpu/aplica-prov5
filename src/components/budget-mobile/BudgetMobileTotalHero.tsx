import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { formatCurrency } from '../../lib/utils';
import { inputClass } from '../ui/Field';
import Badge from '../ui/Badge';
import { cn } from '../../lib/utils';
import type { BudgetAccent } from './budgetMobileStyles';

interface BudgetMobileTotalHeroProps {
  total: number;
  label?: string;
  /** Mantido por compatibilidade (o destaque é sempre a cor da marca). */
  accent?: BudgetAccent;
  isOverridden?: boolean;
  onChangeOverride?: (value: number | null) => void;
}

/** Total do item no mobile (no desktop o resumo mostra o próprio bloco). Toque para ajustar o valor. */
export default function BudgetMobileTotalHero({
  total,
  label = 'Total sugerido',
  isOverridden = false,
  onChangeOverride,
}: BudgetMobileTotalHeroProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const startEditing = () => {
    setDraft(total ? total.toFixed(2) : '');
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    if (!onChangeOverride) return;
    const parsed = parseFloat(draft.replace(',', '.'));
    onChangeOverride(Number.isNaN(parsed) ? null : Math.round(parsed * 100) / 100);
  };

  return (
    <div className="lg:hidden rounded-lg border border-brand-500/25 bg-brand-500/[0.06] p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-300">{label}</p>
        {isOverridden && !editing && <Badge tone="brand">Valor ajustado</Badge>}
      </div>
      {editing ? (
        <input
          type="number"
          inputMode="decimal"
          autoFocus
          aria-label={label}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') setEditing(false);
          }}
          className={cn(inputClass, 'mt-2 h-12 text-2xl font-semibold tabular-nums')}
        />
      ) : (
        <button
          type="button"
          onClick={onChangeOverride ? startEditing : undefined}
          className="group mt-1 flex w-full items-center justify-between gap-2 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        >
          <span className="text-3xl font-semibold tracking-tight text-white tabular-nums">
            {formatCurrency(total)}
          </span>
          {onChangeOverride && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 group-hover:text-slate-200">
              <Pencil size={14} />
              Editar
            </span>
          )}
        </button>
      )}
      {isOverridden && onChangeOverride && !editing && (
        <button
          type="button"
          onClick={() => onChangeOverride(null)}
          className="mt-2 text-xs text-brand-400 underline-offset-4 hover:text-brand-300 hover:underline"
        >
          Restaurar valor sugerido
        </button>
      )}
    </div>
  );
}
