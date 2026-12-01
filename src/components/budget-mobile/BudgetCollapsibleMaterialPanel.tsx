import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Material } from '../../types';
import { cn } from '../../lib/utils';
import type { BudgetAccent } from './budgetMobileStyles';

interface BudgetCollapsibleMaterialPanelProps {
  /** Mantido por compatibilidade (o destaque é sempre a cor da marca). */
  accent: BudgetAccent;
  step: number;
  title: string;
  description?: string;
  /** Classes do card (visibilidade da etapa, borda, padding p-4 sm:p-5). */
  panelClassName: string;
  selectedMaterial?: Material;
  isExpanded: boolean;
  alwaysExpanded?: boolean;
  onToggle: () => void;
  children: ReactNode;
}

const stepBadgeClass =
  'mt-0.5 grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-sm font-semibold text-slate-300 tabular-nums';

/**
 * Etapa "Material" das calculadoras. Recolhível depois que o material é escolhido
 * (mostra marca e linha no cabeçalho); sempre aberta quando é a etapa ativa.
 */
export default function BudgetCollapsibleMaterialPanel({
  step,
  title,
  description,
  panelClassName,
  selectedMaterial,
  isExpanded,
  alwaysExpanded = false,
  onToggle,
  children,
}: BudgetCollapsibleMaterialPanelProps) {
  const panelOpen = alwaysExpanded || isExpanded;
  const materialSummary = selectedMaterial
    ? [selectedMaterial.brand, selectedMaterial.line].filter(Boolean).join(' · ')
    : null;
  const subtitle = !panelOpen && materialSummary ? materialSummary : description;

  const headerText = (
    <div className="min-w-0 flex-1">
      <h3 className="text-[15px] font-semibold text-white leading-6">{title}</h3>
      {subtitle && (
        <p className={cn('text-sm mt-0.5 leading-relaxed', !panelOpen && materialSummary ? 'truncate text-slate-300' : 'text-slate-400')}>
          {subtitle}
        </p>
      )}
    </div>
  );

  // Borda do cabeçalho de ponta a ponta, como no CardHeader (o card tem p-4 sm:p-5).
  const headerFrame = cn(
    '-mx-4 -mt-4 px-4 pt-4 sm:-mx-5 sm:-mt-5 sm:px-5 sm:pt-5',
    panelOpen ? 'pb-4 mb-4 border-b border-slate-800/80' : '-mb-4 pb-4 sm:-mb-5 sm:pb-5',
  );

  return (
    <section className={panelClassName}>
      {alwaysExpanded ? (
        <div className={cn(headerFrame, 'flex items-start gap-3')}>
          <span className={stepBadgeClass}>{step}</span>
          {headerText}
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isExpanded}
          className={cn(
            headerFrame,
            'w-[calc(100%+2rem)] sm:w-[calc(100%+2.5rem)] flex items-start gap-3 text-left transition-colors hover:bg-slate-800/30',
            'rounded-t-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500',
            !panelOpen && 'rounded-b-xl',
          )}
        >
          <span className={stepBadgeClass}>{step}</span>
          {headerText}
          <span className="mt-1 inline-flex items-center gap-1 shrink-0 text-xs font-medium text-slate-400">
            {isExpanded ? 'Recolher' : 'Alterar'}
            <ChevronDown size={16} className={cn('transition-transform duration-200', isExpanded && 'rotate-180')} />
          </span>
        </button>
      )}

      {panelOpen && <div className="relative z-20 space-y-4">{children}</div>}
    </section>
  );
}
