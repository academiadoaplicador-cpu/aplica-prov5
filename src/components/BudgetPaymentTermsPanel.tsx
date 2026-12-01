import { useState } from 'react';
import { ChevronDown, CreditCard } from 'lucide-react';
import { PaymentTerms } from '../types';
import { cn } from '../lib/utils';
import { formatPaymentMethods, hasPaymentTerms } from '../constants/paymentMethods';
import PaymentTermsEditor from './PaymentTermsEditor';
import Badge from './ui/Badge';

/**
 * Condições de pagamento deste orçamento. Começam com o padrão da configuração
 * (Custos); qualquer ajuste aqui vale só para este orçamento.
 */
export default function BudgetPaymentTermsPanel({
  value,
  isCustom,
  onChange,
  onReset,
  accent,
  total,
}: {
  value: PaymentTerms;
  /** O usuário já ajustou as condições neste orçamento. */
  isCustom: boolean;
  onChange: (next: PaymentTerms) => void;
  onReset: () => void;
  accent: 'indigo' | 'emerald';
  total: number;
}) {
  const [open, setOpen] = useState(false);
  const summary = hasPaymentTerms(value)
    ? value.methods.length > 0
      ? formatPaymentMethods(value, total)
      : 'Só observações'
    : 'A definir na aprovação';

  return (
    <section className="rounded-lg border border-slate-800 bg-slate-950/40">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-start gap-3 px-4 py-3 text-left rounded-lg transition-colors hover:bg-slate-800/30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
      >
        <CreditCard size={16} className="shrink-0 mt-0.5 text-slate-400" />
        <span className="flex-1 min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-slate-200">
            Condições de pagamento
            {isCustom && <Badge tone="brand">Só neste orçamento</Badge>}
          </span>
          <span className="block text-xs text-slate-400 mt-0.5 line-clamp-2">{summary}</span>
        </span>
        <ChevronDown
          size={16}
          className={cn('shrink-0 mt-0.5 text-slate-500 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-slate-800/80 pt-3">
          <PaymentTermsEditor value={value} onChange={onChange} accent={accent} total={total} />
          <p className="text-xs text-slate-500 leading-relaxed">
            Aparece no PDF deste orçamento. O padrão dos próximos fica em Custos.
            {isCustom && (
              <>
                {' '}
                <button
                  type="button"
                  onClick={onReset}
                  className="font-medium text-brand-400 underline-offset-4 hover:text-brand-300 hover:underline"
                >
                  Voltar ao padrão
                </button>
              </>
            )}
          </p>
        </div>
      )}
    </section>
  );
}
