import { Check, ChevronDown } from 'lucide-react';
import { PaymentMethod, PaymentTerms } from '../types';
import { cn, formatCurrency } from '../lib/utils';
import { MAX_CREDIT_INSTALLMENTS, PAYMENT_METHODS } from '../constants/paymentMethods';
import { inputClass, labelClass } from './ui';

type Accent = 'indigo' | 'emerald';

/**
 * O design system usa uma só cor de destaque (brand) para seleção; `accent`
 * continua aceito por compatibilidade, mas os dois valores têm o mesmo visual.
 */
const ACCENT: Record<Accent, { on: string; box: string; segment: string }> = {
  indigo: {
    on: 'border-brand-500/50 bg-brand-500/10 text-white',
    box: 'border-brand-500 bg-brand-500 text-white',
    segment: 'bg-slate-700/70 text-white shadow-sm',
  },
  emerald: {
    on: 'border-brand-500/50 bg-brand-500/10 text-white',
    box: 'border-brand-500 bg-brand-500 text-white',
    segment: 'bg-slate-700/70 text-white shadow-sm',
  },
};

const INSTALLMENT_OPTIONS = Array.from({ length: MAX_CREDIT_INSTALLMENTS }, (_, i) => i + 1);

/**
 * Formas de pagamento (Pix, débito, crédito, boleto), parcelamento do crédito e
 * observações livres. Nenhuma forma é obrigatória.
 */
export default function PaymentTermsEditor({
  value,
  onChange,
  accent = 'indigo',
  total,
}: {
  value: PaymentTerms;
  onChange: (next: PaymentTerms) => void;
  accent?: Accent;
  /** Valor do orçamento, para mostrar o valor da parcela sem juros. */
  total?: number;
}) {
  const tone = ACCENT[accent];
  const hasCredit = value.methods.includes('credito');
  const installments = value.creditInstallments;

  const toggle = (method: PaymentMethod) => {
    const methods = value.methods.includes(method)
      ? value.methods.filter((m) => m !== method)
      : PAYMENT_METHODS.map((m) => m.id).filter((id) => id === method || value.methods.includes(id));
    onChange({ ...value, methods });
  };

  return (
    <div className="space-y-4">
      <div>
        <p className={labelClass}>Formas aceitas</p>
        <div className="grid grid-cols-2 gap-2">
          {PAYMENT_METHODS.map((method) => {
            const checked = value.methods.includes(method.id);
            return (
              <button
                key={method.id}
                type="button"
                onClick={() => toggle(method.id)}
                aria-pressed={checked}
                className={cn(
                  'flex items-center gap-2.5 h-11 px-3 rounded-lg border text-left text-sm font-medium transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
                  checked
                    ? tone.on
                    : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-600 hover:text-white',
                )}
              >
                <span
                  className={cn(
                    'size-4 rounded border flex items-center justify-center shrink-0 transition-colors',
                    checked ? tone.box : 'border-slate-600',
                  )}
                >
                  {checked && <Check size={12} strokeWidth={3} />}
                </span>
                {method.label}
              </button>
            );
          })}
        </div>
      </div>

      {hasCredit && (
        <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 space-y-3">
          <label className="flex items-center justify-between gap-3 text-sm text-slate-300">
            <span>Parcelamento no crédito</span>
            <span className="relative shrink-0">
              <select
                value={installments}
                onChange={(e) => onChange({ ...value, creditInstallments: Number(e.target.value) })}
                className={cn(inputClass, 'w-auto appearance-none pr-9 cursor-pointer')}
              >
                {INSTALLMENT_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? 'Só à vista' : `Até ${n}x`}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
            </span>
          </label>

          {installments > 1 && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-900 ring-1 ring-slate-800">
                {[
                  { free: true, label: 'Sem juros' },
                  { free: false, label: 'Com juros' },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => onChange({ ...value, creditInterestFree: option.free })}
                    aria-pressed={value.creditInterestFree === option.free}
                    className={cn(
                      'h-9 rounded-md text-sm font-medium transition-colors',
                      value.creditInterestFree === option.free
                        ? tone.segment
                        : 'text-slate-400 hover:text-white',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500">
                {value.creditInterestFree
                  ? total && total > 0
                    ? `${installments}x de ${formatCurrency(total / installments)} sem juros.`
                    : `Em até ${installments}x sem juros.`
                  : `Em até ${installments}x, com os juros da operadora por conta do cliente.`}
              </p>
            </div>
          )}
        </div>
      )}

      <label className="block">
        <span className={labelClass}>
          Observações de pagamento <span className="font-normal text-slate-500">(opcional)</span>
        </span>
        <textarea
          value={value.notes}
          onChange={(e) => onChange({ ...value, notes: e.target.value })}
          maxLength={500}
          rows={2}
          placeholder="Ex.: 50% de entrada e o restante na entrega · 5% de desconto no Pix"
          className={cn(inputClass, 'h-auto py-2.5 resize-y min-h-20')}
        />
      </label>
    </div>
  );
}
