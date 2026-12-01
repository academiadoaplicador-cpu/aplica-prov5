import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Package, Wrench } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { Field, inputClass } from '../ui';

/** Escolha do que entra no orçamento: serviço com material ou só o serviço. */
export function SupplyModeSelect({
  includeMaterial,
  onChange,
}: {
  includeMaterial: boolean;
  onChange: (includeMaterial: boolean) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-slate-300" id="supply-mode-label">
        O que entra no orçamento?
      </p>
      <div role="radiogroup" aria-labelledby="supply-mode-label" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <SupplyOption
          selected={includeMaterial}
          onSelect={() => onChange(true)}
          icon={<Package />}
          title="Serviço + material"
          description="Você fornece o vinil. O valor inclui material e mão de obra."
        />
        <SupplyOption
          selected={!includeMaterial}
          onSelect={() => onChange(false)}
          icon={<Wrench />}
          title="Só serviço"
          description="Sem material. Você informa o valor da mão de obra."
        />
      </div>
    </div>
  );
}

function SupplyOption({
  selected,
  onSelect,
  icon,
  title,
  description,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-11 items-start gap-3 rounded-lg border px-3 py-3 text-left transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
        selected
          ? 'border-brand-500/60 bg-brand-500/10 ring-1 ring-inset ring-brand-500/30'
          : 'border-slate-700/80 bg-slate-950/60 hover:border-slate-600 hover:bg-slate-800/40',
      )}
    >
      <span
        className={cn(
          'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
          selected ? 'border-brand-400' : 'border-slate-600',
        )}
        aria-hidden
      >
        {selected && <span className="size-2 rounded-full bg-brand-400" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('flex items-center gap-1.5 text-sm font-medium', selected ? 'text-white' : 'text-slate-300')}>
          <span className={cn('[&_svg]:size-4', selected ? 'text-brand-400' : 'text-slate-500')}>{icon}</span>
          {title}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-slate-500">{description}</span>
      </span>
    </button>
  );
}

function toInputText(value: number | null): string {
  return value === null ? '' : value.toFixed(2).replace('.', ',');
}

/** "1.234,56" / "1234.5" / "150" → número; vazio → null. */
function parseMoney(raw: string): number | null {
  const text = raw.trim().replace(/\s|R\$/g, '');
  if (!text) return null;
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : null;
}

/**
 * Valor do serviço (orçamento sem material). Vazio = usa o valor sugerido pela
 * hora técnica, margem e impostos; preenchido = vale o valor digitado.
 */
export function ServicePriceField({
  id,
  value,
  suggested,
  hours,
  onChange,
}: {
  id: string;
  value: number | null;
  suggested: number;
  hours: number;
  onChange: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState(() => toInputText(value));
  const lastEmitted = useRef<number | null>(value);

  // Sincroniza quando o valor muda por fora (ex.: "Usar sugerido", trocar de item).
  useEffect(() => {
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    setDraft(toInputText(value));
  }, [value]);

  const emit = (next: number | null) => {
    lastEmitted.current = next;
    onChange(next);
  };

  return (
    <Field
      label="Valor do serviço"
      htmlFor={id}
      hint={
        <span className="block space-y-1">
          <span className="block">
            Sugerido: <span className="font-medium text-slate-300 tabular-nums">{formatCurrency(suggested)}</span>
            {hours > 0 && (
              <> ({hours.toFixed(1).replace('.', ',')} h de mão de obra, com margem e impostos dos seus custos)</>
            )}
            . Deixe em branco para usar o sugerido.
          </span>
          {value !== null && (
            <button
              type="button"
              onClick={() => emit(null)}
              className="text-brand-400 underline-offset-4 hover:text-brand-300 hover:underline"
            >
              Usar valor sugerido
            </button>
          )}
        </span>
      }
    >
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={draft}
          placeholder={toInputText(Math.round(suggested * 100) / 100)}
          onChange={(e) => {
            const raw = e.target.value;
            if (!/^[\d.,\s]*$/.test(raw)) return;
            setDraft(raw);
            emit(parseMoney(raw));
          }}
          onBlur={() => setDraft(toInputText(lastEmitted.current))}
          className={cn(inputClass, 'h-12 pl-10 text-lg font-semibold tabular-nums max-lg:text-base')}
        />
      </div>
    </Field>
  );
}
