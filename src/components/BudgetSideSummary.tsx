import type { ReactNode } from 'react';
import { formatCurrency } from '../lib/utils';
import { Card } from './ui';

export interface BudgetSideSummaryRow {
  label: string;
  value: ReactNode;
}

/**
 * Coluna lateral das calculadoras no desktop: total sempre à vista e um
 * resumo do que já foi preenchido nas etapas.
 */
export default function BudgetSideSummary({
  total,
  caption,
  rows,
}: {
  total: number;
  caption: string;
  rows: BudgetSideSummaryRow[];
}) {
  return (
    <aside className="hidden lg:block lg:sticky lg:top-6">
      <Card className="overflow-hidden">
        <div className="border-b border-slate-800/80 bg-slate-950/40 px-5 py-4">
          <p className="text-xs font-medium text-slate-400">Total do orçamento</p>
          <p className="mt-0.5 text-2xl font-semibold tracking-tight text-white tabular-nums">
            {formatCurrency(total)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{caption}</p>
        </div>
        <dl className="divide-y divide-slate-800/80 px-5 text-sm">
          {rows.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-400">{row.label}</dt>
              <dd className="min-w-0 truncate text-right text-slate-200 tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </aside>
  );
}
