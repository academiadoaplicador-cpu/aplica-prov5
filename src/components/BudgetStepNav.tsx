import { ArrowLeft, ArrowRight } from 'lucide-react';
import Button from './ui/Button';
import type { BudgetFlowStep } from './BudgetFlowStepper';

/**
 * Voltar / Continuar no fim da etapa (desktop). No celular a mesma navegação
 * fica na barra fixa inferior (BudgetWizardNavBar).
 */
export default function BudgetStepNav({
  steps,
  activeStep,
  onBack,
  onNext,
}: {
  steps: BudgetFlowStep[];
  activeStep: number;
  onBack: () => void;
  onNext: () => void;
}) {
  const isFirst = activeStep === 0;
  const isLast = activeStep >= steps.length - 1;
  const next = steps[activeStep + 1];

  return (
    <div className="hidden items-center justify-between gap-3 border-t border-slate-800/80 pt-5 lg:flex">
      {isFirst ? (
        <span />
      ) : (
        <Button variant="secondary" icon={<ArrowLeft />} onClick={onBack}>
          Voltar
        </Button>
      )}
      {!isLast && next && (
        <Button variant="primary" iconRight={<ArrowRight />} onClick={onNext}>
          Continuar para {next.shortLabel.toLowerCase()}
        </Button>
      )}
    </div>
  );
}
