import { useEffect, useMemo, useState } from 'react';
import { FileText, Send } from 'lucide-react';
import {
  FinancialSettings,
  Material,
  ServiceRequest,
  ServiceRequestItemRecord,
} from '../../types';
import { databaseService } from '../../services/databaseService';
import { applicatorService } from '../../services/applicatorService';
import { formatCurrency } from '../../lib/utils';
import { Alert, Button, Field, Input, LoadingBlock, Select, Textarea } from '../ui';

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function parsePositive(value: string): number | null {
  const n = Number(value.replace(',', '.'));
  return value.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null;
}

interface ItemDraft {
  brand: string;
  line: string;
  materialId: string;
  customPrice: string;
  finalPrice: string;
}

const EMPTY_DRAFT: ItemDraft = { brand: '', line: '', materialId: '', customPrice: '', finalPrice: '' };

/** Conta de um item, igual à das calculadoras e à do servidor. */
function computeItem(
  item: ServiceRequestItemRecord,
  draft: ItemDraft,
  materials: Material[],
  settings: FinancialSettings | null,
  laborOnly: boolean,
) {
  const material = materials.find((m) => m.id === draft.materialId);
  const ready = laborOnly || Boolean(material);
  const pricePerM2 = laborOnly ? 0 : (parsePositive(draft.customPrice) ?? material?.pricePerM2 ?? 0);
  if (!settings || !ready) return { material, ready, pricePerM2, totals: null, finalValue: 0 };
  const materialCost = item.estimatedM2 * pricePerM2;
  const laborCost = item.estimatedHours * settings.hourlyRate;
  const suggested =
    (materialCost + laborCost) *
    (1 + settings.profitMarginPercentage / 100) *
    (1 + settings.taxPercentage / 100);
  return {
    material,
    ready,
    pricePerM2,
    totals: { materialCost, laborCost, suggested },
    finalValue: parsePositive(draft.finalPrice) ?? suggested,
  };
}

/** Monta a proposta com material do catálogo e valor real de cada item do pedido. */
export default function ProposalPanel({
  request,
  onSent,
  onCancel,
}: {
  request: ServiceRequest;
  onSent: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [settings, setSettings] = useState<FinancialSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, ItemDraft>>({});
  const [note, setNote] = useState(request.proposal?.note || '');

  const items = request.requestItems;
  const multi = items.length > 1;
  const laborOnly = request.supplyMode === 'mao_de_obra';

  useEffect(() => {
    let cancelled = false;
    Promise.all([databaseService.getMaterials(), databaseService.getFinancialSettings()])
      .then(([list, financial]) => {
        if (cancelled) return;
        const priced = list.filter((m) => m.pricePerM2 > 0);
        setMaterials(priced);
        setSettings(financial);
        // Reabre a proposta anterior como ponto de partida, item a item.
        const initial: Record<string, ItemDraft> = {};
        for (const item of items) {
          const previous = request.proposal?.items.find((p) => p.requestItemId === item.id);
          const draft = { ...EMPTY_DRAFT };
          if (previous) {
            draft.finalPrice = String(previous.price);
            const mat = priced.find((m) => m.id === previous.materialId && m.type === item.materialType);
            if (mat && !laborOnly) {
              draft.brand = mat.brand;
              draft.line = mat.line;
              draft.materialId = mat.id;
              if (previous.pricePerM2 !== mat.pricePerM2) draft.customPrice = String(previous.pricePerM2);
            }
          }
          initial[item.id] = draft;
        }
        setDrafts(initial);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Erro ao carregar o catálogo');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const results = items.map((item) =>
    computeItem(item, drafts[item.id] ?? EMPTY_DRAFT, materials, settings, laborOnly),
  );
  const allReady = results.every((r) => r.ready);
  const total = results.reduce((acc, r) => acc + r.finalValue, 0);

  const updateDraft = (itemId: string, patch: Partial<ItemDraft>) =>
    setDrafts((prev) => ({ ...prev, [itemId]: { ...(prev[itemId] ?? EMPTY_DRAFT), ...patch } }));

  const handleSend = async () => {
    const missing = results.findIndex((r) => !r.ready);
    if (missing >= 0) {
      setError(
        `${multi ? `Item ${missing + 1}: ` : ''}escolha marca, linha e cor/textura do material.`,
      );
      return;
    }
    setSending(true);
    setError('');
    try {
      await applicatorService.sendProposal(request.id, {
        note,
        items: items.map((item, index) => {
          const draft = drafts[item.id] ?? EMPTY_DRAFT;
          return {
            requestItemId: item.id,
            materialId: laborOnly ? undefined : results[index].material?.id,
            customPricePerM2: laborOnly ? null : parsePositive(draft.customPrice),
            finalPrice: parsePositive(draft.finalPrice),
          };
        }),
      });
      await onSent();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar a proposta');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/40">
        <LoadingBlock label="Carregando catálogo…" className="py-8" />
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-brand-500/25 bg-slate-950/40">
      <div className="flex items-start gap-3 border-b border-slate-800/80 px-4 py-4 sm:px-5">
        <span className="grid place-items-center size-8 shrink-0 rounded-lg bg-brand-500/10 text-brand-400">
          <FileText size={16} />
        </span>
        <div className="min-w-0">
          <h4 className="text-[15px] font-semibold text-white leading-6">
            {request.proposal ? 'Editar proposta' : 'Montar proposta'}
          </h4>
          <p className="mt-0.5 text-sm text-slate-400 leading-relaxed">
            {laborOnly && 'Cotação só da aplicação: o cliente fornece o material e ele não entra no valor. '}
            O valor é calculado com as suas configurações financeiras sobre a área e as horas
            estimadas{multi ? ' de cada item' : ''}.
          </p>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {items.map((item, index) => (
          <div key={item.id}>
            <ItemEditor
              item={item}
              index={index}
              multi={multi}
              laborOnly={laborOnly}
              draft={drafts[item.id] ?? EMPTY_DRAFT}
              onChange={(patch) => updateDraft(item.id, patch)}
              materials={materials}
              settings={settings}
              result={results[index]}
            />
          </div>
        ))}

        {multi && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-700/80 bg-slate-900 px-4 py-3">
            <span className="text-sm font-medium text-slate-200">Total para o cliente</span>
            <span className="text-xl font-semibold text-white tabular-nums">
              {allReady ? formatCurrency(total) : '—'}
            </span>
          </div>
        )}

        <Field label="Mensagem ao cliente" htmlFor={`proposal-note-${request.id}`} hint="Opcional. Aparece junto com a proposta.">
          <Textarea
            id={`proposal-note-${request.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="Prazo, condições de pagamento, garantia…"
          />
        </Field>

        {error && <Alert tone="danger">{error}</Alert>}
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-800/80 bg-slate-950/30 px-4 py-4 sm:flex-row sm:justify-end sm:px-5 rounded-b-xl">
        <Button variant="secondary" onClick={onCancel} disabled={sending}>
          Voltar
        </Button>
        <Button
          variant="primary"
          icon={<Send />}
          loading={sending}
          onClick={() => void handleSend()}
          disabled={sending || !allReady}
        >
          Enviar proposta ao cliente
        </Button>
      </div>
    </div>
  );
}

function ItemEditor({
  item,
  index,
  multi,
  laborOnly,
  draft,
  onChange,
  materials,
  settings,
  result,
}: {
  item: ServiceRequestItemRecord;
  index: number;
  multi: boolean;
  laborOnly: boolean;
  draft: ItemDraft;
  onChange: (patch: Partial<ItemDraft>) => void;
  materials: Material[];
  settings: FinancialSettings | null;
  result: ReturnType<typeof computeItem>;
}) {
  // Só materiais do tipo que o cliente pediu para este item são compatíveis.
  const compatible = useMemo(
    () => materials.filter((m) => m.type === item.materialType),
    [materials, item.materialType],
  );
  const brands = useMemo(() => uniqueSorted(compatible.map((m) => m.brand)), [compatible]);
  const lines = useMemo(
    () => uniqueSorted(compatible.filter((m) => m.brand === draft.brand).map((m) => m.line)),
    [compatible, draft.brand],
  );
  const colors = useMemo(
    () =>
      compatible
        .filter((m) => m.brand === draft.brand && m.line === draft.line)
        .sort((a, b) => a.colorTexture.localeCompare(b.colorTexture, 'pt-BR')),
    [compatible, draft.brand, draft.line],
  );
  const { material, totals, pricePerM2, finalValue } = result;
  const idp = `proposal-${item.id}`;

  return (
    <div className={multi ? 'space-y-4 rounded-lg border border-slate-800 bg-slate-900/50 p-4' : 'space-y-4'}>
      {multi && (
        <div className="flex items-start gap-2.5">
          <span className="mt-px grid place-items-center size-5 shrink-0 rounded-md bg-brand-500/15 text-[11px] font-medium text-brand-300 tabular-nums">
            {index + 1}
          </span>
          <p className="text-sm font-medium text-white leading-snug break-words">
            {item.scopeLabel}
            <span className="font-normal text-slate-400"> · {item.materialType}</span>
          </p>
        </div>
      )}

      {laborOnly ? (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-4 py-3">
          <p className="text-xs font-medium text-amber-300">Material fornecido pelo cliente</p>
          <p className="mt-0.5 text-sm text-white">
            {item.clientMaterial
              ? `${item.clientMaterial.product} · ${item.clientMaterial.color}`
              : item.materialType}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Tipo (pedido pelo cliente)">
            <p className="h-10 flex items-center px-3 rounded-lg border border-slate-800 bg-slate-900/60 text-sm text-slate-300">
              {item.materialType}
            </p>
          </Field>
          <Field label="Marca" htmlFor={`${idp}-brand`}>
            <Select
              id={`${idp}-brand`}
              value={draft.brand}
              disabled={brands.length === 0}
              onChange={(e) => onChange({ brand: e.target.value, line: '', materialId: '' })}
            >
              <option value="">{brands.length === 0 ? 'Nenhum produto deste tipo' : 'Selecione'}</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Linha / produto" htmlFor={`${idp}-line`}>
            <Select
              id={`${idp}-line`}
              value={draft.line}
              disabled={!draft.brand}
              onChange={(e) => onChange({ line: e.target.value, materialId: '' })}
            >
              <option value="">Selecione</option>
              {lines.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cor / textura" htmlFor={`${idp}-color`}>
            <Select
              id={`${idp}-color`}
              value={draft.materialId}
              disabled={!draft.line}
              onChange={(e) => onChange({ materialId: e.target.value })}
            >
              <option value="">Selecione</option>
              {colors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.colorTexture || m.name} — {formatCurrency(m.pricePerM2)}/m²
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}

      {totals && settings && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {material && !laborOnly && (
              <Field label="Preço por m²" htmlFor={`${idp}-ppm`} hint="Opcional — deixe vazio para usar o do catálogo.">
                <Input
                  id={`${idp}-ppm`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.01}
                  value={draft.customPrice}
                  onChange={(e) => onChange({ customPrice: e.target.value })}
                  placeholder={`Catálogo: ${material.pricePerM2.toFixed(2)}`}
                  className="tabular-nums"
                />
              </Field>
            )}
            <Field label="Valor final" htmlFor={`${idp}-final`} hint="Opcional — deixe vazio para usar o sugerido.">
              <Input
                id={`${idp}-final`}
                type="number"
                inputMode="decimal"
                min={0}
                step={0.01}
                value={draft.finalPrice}
                onChange={(e) => onChange({ finalPrice: e.target.value })}
                placeholder={`Sugerido: ${totals.suggested.toFixed(2)}`}
                className="tabular-nums"
              />
            </Field>
          </div>

          <dl className="rounded-lg border border-slate-800 bg-slate-950/50 px-4 py-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">
                {laborOnly
                  ? 'Material (fornecido pelo cliente)'
                  : `Material (${item.estimatedM2} m² × ${formatCurrency(pricePerM2)})`}
              </dt>
              <dd className="text-slate-200 shrink-0 tabular-nums">{formatCurrency(totals.materialCost)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">
                Mão de obra ({item.estimatedHours} h × {formatCurrency(settings.hourlyRate)})
              </dt>
              <dd className="text-slate-200 shrink-0 tabular-nums">{formatCurrency(totals.laborCost)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">
                Sugerido (margem {settings.profitMarginPercentage}% + imposto{' '}
                {settings.taxPercentage}%)
              </dt>
              <dd className="text-slate-200 shrink-0 tabular-nums">{formatCurrency(totals.suggested)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 pt-2 mt-1 border-t border-slate-800">
              <dt className="font-medium text-white">
                {multi ? 'Valor deste item' : 'Valor para o cliente'}
              </dt>
              <dd className="text-base font-semibold text-white shrink-0 tabular-nums">{formatCurrency(finalValue)}</dd>
            </div>
          </dl>
        </>
      )}
    </div>
  );
}
