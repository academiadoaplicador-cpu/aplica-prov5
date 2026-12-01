import { Check } from 'lucide-react';
import { cn } from '../lib/utils';
import type { BudgetAccent } from './budget-mobile/budgetMobileStyles';

export type BudgetFlowStep = {
  id: string;
  shortLabel: string;
  complete: boolean;
};

interface BudgetFlowStepperProps {
  steps: BudgetFlowStep[];
  activeStep: number;
  onStepChange: (index: number) => void;
  canGoToStep: (index: number) => boolean;
  /** Mantido por compatibilidade (o destaque é sempre a cor da marca). */
  accent?: BudgetAccent;
}

/** Etapas do orçamento (celular e desktop): uma etapa por vez, clique para voltar ou avançar. */
export default function BudgetFlowStepper({ steps, activeStep, onStepChange }: BudgetFlowStepperProps) {
  return (
    <nav aria-label="Etapas do orçamento" className="shrink-0">
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 shadow-(--shadow-card)">
        <ol className="flex items-start">
          {steps.map((step, index) => {
            const isCurrent = index === activeStep;
            // Só conta como concluída a etapa que já ficou para trás (não as que se completam sozinhas à frente).
            const isPast = step.complete && index < activeStep;
            const isReachable = index <= activeStep || steps.slice(0, index).every((s) => s.complete);
            const isLast = index === steps.length - 1;

            return (
              <li key={step.id} className="relative flex-1 min-w-0">
                {!isLast && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-4 left-[calc(50%+1.25rem)] right-[calc(-50%+1.25rem)] h-px',
                      index < activeStep || isPast ? 'bg-brand-500/60' : 'bg-slate-800',
                    )}
                  />
                )}
                <button
                  type="button"
                  aria-label={`Etapa ${index + 1}: ${step.shortLabel}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => onStepChange(index)}
                  className="relative flex w-full flex-col items-center gap-1.5 rounded-lg py-0.5 focus-visible:outline-2 focus-visible:outline-brand-500"
                >
                  <span
                    className={cn(
                      'grid place-items-center size-8 rounded-full text-xs font-semibold tabular-nums transition-colors',
                      isCurrent && 'bg-brand-600 text-white ring-4 ring-brand-500/20',
                      isPast && 'bg-brand-500/15 text-brand-300 ring-1 ring-inset ring-brand-500/30',
                      !isCurrent && !isPast && isReachable && 'bg-slate-900 text-slate-400 ring-1 ring-inset ring-slate-700',
                      !isCurrent && !isPast && !isReachable && 'bg-slate-950 text-slate-600 ring-1 ring-inset ring-slate-800',
                    )}
                  >
                    {isPast ? <Check size={14} strokeWidth={2.5} /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      'text-xs truncate max-w-full px-0.5',
                      isCurrent ? 'font-medium text-white' : isPast ? 'text-slate-300' : 'text-slate-500',
                    )}
                  >
                    {step.shortLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
