import type { BudgetAccent } from './budgetMobileStyles';

interface BudgetMobileStepHeaderProps {
  step: number;
  title: string;
  description?: string;
  /** Mantido por compatibilidade (o destaque é sempre a cor da marca). */
  accent?: BudgetAccent;
}

/** Cabeçalho da etapa no mobile: número da etapa, título e uma linha de ajuda. */
export default function BudgetMobileStepHeader({ step, title, description }: BudgetMobileStepHeaderProps) {
  return (
    <div className="lg:hidden mb-4 flex items-start gap-3">
      <span className="mt-0.5 grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-sm font-semibold text-slate-300 tabular-nums">
        {step}
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-white leading-6">{title}</h2>
        {description && <p className="text-sm text-slate-400 mt-0.5 leading-relaxed">{description}</p>}
      </div>
    </div>
  );
}
