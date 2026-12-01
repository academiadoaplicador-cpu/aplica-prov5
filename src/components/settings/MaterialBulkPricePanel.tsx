import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Material } from '../../types';
import { cn, formatCurrency } from '../../lib/utils';
import SidePanel from '../SidePanel';
import Button from '../ui/Button';
import { Alert } from '../ui/Feedback';
import { Field, inputClass } from '../ui/Field';

type AdjustMode = 'set' | 'percent' | 'add';

const MODES: { id: AdjustMode; label: string; hint: string }[] = [
  { id: 'set', label: 'Definir valor', hint: 'Todos passam a custar este R$/m²' },
  { id: 'percent', label: 'Reajustar %', hint: 'Ex.: 10 aumenta 10%; -5 reduz 5%' },
  { id: 'add', label: 'Somar R$', hint: 'Ex.: 5 soma R$ 5/m²; -3 subtrai' },
];

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeNewPrice(current: number, mode: AdjustMode, value: number): number {
  const next =
    mode === 'set' ? value : mode === 'percent' ? current * (1 + value / 100) : current + value;
  return Math.max(0, roundPrice(next));
}

/**
 * Edição de preço de vários materiais de uma vez. Mostra antes/depois e pede
 * confirmação antes de gravar; só os materiais selecionados são alterados.
 */
export default function MaterialBulkPricePanel({
  open,
  materials,
  onClose,
  onApply,
}: {
  open: boolean;
  /** Materiais selecionados. */
  materials: Material[];
  onClose: () => void;
  onApply: (updates: { id: string; pricePerM2: number }[]) => Promise<void>;
}) {
  const [mode, setMode] = useState<AdjustMode>('percent');
  const [rawValue, setRawValue] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setRawValue('');
    setConfirming(false);
    setError(null);
  }, [open]);

  const value = parseFloat(rawValue.trim().replace(',', '.'));
  const validValue = Number.isFinite(value) && (mode !== 'set' || value >= 0);

  const preview = useMemo(
    () =>
      materials.map((m) => ({
        material: m,
        newPrice: validValue ? computeNewPrice(m.pricePerM2, mode, value) : m.pricePerM2,
      })),
    [materials, mode, value, validValue],
  );
  const changed = preview.filter((p) => p.newPrice !== p.material.pricePerM2);

  const handleApply = async () => {
    setSaving(true);
    setError(null);
    try {
      await onApply(changed.map((p) => ({ id: p.material.id, pricePerM2: p.newPrice })));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar os preços.');
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  };

  const modeHint = MODES.find((option) => option.id === mode)?.hint;
  const affix = mode === 'percent' ? { suffix: '%' } : { prefix: 'R$', suffix: '/m²' };

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      eyebrow="Edição em massa"
      title={`Alterar preço de ${materials.length} ${materials.length === 1 ? 'material' : 'materiais'}`}
      footer={
        confirming ? (
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={saving}>
              Voltar
            </Button>
            <Button
              variant="primary"
              icon={<Check />}
              loading={saving}
              onClick={() => void handleApply()}
            >
              Confirmar alteração
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              iconRight={<ArrowRight />}
              disabled={!validValue || changed.length === 0}
              onClick={() => setConfirming(true)}
            >
              Revisar e aplicar
            </Button>
          </>
        )
      }
    >
      <div className="space-y-6">
        {error && <Alert tone="danger">{error}</Alert>}

        {confirming ? (
          <Alert tone="warning" title={`${changed.length} ${changed.length === 1 ? 'material terá' : 'materiais terão'} o preço alterado`}>
            Orçamentos já salvos não mudam; os próximos orçamentos usam os novos valores. Os demais
            materiais do catálogo não são alterados.
          </Alert>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-300">Como ajustar</p>
              <div
                role="radiogroup"
                aria-label="Como ajustar"
                className="grid grid-cols-3 gap-1 rounded-lg bg-slate-950/60 p-1 ring-1 ring-slate-800"
              >
                {MODES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={mode === option.id}
                    onClick={() => setMode(option.id)}
                    className={cn(
                      'h-9 rounded-md px-2 text-sm font-medium transition-colors',
                      mode === option.id
                        ? 'bg-slate-700/70 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <Field
              label={mode === 'set' ? 'Novo preço' : mode === 'percent' ? 'Percentual' : 'Valor a somar'}
              htmlFor="bulk-price-value"
              hint={modeHint}
            >
              <div className="relative">
                {affix.prefix && (
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
                    {affix.prefix}
                  </span>
                )}
                <input
                  id="bulk-price-value"
                  value={rawValue}
                  inputMode="decimal"
                  autoFocus
                  placeholder={mode === 'percent' ? '10' : '0,00'}
                  onChange={(e) => setRawValue(e.target.value)}
                  className={cn(inputClass, 'tabular-nums pr-12', affix.prefix && 'pl-10')}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
                  {affix.suffix}
                </span>
              </div>
            </Field>
          </div>
        )}

        <section className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-200">Prévia</h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {changed.length} de {preview.length} com alteração
            </span>
          </div>
          <ul className="rounded-xl border border-slate-800 divide-y divide-slate-800/70 bg-slate-950/40">
            {preview.map(({ material, newPrice }) => (
              <li key={material.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm text-white truncate">{material.name}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {[material.brand, material.line, material.type].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-sm tabular-nums">
                  <span className={cn('text-slate-500', newPrice !== material.pricePerM2 && 'line-through decoration-slate-600')}>
                    {formatCurrency(material.pricePerM2)}
                  </span>
                  <ArrowRight size={12} className="text-slate-600" />
                  <span
                    className={cn(
                      'font-medium',
                      newPrice > material.pricePerM2
                        ? 'text-emerald-400'
                        : newPrice < material.pricePerM2
                          ? 'text-amber-400'
                          : 'text-slate-400',
                    )}
                  >
                    {formatCurrency(newPrice)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SidePanel>
  );
}
