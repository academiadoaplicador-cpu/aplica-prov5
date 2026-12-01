import { cn } from '../../lib/utils';
import { inputClass, labelClass } from '../ui/Field';

/**
 * Mantido por compatibilidade: as duas calculadoras passam `accent`, mas o
 * design system usa uma só cor de destaque (brand) — os dois valores resultam
 * no mesmo visual.
 */
export type BudgetAccent = 'indigo' | 'emerald';

const brandAccent = {
  badge: 'bg-brand-500/10 text-brand-300 border border-brand-500/25',
  panelBorder: 'border-slate-800',
  panelGlow: '',
  label: 'text-brand-400',
  progressFill: 'bg-brand-500',
  ring: 'ring-brand-500/30',
  stepActive: 'bg-brand-600 text-white',
} as const;

const accentMap = {
  indigo: brandAccent,
  emerald: brandAccent,
} as const;

export function getBudgetAccentStyles(accent: BudgetAccent) {
  return accentMap[accent];
}

/** Card de etapa do orçamento (mesma superfície do <Card> do design system). */
export function mobileStepPanelClass(_accent: BudgetAccent, visibilityClass: string) {
  return cn(
    visibilityClass,
    'rounded-xl border border-slate-800 bg-slate-900/50 p-4 sm:p-5 shadow-(--shadow-card)',
  );
}

/** Rótulo de campo — igual ao <Label> do design system. */
export const mobileFieldLabel = labelClass;

/** Campo de texto — igual ao <Input>; um pouco mais alto no mobile para o toque. */
export const mobileFieldInput = cn(inputClass, 'h-11 lg:h-10');

/** Select nativo com espaço para o chevron à direita. */
export const mobileSelectInput = cn(mobileFieldInput, 'appearance-none pr-9 min-w-0 cursor-pointer');
