import { ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import Button from './ui/Button';
import type { BudgetAccent } from './budget-mobile/budgetMobileStyles';

interface BudgetWizardNavBarProps {
  activeStep: number;
  totalSteps: number;
  stepLabel: string;
  total: number;
  showTotal: boolean;
  canGoBack: boolean;
  canGoNext: boolean;
  onBack: () => void;
  onNext: () => void;
  /** Mantido por compatibilidade (o destaque é sempre a cor da marca). */
  accent?: BudgetAccent;
}

/**
 * Barra fixa das calculadoras no mobile (acima da navegação inferior):
 * voltar, total do orçamento sempre à vista e avançar.
 */
export default function BudgetWizardNavBar({
  activeStep,
  totalSteps,
  stepLabel,
  total,
  showTotal,
  canGoBack,
  canGoNext,
  onBack,
  onNext,
}: BudgetWizardNavBarProps) {
  const isLastStep = activeStep === totalSteps - 1;

  return (
    <div className="border-t border-slate-800/70 px-3 py-2.5" aria-live="polite">
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="icon"
          onClick={onBack}
          disabled={!canGoBack}
          aria-label="Etapa anterior"
          className="size-11 shrink-0"
        >
          <ChevronLeft />
        </Button>

        <div className="flex-1 min-w-0 px-1 text-center">
          {showTotal ? (
            <>
              <p className="text-xs text-slate-400 truncate">Total · {stepLabel}</p>
              <p className="text-lg font-semibold leading-tight text-white tabular-nums truncate">
                {formatCurrency(total)}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs text-slate-400 tabular-nums">
                Etapa {activeStep + 1} de {totalSteps}
              </p>
              <p className="text-sm font-medium leading-tight text-white truncate">{stepLabel}</p>
            </>
          )}
        </div>

        {!isLastStep ? (
          <Button
            variant="primary"
            onClick={onNext}
            disabled={!canGoNext}
            iconRight={<ChevronRight />}
            className="h-11 shrink-0 pr-3"
          >
            Próximo
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() =>
              document.getElementById('budget-summary')?.scrollIntoView({ behavior: 'smooth', block: 'end' })
            }
            iconRight={<ArrowDown />}
            className="h-11 shrink-0 pr-3"
          >
            Finalizar
          </Button>
        )}
      </div>

    </div>
  );
}
