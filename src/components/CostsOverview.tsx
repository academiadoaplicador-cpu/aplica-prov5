import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Building,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Hourglass,
  ListPlus,
  Percent,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  ScrollText,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { databaseService } from '../services/databaseService';
import { FinancialSettings } from '../types';
import { normalizePaymentTerms } from '../constants/paymentMethods';
import { QUOTE_TERMS_DEFAULTS, QUOTE_TERMS_LIMITS } from '../services/pdfService';
import PaymentTermsEditor from './PaymentTermsEditor';
import { useMobileBottomExtras } from '../contexts/MobileBottomExtrasContext';
import { cn, formatCurrency } from '../lib/utils';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  PageHeader,
  Skeleton,
  errorClass,
  hintClass,
  inputClass,
  labelClass,
} from './ui';

const DEFAULT_SETTINGS: FinancialSettings = {
  hourlyRate: 50,
  profitMarginPercentage: 30,
  taxPercentage: 6,
  fixedCosts: 1500,
  ...QUOTE_TERMS_DEFAULTS,
};

/* ------------------------------------------------------------------ */
/* Números no formato brasileiro                                       */
/* ------------------------------------------------------------------ */

function formatNumberBR(value: number, decimals: number, fixed: boolean): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: fixed ? decimals : 0,
    maximumFractionDigits: decimals,
  });
}

/** "1.500,50" / "1500.5" / "30%" → número; vazio ou inválido → null. */
function parseNumberBR(raw: string): number | null {
  const text = raw.replace(/\s|R\$|%/g, '');
  if (!text) return null;
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  if (!/^-?\d*\.?\d*$/.test(normalized) || normalized === '.' || normalized === '-') return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

interface FieldRule {
  min: number;
  max: number;
  label: string;
}

const RULES: Record<'hourlyRate' | 'profitMarginPercentage' | 'taxPercentage' | 'fixedCosts', FieldRule> = {
  hourlyRate: { min: 1, max: 100000, label: 'A hora técnica' },
  profitMarginPercentage: { min: 0, max: 500, label: 'A margem' },
  taxPercentage: { min: 0, max: 100, label: 'O imposto' },
  fixedCosts: { min: 0, max: 10000000, label: 'O custo fixo' },
};

/** Validade e garantia: inteiros dentro dos limites do servidor. */
function validateWhole(value: number | null, min: number, max: number, unit: [string, string]): string | null {
  if (value === null) return 'Informe um valor.';
  if (!Number.isInteger(value)) return 'Use um número inteiro.';
  const label = (n: number) => `${n} ${n === 1 ? unit[0] : unit[1]}`;
  if (value < min) return `O mínimo é ${label(min)}.`;
  if (value > max) return `O máximo é ${label(max)}.`;
  return null;
}

function validate(key: keyof typeof RULES, value: number | null): string | null {
  const rule = RULES[key];
  if (value === null) return 'Informe um valor.';
  if (value < rule.min) return `${rule.label} precisa ser no mínimo ${formatNumberBR(rule.min, 2, false)}.`;
  if (value > rule.max) return `${rule.label} pode ser no máximo ${formatNumberBR(rule.max, 2, false)}.`;
  return null;
}

/**
 * Campo numérico com prefixo/sufixo. Enquanto digita aceita vírgula ou ponto;
 * ao sair do campo mostra formatado ("1.500,00").
 */
function NumberField({
  id,
  icon,
  label,
  prefix,
  suffix,
  decimals,
  fixedDecimals = false,
  value,
  error,
  hint,
  loading,
  onChange,
  footer,
}: {
  id: string;
  icon: ReactNode;
  label: string;
  prefix?: string;
  suffix?: string;
  decimals: number;
  fixedDecimals?: boolean;
  value: number | null;
  error: string | null;
  hint?: ReactNode;
  loading: boolean;
  onChange: (value: number | null) => void;
  footer?: ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');
  const display = value === null ? '' : formatNumberBR(value, decimals, fixedDecimals);

  return (
    <div className="min-w-0">
      <label htmlFor={id} className={cn(labelClass, 'flex items-center gap-2')}>
        <span className="text-slate-500 [&_svg]:size-4" aria-hidden>
          {icon}
        </span>
        {label}
      </label>
      {loading ? (
        <Skeleton className="h-11 w-full rounded-lg" />
      ) : (
        <div className="relative">
          {prefix && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
              {prefix}
            </span>
          )}
          <input
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error || hint ? `${id}-hint` : undefined}
            value={focused ? draft : display}
            onFocus={(e) => {
              setFocused(true);
              setDraft(value === null ? '' : formatNumberBR(value, decimals, false).replace(/\./g, ''));
              requestAnimationFrame(() => e.target.select());
            }}
            onBlur={() => setFocused(false)}
            onChange={(e) => {
              const raw = e.target.value;
              if (!/^[\d.,\s]*$/.test(raw)) return;
              setDraft(raw);
              onChange(parseNumberBR(raw));
            }}
            className={cn(
              inputClass,
              'h-11 text-base font-medium tabular-nums',
              prefix && 'pl-10',
              suffix && 'pr-16',
              error && 'border-red-500/60 focus-visible:outline-red-500',
            )}
          />
          {suffix && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
              {suffix}
            </span>
          )}
        </div>
      )}
      {footer}
      {(error || hint) && (
        <p id={`${id}-hint`} className={error ? errorClass : hintClass} role={error ? 'alert' : undefined}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Soma das despesas fixas (fica salva só neste aparelho)              */
/* ------------------------------------------------------------------ */

interface ExpenseRow {
  id: string;
  name: string;
  value: number | null;
}

const EXPENSE_SUGGESTIONS = ['Aluguel', 'Energia', 'Internet e telefone', 'Softwares', 'Contador', 'Combustível'];

function expensesKey() {
  const userId = databaseService.getCachedUser()?.id ?? 'anon';
  return `aplica:custos-fixos:${userId}`;
}

function loadExpenses(): ExpenseRow[] {
  try {
    const raw = localStorage.getItem(expensesKey());
    const parsed = raw ? (JSON.parse(raw) as ExpenseRow[]) : null;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    /* ignora rascunho corrompido */
  }
  return EXPENSE_SUGGESTIONS.slice(0, 4).map((name, i) => ({ id: `e${i}`, name, value: null }));
}

function FixedCostsDialog({
  open,
  onClose,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (total: number) => void;
}) {
  const [rows, setRows] = useState<ExpenseRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const loaded = loadExpenses();
    setRows(loaded);
    setDrafts(
      Object.fromEntries(loaded.map((r) => [r.id, r.value === null ? '' : formatNumberBR(r.value, 2, true)])),
    );
  }, [open]);

  const total = rows.reduce((acc, r) => acc + (r.value ?? 0), 0);
  const update = (id: string, patch: Partial<ExpenseRow>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const addRow = (name = '') => {
    const id = `e${Date.now()}`;
    setRows((prev) => [...prev, { id, name, value: null }]);
    setDrafts((prev) => ({ ...prev, [id]: '' }));
  };
  const unused = EXPENSE_SUGGESTIONS.filter((s) => !rows.some((r) => r.name.trim() === s));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Somar despesas do mês"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            icon={<CheckCircle2 />}
            onClick={() => {
              try {
                localStorage.setItem(expensesKey(), JSON.stringify(rows.filter((r) => r.name.trim() || r.value)));
              } catch {
                /* sem espaço: só não guarda a lista */
              }
              onApply(Math.round(total * 100) / 100);
            }}
          >
            Usar {formatCurrency(total)}
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="flex items-center gap-2">
            <input
              aria-label="Despesa"
              value={row.name}
              placeholder="Despesa"
              onChange={(e) => update(row.id, { name: e.target.value })}
              className={cn(inputClass, 'h-10 min-w-0 flex-1')}
            />
            <div className="relative w-36 shrink-0">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
                R$
              </span>
              <input
                aria-label={`Valor de ${row.name || 'despesa'}`}
                inputMode="decimal"
                value={drafts[row.id] ?? ''}
                placeholder="0,00"
                onChange={(e) => {
                  if (!/^[\d.,\s]*$/.test(e.target.value)) return;
                  setDrafts((prev) => ({ ...prev, [row.id]: e.target.value }));
                  update(row.id, { value: parseNumberBR(e.target.value) });
                }}
                onBlur={() =>
                  setDrafts((prev) => ({
                    ...prev,
                    [row.id]: row.value === null ? '' : formatNumberBR(row.value, 2, true),
                  }))
                }
                className={cn(inputClass, 'h-10 pl-9 text-right tabular-nums')}
              />
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remover ${row.name || 'despesa'}`}
              onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Button variant="secondary" size="sm" icon={<Plus />} onClick={() => addRow()}>
          Outra despesa
        </Button>
        {unused.slice(0, 3).map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => addRow(name)}
            className="rounded-md border border-dashed border-slate-700 px-2 py-1 text-xs text-slate-400 hover:border-slate-500 hover:text-slate-200"
          >
            + {name}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3">
        <span className="text-sm text-slate-400">Total por mês</span>
        <span className="text-lg font-semibold text-white tabular-nums">{formatCurrency(total)}</span>
      </div>
      <p className={hintClass}>A lista fica guardada neste aparelho para você ajustar depois.</p>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Simulação: como os parâmetros viram preço                           */
/* ------------------------------------------------------------------ */

function PreviewRow({ label, value, strong, tone }: { label: ReactNode; value: string; strong?: boolean; tone?: 'muted' | 'good' }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className={cn('text-sm', tone === 'muted' ? 'text-slate-500' : 'text-slate-400')}>{label}</dt>
      <dd
        className={cn(
          'text-sm tabular-nums',
          strong ? 'font-semibold text-white' : 'text-slate-200',
          tone === 'good' && 'text-emerald-300',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function PricePreview({ settings, valid }: { settings: Draft; valid: boolean }) {
  const [hoursText, setHoursText] = useState('10');
  const [materialText, setMaterialText] = useState('600');
  const hours = Math.max(0, parseNumberBR(hoursText) ?? 0);
  const material = Math.max(0, parseNumberBR(materialText) ?? 0);

  const hourly = settings.hourlyRate ?? 0;
  const margin = (settings.profitMarginPercentage ?? 0) / 100;
  const tax = (settings.taxPercentage ?? 0) / 100;
  const fixed = settings.fixedCosts ?? 0;

  // Mesma conta das calculadoras.
  const labor = hours * hourly;
  const base = material + labor;
  const withMargin = base * (1 + margin);
  const price = withMargin * (1 + tax);
  const taxes = price * tax;
  const profit = price - base - taxes;
  const jobsForFixed = profit > 0 ? Math.ceil(fixed / profit) : null;

  const exampleInput = (
    id: string,
    label: string,
    value: string,
    onChange: (v: string) => void,
    suffix: string,
    prefix?: string,
  ) => (
    <label htmlFor={id} className="min-w-0">
      <span className="mb-1 block text-xs text-slate-400">{label}</span>
      <span className="relative block">
        {prefix && (
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">
            {prefix}
          </span>
        )}
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => {
            if (/^[\d.,\s]*$/.test(e.target.value)) onChange(e.target.value);
          }}
          className={cn(inputClass, 'h-9 text-sm tabular-nums', prefix && 'pl-8', 'pr-8')}
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">
          {suffix}
        </span>
      </span>
    </label>
  );

  return (
    <Card>
      <CardHeader
        icon={<TrendingUp />}
        title="Simulação de preço"
      />
      <CardBody className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {exampleInput('sim-hours', 'Horas de trabalho', hoursText, setHoursText, 'h')}
          {exampleInput('sim-material', 'Material', materialText, setMaterialText, '', 'R$')}
        </div>

        {!valid ? (
          <p className="text-sm text-slate-500">Corrija os campos destacados para ver a simulação.</p>
        ) : (
          <>
            <dl className="divide-y divide-slate-800/80">
              <PreviewRow label="Material" value={formatCurrency(material)} />
              <PreviewRow
                label={`Mão de obra (${formatNumberBR(hours, 1, false)} h × ${formatCurrency(hourly)})`}
                value={formatCurrency(labor)}
              />
              <PreviewRow label="Custo do serviço" value={formatCurrency(base)} strong />
              <PreviewRow
                label={`+ Margem de ${formatNumberBR(settings.profitMarginPercentage ?? 0, 2, false)}%`}
                value={formatCurrency(withMargin - base)}
                tone="muted"
              />
              <PreviewRow
                label={`+ Impostos de ${formatNumberBR(settings.taxPercentage ?? 0, 2, false)}%`}
                value={formatCurrency(price - withMargin)}
                tone="muted"
              />
            </dl>

            <div className="rounded-lg border border-brand-500/25 bg-brand-500/[0.07] px-4 py-3">
              <p className="text-xs font-medium text-brand-300">Preço sugerido ao cliente</p>
              <p className="mt-0.5 text-2xl font-semibold tracking-tight text-white tabular-nums">
                {formatCurrency(price)}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Lucro estimado: <span className="font-medium text-emerald-300 tabular-nums">{formatCurrency(profit)}</span>
              </p>
            </div>

            {fixed > 0 && (
              <p className="text-sm leading-relaxed text-slate-400">
                {jobsForFixed !== null ? (
                  <>
                    Para cobrir {formatCurrency(fixed)} de custos fixos, você precisa de{' '}
                    <span className="font-medium text-white">
                      {jobsForFixed} {jobsForFixed === 1 ? 'serviço' : 'serviços'}
                    </span>{' '}
                    como este por mês.
                  </>
                ) : (
                  'Com margem zero, nenhum serviço ajuda a pagar os custos fixos.'
                )}
              </p>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

type Draft = Omit<
  FinancialSettings,
  'hourlyRate' | 'profitMarginPercentage' | 'taxPercentage' | 'fixedCosts' | 'quoteValidityDays' | 'warrantyMonths'
> & {
  hourlyRate: number | null;
  profitMarginPercentage: number | null;
  taxPercentage: number | null;
  fixedCosts: number | null;
  quoteValidityDays?: number | null;
  warrantyMonths?: number | null;
};

const MARGIN_PRESETS = [20, 30, 40, 50];

function snapshot(s: Draft | FinancialSettings): string {
  return JSON.stringify({
    h: s.hourlyRate,
    m: s.profitMarginPercentage,
    t: s.taxPercentage,
    f: s.fixedCosts,
    p: normalizePaymentTerms(s.paymentTerms),
    v: s.quoteValidityDays ?? null,
    w: s.warrantyMonths ?? null,
    e: s.executionTerms ?? '',
    x: s.extraTerms ?? '',
  });
}

export default function CostsOverview() {
  const [settings, setSettings] = useState<Draft>(DEFAULT_SETTINGS);
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshot(DEFAULT_SETTINGS));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [expensesOpen, setExpensesOpen] = useState(false);
  const savedTimer = useRef<number | undefined>(undefined);

  const loadSeq = useRef(0);

  const load = useCallback(() => {
    // Só a última carga vale: uma resposta atrasada não apaga o que já foi digitado.
    const seq = ++loadSeq.current;
    setLoading(true);
    setLoadError(false);
    databaseService
      .getFinancialSettings()
      .then((loaded) => {
        if (seq !== loadSeq.current) return;
        // Servidor antigo sem os termos do orçamento: completa com o padrão.
        const s = { ...QUOTE_TERMS_DEFAULTS, ...loaded };
        setSettings(s);
        setSavedSnapshot(snapshot(s));
      })
      .catch(() => seq === loadSeq.current && setLoadError(true))
      .finally(() => seq === loadSeq.current && setLoading(false));
  }, []);

  useEffect(() => {
    load();
    return () => window.clearTimeout(savedTimer.current);
  }, [load]);

  const errors = {
    hourlyRate: validate('hourlyRate', settings.hourlyRate),
    profitMarginPercentage: validate('profitMarginPercentage', settings.profitMarginPercentage),
    taxPercentage: validate('taxPercentage', settings.taxPercentage),
    fixedCosts: validate('fixedCosts', settings.fixedCosts),
    quoteValidityDays: validateWhole(
      settings.quoteValidityDays ?? null,
      QUOTE_TERMS_LIMITS.validityDays.min,
      QUOTE_TERMS_LIMITS.validityDays.max,
      ['dia', 'dias'],
    ),
    warrantyMonths: validateWhole(
      settings.warrantyMonths ?? null,
      QUOTE_TERMS_LIMITS.warrantyMonths.min,
      QUOTE_TERMS_LIMITS.warrantyMonths.max,
      ['mês', 'meses'],
    ),
    executionTerms: settings.executionTerms?.trim() ? null : 'Informe o prazo de execução.',
  };
  const valid = Object.values(errors).every((e) => e === null);
  const dirty = !loading && snapshot(settings) !== savedSnapshot;

  // Avisa antes de sair da página com alterações não salvas.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const patch = (next: Partial<Draft>) => {
    setSettings((prev) => ({ ...prev, ...next }));
    setSaveError(null);
    setJustSaved(false);
  };

  const handleSave = useCallback(async () => {
    if (!valid || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const toSave = settings as FinancialSettings;
      await databaseService.setFinancialSettings(toSave);
      setSavedSnapshot(snapshot(toSave));
      setJustSaved(true);
      window.clearTimeout(savedTimer.current);
      savedTimer.current = window.setTimeout(() => setJustSaved(false), 3000);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Não foi possível salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }, [settings, valid, saving]);

  const handleDiscard = useCallback(() => {
    try {
      const saved = JSON.parse(savedSnapshot) as {
        h: number;
        m: number;
        t: number;
        f: number;
        p: FinancialSettings['paymentTerms'];
        v: number | null;
        w: number | null;
        e: string;
        x: string;
      };
      setSettings((prev) => ({
        ...prev,
        hourlyRate: saved.h,
        profitMarginPercentage: saved.m,
        taxPercentage: saved.t,
        fixedCosts: saved.f,
        paymentTerms: saved.p,
        quoteValidityDays: saved.v,
        warrantyMonths: saved.w,
        executionTerms: saved.e,
        extraTerms: saved.x,
      }));
      setSaveError(null);
    } catch {
      load();
    }
  }, [savedSnapshot, load]);

  const statusText = saving
    ? 'Salvando…'
    : !valid
      ? 'Corrija os campos destacados'
      : dirty
        ? 'Alterações não salvas'
        : justSaved
          ? 'Alterações salvas'
          : 'Tudo salvo';

  const headerButton = (
    <Button
      variant={justSaved && !dirty ? 'success' : 'primary'}
      icon={justSaved && !dirty ? <CheckCircle2 /> : <Save />}
      onClick={handleSave}
      loading={saving}
      disabled={loading || !dirty || !valid}
    >
      {justSaved && !dirty ? 'Alterações salvas' : 'Salvar alterações'}
    </Button>
  );

  // Barra fixa no celular (acima da navegação inferior) quando há algo para salvar.
  const mobileBar = useMemo(
    () =>
      dirty ? (
        <div className="flex items-center gap-2 border-t border-slate-800/70 px-3 py-2.5">
          <p className={cn('min-w-0 flex-1 truncate text-sm', valid ? 'text-amber-300' : 'text-red-300')}>
            {valid ? 'Alterações não salvas' : 'Corrija os campos destacados'}
          </p>
          <Button variant="ghost" size="sm" onClick={handleDiscard}>
            Descartar
          </Button>
          <Button variant="primary" size="sm" icon={<Save />} loading={saving} disabled={!valid} onClick={handleSave}>
            Salvar
          </Button>
        </div>
      ) : null,
    [dirty, valid, saving, handleDiscard, handleSave],
  );
  useMobileBottomExtras(mobileBar);

  return (
    <div className="w-full space-y-6">
      <PageHeader
        title="Custos e margem"
        actions={<div className="hidden sm:block">{headerButton}</div>}
      />

      {loadError && (
        <Alert
          tone="danger"
          title="Não foi possível carregar seus custos"
          action={
            <Button variant="secondary" size="sm" icon={<RotateCcw />} onClick={load}>
              Tentar de novo
            </Button>
          }
        >
          Os valores abaixo são o padrão do sistema. Salve só depois de carregar os seus.
        </Alert>
      )}
      {saveError && (
        <Alert tone="danger" title="Não foi possível salvar">
          {saveError}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              icon={<Calculator />}
              title="Como você cobra"
              description="Entram direto no preço sugerido. Valem para os próximos orçamentos; os já salvos não mudam."
            />
            <CardBody className="space-y-6">
              <div className="grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-2">
                <NumberField
                  id="cost-hourly-rate"
                  icon={<Clock />}
                  label="Hora técnica"
                  prefix="R$"
                  suffix="por hora"
                  decimals={2}
                  fixedDecimals
                  value={settings.hourlyRate}
                  error={errors.hourlyRate}
                  loading={loading}
                  onChange={(v) => patch({ hourlyRate: v })}
                />
                <NumberField
                  id="cost-tax"
                  icon={<Receipt />}
                  label="Impostos e taxas"
                  suffix="%"
                  decimals={2}
                  value={settings.taxPercentage}
                  error={errors.taxPercentage}
                  loading={loading}
                  onChange={(v) => patch({ taxPercentage: v })}
                  hint="Nota fiscal, impostos e taxa da maquininha, somados sobre o preço."
                />
              </div>

              <NumberField
                id="cost-profit-margin"
                icon={<Percent />}
                label="Margem de lucro"
                suffix="%"
                decimals={2}
                value={settings.profitMarginPercentage}
                error={errors.profitMarginPercentage}
                loading={loading}
                onChange={(v) => patch({ profitMarginPercentage: v })}
                hint="Percentual somado ao custo do serviço (material + mão de obra), antes dos impostos."
                footer={
                  !loading && (
                    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Margens comuns">
                      {MARGIN_PRESETS.map((preset) => {
                        const active = settings.profitMarginPercentage === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            aria-pressed={active}
                            onClick={() => patch({ profitMarginPercentage: preset })}
                            className={cn(
                              'h-10 min-w-14 rounded-md border px-3 text-sm tabular-nums transition-colors lg:h-8',
                              active
                                ? 'border-brand-500/60 bg-brand-500/10 text-white'
                                : 'border-slate-700/80 text-slate-400 hover:border-slate-600 hover:text-slate-200',
                            )}
                          >
                            {preset}%
                          </button>
                        );
                      })}
                    </div>
                  )
                }
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              icon={<Building />}
              title="Custos fixos do mês"
            />
            <CardBody>
              <NumberField
                id="cost-fixed"
                icon={<Building />}
                label="Total mensal"
                prefix="R$"
                suffix="por mês"
                decimals={2}
                fixedDecimals
                value={settings.fixedCosts}
                error={errors.fixedCosts}
                loading={loading}
                onChange={(v) => patch({ fixedCosts: v })}
                hint="Aluguel, energia, internet, softwares, contador…"
                footer={
                  !loading && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<ListPlus />}
                      className="mt-2"
                      onClick={() => setExpensesOpen(true)}
                    >
                      Somar despesas
                    </Button>
                  )
                }
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              icon={<CreditCard />}
              title="Condições de pagamento padrão"
              description="Vêm preenchidas em cada novo orçamento e podem ser ajustadas só para aquele cliente."
            />
            <CardBody>
              {loading ? (
                <div className="max-w-xl space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-11 rounded-lg" />
                    ))}
                  </div>
                  <Skeleton className="h-20 rounded-lg" />
                </div>
              ) : (
                <div className="max-w-xl">
                  <PaymentTermsEditor
                    value={normalizePaymentTerms(settings.paymentTerms)}
                    onChange={(paymentTerms) => patch({ paymentTerms })}
                  />
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader icon={<ScrollText />} title="Termos do orçamento" description="Saem no PDF de cada orçamento." />
            <CardBody className="space-y-6">
              <div className="grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-2">
                <NumberField
                  id="terms-validity"
                  icon={<CalendarClock />}
                  label="Validade do orçamento"
                  suffix={settings.quoteValidityDays === 1 ? 'dia' : 'dias'}
                  decimals={0}
                  value={settings.quoteValidityDays ?? null}
                  error={errors.quoteValidityDays}
                  loading={loading}
                  onChange={(v) => patch({ quoteValidityDays: v })}
                />
                <NumberField
                  id="terms-warranty"
                  icon={<ShieldCheck />}
                  label="Garantia da aplicação"
                  suffix={settings.warrantyMonths === 1 ? 'mês' : 'meses'}
                  decimals={0}
                  value={settings.warrantyMonths ?? null}
                  error={errors.warrantyMonths}
                  loading={loading}
                  onChange={(v) => patch({ warrantyMonths: v })}
                  hint={settings.warrantyMonths === 0 ? 'Com 0, o PDF não traz linha de garantia.' : undefined}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="terms-execution" className={cn(labelClass, 'flex items-center gap-2')}>
                  <span className="text-slate-500 [&_svg]:size-4" aria-hidden>
                    <Hourglass />
                  </span>
                  Prazo de execução
                </label>
                {loading ? (
                  <Skeleton className="h-11 w-full rounded-lg" />
                ) : (
                  <input
                    id="terms-execution"
                    type="text"
                    autoComplete="off"
                    maxLength={QUOTE_TERMS_LIMITS.executionTermsMax}
                    placeholder={QUOTE_TERMS_DEFAULTS.executionTerms}
                    aria-invalid={Boolean(errors.executionTerms)}
                    aria-describedby={errors.executionTerms ? 'terms-execution-hint' : undefined}
                    value={settings.executionTerms ?? ''}
                    onChange={(e) => patch({ executionTerms: e.target.value })}
                    className={cn(
                      inputClass,
                      'h-11 text-base',
                      errors.executionTerms && 'border-red-500/60 focus-visible:outline-red-500',
                    )}
                  />
                )}
                {errors.executionTerms && (
                  <p id="terms-execution-hint" className={errorClass} role="alert">
                    {errors.executionTerms}
                  </p>
                )}
              </div>

              <div className="min-w-0">
                <label htmlFor="terms-extra" className={cn(labelClass, 'flex items-center gap-2')}>
                  <span className="text-slate-500 [&_svg]:size-4" aria-hidden>
                    <FileText />
                  </span>
                  Termos adicionais
                </label>
                {loading ? (
                  <Skeleton className="h-24 w-full rounded-lg" />
                ) : (
                  <textarea
                    id="terms-extra"
                    rows={3}
                    maxLength={QUOTE_TERMS_LIMITS.extraTermsMax}
                    placeholder="Ex.: O agendamento é confirmado com o pagamento do sinal."
                    aria-describedby="terms-extra-hint"
                    value={settings.extraTerms ?? ''}
                    onChange={(e) => patch({ extraTerms: e.target.value })}
                    className={cn(inputClass, 'h-auto min-h-24 resize-y py-2.5')}
                  />
                )}
                <p id="terms-extra-hint" className={hintClass}>
                  Opcional. Um termo por linha.
                </p>
              </div>
            </CardBody>
          </Card>
        </div>

        <div className="min-w-0 space-y-4 lg:sticky lg:top-6">
          {loading ? <Skeleton className="h-96 rounded-xl" /> : <PricePreview settings={settings} valid={valid} />}

          {/* Estado de salvamento no desktop */}
          <div className="hidden items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 lg:flex">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span
                className={cn(
                  'size-2 shrink-0 rounded-full',
                  !valid ? 'bg-red-400' : dirty ? 'bg-amber-400' : 'bg-emerald-400',
                )}
              />
              <span className="truncate text-slate-300">{statusText}</span>
            </div>
            {dirty && (
              <Button variant="ghost" size="sm" onClick={handleDiscard}>
                Descartar
              </Button>
            )}
          </div>
        </div>
      </div>

      <FixedCostsDialog
        open={expensesOpen}
        onClose={() => setExpensesOpen(false)}
        onApply={(total) => {
          patch({ fixedCosts: total });
          setExpensesOpen(false);
        }}
      />
    </div>
  );
}
