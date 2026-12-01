import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Field, Select, inputClass, labelClass } from './ui/Field';
import { Alert, Skeleton } from './ui/Feedback';
import { Material } from '../types';
import { cn } from '../lib/utils';
import {
  filterMaterialsByContext,
  getMaterialBrands,
  getMaterialColorLabel,
  getMaterialLinesForBrand,
  getMaterialColorsForBrandLine,
  resolveSelectionFromMaterialId,
  type MaterialSelectionContext,
} from '../utils/materialSelection';

interface MaterialCascadeSelectProps {
  materials: Material[];
  context: MaterialSelectionContext;
  selectedMaterialId: string;
  onSelectMaterialId: (id: string) => void;
  onSelectionChange?: () => void;
  /** Mantido por compatibilidade (o destaque é sempre a cor da marca). */
  accent?: 'indigo' | 'emerald';
  className?: string;
  /** Materiais ainda carregando: mostra skeleton em vez de "Nenhum material disponível". */
  loading?: boolean;
  /** Falha ao carregar os materiais: mostra o erro em vez de "Nenhum material disponível". */
  loadError?: ReactNode;
}

function contextKey(context: MaterialSelectionContext): string {
  return context.mode === 'decorative'
    ? `decorative:${context.subType ?? ''}`
    : 'automotive';
}

export default function MaterialCascadeSelect({
  materials,
  context,
  selectedMaterialId,
  onSelectMaterialId,
  onSelectionChange,
  className,
  loading = false,
  loadError,
}: MaterialCascadeSelectProps) {
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedLine, setSelectedLine] = useState('');

  const filterKey = contextKey(context);
  const idPrefix = `material-${useId().replace(/:/g, '')}`;

  const filteredMaterials = useMemo(
    () => filterMaterialsByContext(materials, context),
    [materials, filterKey, context],
  );

  const brands = useMemo(
    () => getMaterialBrands(filteredMaterials),
    [filteredMaterials],
  );

  const lines = useMemo(
    () => (selectedBrand ? getMaterialLinesForBrand(filteredMaterials, selectedBrand) : []),
    [filteredMaterials, selectedBrand],
  );

  const colorOptions = useMemo(
    () =>
      selectedBrand && selectedLine
        ? getMaterialColorsForBrandLine(filteredMaterials, selectedBrand, selectedLine)
        : [],
    [filteredMaterials, selectedBrand, selectedLine],
  );

  useEffect(() => {
    if (!selectedMaterialId) return;
    const resolved = resolveSelectionFromMaterialId(filteredMaterials, selectedMaterialId);
    if (!resolved) return;
    setSelectedBrand(resolved.brand);
    setSelectedLine(resolved.line);
  }, [selectedMaterialId, filteredMaterials]);

  useEffect(() => {
    if (selectedMaterialId) return;
    setSelectedBrand('');
    setSelectedLine('');
  }, [filterKey, selectedMaterialId]);

  const notifyChange = () => {
    onSelectionChange?.();
  };

  const brandId = `${idPrefix}-brand`;
  const lineId = `${idPrefix}-line`;
  const colorId = `${idPrefix}-color`;

  if (loading) {
    return (
      <div className={cn('relative z-10 space-y-4', className)} aria-busy="true">
        <p className="sr-only" role="status">
          Carregando materiais…
        </p>
        {['Marca', 'Linha / produto', 'Cor / textura'].map((label) => (
          <div key={label} aria-hidden>
            <p className={labelClass}>{label}</p>
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
        <p className="flex items-center gap-2 text-xs text-slate-500" aria-hidden>
          <span className="size-3 rounded-full border-2 border-slate-700 border-t-brand-500 animate-spin" />
          Carregando materiais…
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={cn('relative z-10 space-y-4', className)}>
        <Alert tone="danger" title="Não foi possível carregar os materiais">
          {loadError}
        </Alert>
      </div>
    );
  }

  return (
    <div className={cn('relative z-10 space-y-4', className)}>
      <Field label="Marca" htmlFor={brandId}>
        <Select
          id={brandId}
          value={selectedBrand}
          onChange={(e) => {
            const brand = e.target.value;
            setSelectedBrand(brand);
            setSelectedLine('');
            onSelectMaterialId('');
            notifyChange();
          }}
        >
          <option value="">Selecione a marca…</option>
          {brands.map((brand) => (
            <option key={brand} value={brand}>
              {brand}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <Field label="Linha / produto" htmlFor={lineId}>
          <Select
            id={lineId}
            value={selectedLine}
            disabled={!selectedBrand}
            onChange={(e) => {
              setSelectedLine(e.target.value);
              onSelectMaterialId('');
              notifyChange();
            }}
          >
            <option value="">{selectedBrand ? 'Selecione a linha…' : 'Escolha a marca primeiro'}</option>
            {lines.map((line) => (
              <option key={line} value={line}>
                {line}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Cor / textura" htmlFor={colorId}>
          <Select
            id={colorId}
            value={selectedMaterialId}
            disabled={!selectedBrand || !selectedLine}
            onChange={(e) => {
              onSelectMaterialId(e.target.value);
              notifyChange();
            }}
          >
            <option value="">{selectedLine ? 'Selecione a cor…' : 'Escolha a linha primeiro'}</option>
            {colorOptions.map((material) => (
              <option key={material.id} value={material.id}>
                {getMaterialColorLabel(material)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {filteredMaterials.length === 0 && (
        <Alert tone="warning">Nenhum material disponível para este módulo. Importe materiais no catálogo.</Alert>
      )}
    </div>
  );
}

function toPriceText(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

/** "1.234,56" / "1234.5" / "150" → número; vazio ou inválido → null. */
function parsePrice(raw: string): number | null {
  const text = raw.trim().replace(/\s|R\$/g, '');
  if (!text) return null;
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : null;
}

/**
 * "Valor por m²" do material: aceita vírgula, aceita campo vazio enquanto digita
 * (o cálculo usa o valor do catálogo) e, ao sair vazio, volta ao valor do catálogo.
 * Nunca entrega NaN: `onChange(null)` = usar o catálogo.
 */
export function MaterialPricePerM2Field({
  id,
  value,
  catalogPrice,
  onChange,
}: {
  id: string;
  /** Valor customizado só deste orçamento; null = valor do catálogo. */
  value: number | null;
  catalogPrice: number;
  onChange: (value: number | null) => void;
}) {
  // null = sem edição em andamento (o campo mostra o valor efetivo).
  const [draft, setDraft] = useState<string | null>(null);
  const safeCatalog = Number.isFinite(catalogPrice) ? catalogPrice : 0;
  const effective = value !== null && Number.isFinite(value) ? value : safeCatalog;
  const display = draft ?? toPriceText(effective);

  return (
    <Field
      label="Valor por m²"
      htmlFor={id}
      hint={
        value !== null ? (
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              onChange(null);
            }}
            className="text-brand-400 underline-offset-4 hover:text-brand-300 hover:underline"
          >
            Restaurar valor do catálogo
          </button>
        ) : (
          'Valor do catálogo. Altere para usar outro valor só neste orçamento.'
        )
      }
    >
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
          R$
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={display}
          placeholder={toPriceText(safeCatalog)}
          onFocus={() => setDraft(toPriceText(effective))}
          onChange={(e) => {
            const raw = e.target.value;
            if (!/^[\d.,\s]*$/.test(raw)) return;
            setDraft(raw);
            if (!raw.trim()) {
              onChange(null);
              return;
            }
            const parsed = parsePrice(raw);
            if (parsed !== null) onChange(parsed);
          }}
          onBlur={() => setDraft(null)}
          className={cn(inputClass, 'pl-10 tabular-nums')}
        />
      </div>
    </Field>
  );
}
