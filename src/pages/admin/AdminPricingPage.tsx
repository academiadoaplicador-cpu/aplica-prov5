import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, Save, Calculator, Info, SlidersHorizontal } from 'lucide-react';
import { PlatformPricing } from '../../types';
import { adminService } from '../../services/adminService';
import { formatCurrency, cn } from '../../lib/utils';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  inputClass,
  labelClass,
  hintClass,
  SectionLabel,
  Skeleton,
} from '../../components/ui';

/** Cenário fixo só para o admin enxergar o efeito do que está editando. */
const SAMPLE_M2 = 18;
const SAMPLE_HOURS = 26;
const SAMPLE_PRICE_PER_M2 = 95;

export default function AdminPricingPage() {
  const [pricing, setPricing] = useState<PlatformPricing | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getPricing()
      .then(setPricing)
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar'))
      .finally(() => setLoading(false));
  }, []);

  const preview = useMemo(() => {
    if (!pricing) return null;
    const base = SAMPLE_M2 * SAMPLE_PRICE_PER_M2 + SAMPLE_HOURS * pricing.hourlyRate;
    const suggested =
      base *
      (1 + pricing.profitMarginPercentage / 100) *
      (1 + pricing.taxPercentage / 100);
    return {
      suggested,
      min: suggested * (1 - pricing.rangeBelowPercentage / 100),
      max: suggested * (1 + pricing.rangeAbovePercentage / 100),
    };
  }, [pricing]);

  const patch = (partial: Partial<PlatformPricing>) => {
    setPricing((prev) => (prev ? { ...prev, ...partial } : prev));
    setSaved(false);
  };

  const handleSave = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (!pricing) return;
    setSaving(true);
    setError('');
    try {
      const updated = await adminService.updatePricing({
        hourlyRate: pricing.hourlyRate,
        profitMarginPercentage: pricing.profitMarginPercentage,
        taxPercentage: pricing.taxPercentage,
        rangeBelowPercentage: pricing.rangeBelowPercentage,
        rangeAbovePercentage: pricing.rangeAbovePercentage,
      });
      setPricing(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Skeleton className="h-[420px] rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }

  if (!pricing) {
    return (
      <Alert tone="danger" title="Tabela de referência indisponível">
        {error || 'Não foi possível carregar os valores. Tente recarregar a página.'}
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <Alert tone="info">
        Base usada na estimativa que o cliente final vê antes de ter um aplicador. Não afeta os orçamentos das
        oficinas — cada uma continua com os próprios parâmetros em Custos.
      </Alert>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <form onSubmit={handleSave}>
          <Card>
            <CardHeader icon={<SlidersHorizontal />} title="Parâmetros de referência" />
            <CardBody className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <NumberField id="hourly-rate" label="Valor da hora" prefix="R$">
                  <input
                    id="hourly-rate"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    step={0.01}
                    value={pricing.hourlyRate}
                    onChange={(e) => patch({ hourlyRate: Number(e.target.value) })}
                    className={cn(inputClass, 'pl-10 tabular-nums')}
                  />
                </NumberField>
                <NumberField id="margin" label="Margem" suffix="%">
                  <input
                    id="margin"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.1}
                    value={pricing.profitMarginPercentage}
                    onChange={(e) => patch({ profitMarginPercentage: Number(e.target.value) })}
                    className={cn(inputClass, 'pr-9 tabular-nums')}
                  />
                </NumberField>
                <NumberField id="tax" label="Imposto" suffix="%">
                  <input
                    id="tax"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.1}
                    value={pricing.taxPercentage}
                    onChange={(e) => patch({ taxPercentage: Number(e.target.value) })}
                    className={cn(inputClass, 'pr-9 tabular-nums')}
                  />
                </NumberField>
              </div>

              <div className="border-t border-slate-800/80 pt-5">
                <SectionLabel>Largura da faixa de preço</SectionLabel>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <NumberField id="range-below" label="Abaixo do sugerido" suffix="%">
                    <input
                      id="range-below"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={90}
                      step={1}
                      value={pricing.rangeBelowPercentage}
                      onChange={(e) => patch({ rangeBelowPercentage: Number(e.target.value) })}
                      className={cn(inputClass, 'pr-9 tabular-nums')}
                    />
                  </NumberField>
                  <NumberField id="range-above" label="Acima do sugerido" suffix="%">
                    <input
                      id="range-above"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={pricing.rangeAbovePercentage}
                      onChange={(e) => patch({ rangeAbovePercentage: Number(e.target.value) })}
                      className={cn(inputClass, 'pr-9 tabular-nums')}
                    />
                  </NumberField>
                </div>
                <p className={hintClass}>
                  A ponta de cima também absorve o desperdício de recorte do rolo, que só é conhecido quando o
                  aplicador escolhe o material.
                </p>
              </div>

              {error && <Alert tone="danger">{error}</Alert>}
            </CardBody>
            <CardFooter className="flex-col-reverse items-stretch sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-500 tabular-nums">
                {pricing.updatedAt ? `Atualizada em ${new Date(pricing.updatedAt).toLocaleString('pt-BR')}` : ''}
              </p>
              <div className="flex items-center gap-3 max-sm:flex-col-reverse max-sm:items-stretch">
                {saved && (
                  <span className="inline-flex items-center justify-center gap-1.5 text-sm text-emerald-400" role="status">
                    <Check size={16} />
                    Alterações salvas
                  </span>
                )}
                <Button type="submit" variant="primary" loading={saving} icon={<Save />}>
                  {saving ? 'Salvando…' : 'Salvar tabela'}
                </Button>
              </div>
            </CardFooter>
          </Card>
        </form>

        {preview && (
          <Card className="lg:sticky lg:top-6">
            <CardHeader icon={<Calculator />} title="Prévia da estimativa" />
            <CardBody className="space-y-4">
              <div>
                <p className="text-sm text-slate-400">Faixa exibida ao cliente</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-white tabular-nums">
                  {formatCurrency(preview.min)}
                  <span className="mx-2 text-base font-normal text-slate-500">a</span>
                  {formatCurrency(preview.max)}
                </p>
              </div>
              <dl className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm">
                <PreviewRow label="Valor sugerido">
                  <span className="font-medium text-white">{formatCurrency(preview.suggested)}</span>
                </PreviewRow>
                <PreviewRow label="Área">{SAMPLE_M2} m²</PreviewRow>
                <PreviewRow label="Mão de obra">{SAMPLE_HOURS} h</PreviewRow>
                <PreviewRow label="Material">{formatCurrency(SAMPLE_PRICE_PER_M2)}/m²</PreviewRow>
              </dl>
              <p className="flex gap-2 text-xs text-slate-500 leading-relaxed">
                <Info size={14} className="mt-0.5 shrink-0" />
                Cenário fixo de exemplo, só para visualizar o efeito dos parâmetros.
              </p>
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}

function NumberField({
  id,
  label,
  prefix,
  suffix,
  children,
}: {
  id: string;
  label: string;
  prefix?: string;
  suffix?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
            {prefix}
          </span>
        )}
        {children}
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function PreviewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-400">{label}</dt>
      <dd className="text-slate-200 tabular-nums">{children}</dd>
    </div>
  );
}
