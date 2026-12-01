import { useEffect, useMemo, useRef, useState } from 'react';
import { Scissors } from 'lucide-react';
import { Alert } from './ui/Feedback';
import { cn } from '../lib/utils';
import {
  packPartsIntoRolls,
  repeatPartsForFleet,
  placedPartsAreaM2,
  billableMaterialM2,
  ROLL_WASTE_FACTOR,
  type NestingPartInput,
} from '../utils/rollNesting';

interface RollNestingPreviewProps {
  rollWidth: number;
  rollLength: number;
  parts: NestingPartInput[];
  materialLabel?: string;
  accent?: 'indigo' | 'emerald';
  /** Frota: as peças são repetidas por veículo e encaixadas juntas nos rolos. */
  vehicleQuantity?: number;
  /** Linha extra abaixo do material (ex.: itens que usam este rolo). */
  caption?: string;
}

type Accent = NonNullable<RollNestingPreviewProps['accent']>;

/** Peças automotivas fixas agrupadas por natureza, para colorir o plano por categoria. */
type PartCategory = 'panel' | 'opening' | 'structural';

const PART_CATEGORY_BY_SOURCE_ID: Record<string, PartCategory> = {
  CAP: 'panel',
  TET: 'panel',
  PCD: 'panel',
  PCE: 'panel',
  PTD: 'panel',
  PTE: 'panel',
  MAL: 'opening',
  PDD: 'opening',
  PDE: 'opening',
  PTD_DOOR: 'opening',
  PTE_DOOR: 'opening',
  PCD_BUMP: 'structural',
  PCT_BUMP: 'structural',
  SAI_D: 'structural',
  SAI_E: 'structural',
  RET_D: 'structural',
  RET_E: 'structural',
  MAC_D: 'structural',
  AER: 'structural',
  COL: 'structural',
  GRA: 'structural',
};

function categoryForPart(sourceId: string): PartCategory | undefined {
  return PART_CATEGORY_BY_SOURCE_ID[sourceId];
}

const CATEGORY_TONE: Record<PartCategory, { box: string; selected: string; swatch: string; label: string }> = {
  panel: {
    box: 'border-brand-400/50 bg-brand-950/70 text-brand-100 hover:border-brand-300/70',
    selected: 'border-brand-200 bg-brand-500/45 text-white ring-2 ring-brand-300/40',
    swatch: 'border-brand-400/60 bg-brand-950',
    label: 'Painéis',
  },
  opening: {
    box: 'border-teal-400/45 bg-teal-950/70 text-teal-100 hover:border-teal-300/70',
    selected: 'border-teal-200 bg-teal-500/40 text-white ring-2 ring-teal-300/40',
    swatch: 'border-teal-400/60 bg-teal-950',
    label: 'Portas e tampa',
  },
  structural: {
    box: 'border-slate-500/60 bg-slate-800/80 text-slate-200 hover:border-slate-400/70',
    selected: 'border-slate-200 bg-slate-600/70 text-white ring-2 ring-slate-300/40',
    swatch: 'border-slate-500/70 bg-slate-800',
    label: 'Demais peças',
  },
};

/** Sem categoria (peças do decorativo): mesmo tom de "painéis" nas duas calculadoras. */
function fallbackTone(_accent: Accent) {
  return CATEGORY_TONE.panel;
}

const ROLL_VISUAL_HEIGHT_PX = 140;

function formatMeters(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

/** Escala aproximada (estilo desenho técnico) assumindo ~96dpi de tela. */
function computeDisplayScale(rollWidthMeters: number): number {
  if (rollWidthMeters <= 0) return 1;
  const pxPerMeter = ROLL_VISUAL_HEIGHT_PX / rollWidthMeters;
  const cmPerMeterOnScreen = (pxPerMeter / 96) * 2.54;
  const rawScale = 100 / cmPerMeterOnScreen;
  return Math.max(1, Math.round(rawScale / 5) * 5);
}

export default function RollNestingPreview({
  rollWidth,
  rollLength,
  parts,
  materialLabel,
  accent = 'indigo',
  vehicleQuantity = 1,
  caption,
}: RollNestingPreviewProps) {
  const fleetSize = Math.max(1, Math.floor(vehicleQuantity));
  const nesting = useMemo(
    () => packPartsIntoRolls(repeatPartsForFleet(parts, fleetSize), rollWidth, rollLength),
    [parts, rollWidth, rollLength, fleetSize],
  );
  const rolls = nesting.rolls;
  const displayScale = useMemo(() => computeDisplayScale(rollWidth), [rollWidth]);

  const placedAreaM2 = useMemo(() => placedPartsAreaM2(nesting.placed), [nesting.placed]);
  const billableAreaM2 = useMemo(() => billableMaterialM2(placedAreaM2), [placedAreaM2]);
  const wastePercent = Math.round((ROLL_WASTE_FACTOR - 1) * 100);

  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  // Cada rolo é desenhado no comprimento físico: nada passa do fim dele.
  const rollVisualWidthPx = (rollLength / rollWidth) * ROLL_VISUAL_HEIGHT_PX;
  const pxPerMeter = rollVisualWidthPx / rollLength;

  useEffect(() => {
    setSelectedPartId(null);
  }, [parts, rollWidth, rollLength, fleetSize]);

  useEffect(() => {
    if (!selectedPartId || !scrollContainerRef.current) return;
    const part = nesting.placed.find((p) => p.id === selectedPartId);
    if (!part) return;
    const container = scrollContainerRef.current;
    const center = (part.y + part.height / 2) * pxPerMeter;
    container.scrollTo({ left: Math.max(0, center - container.clientWidth / 2), behavior: 'smooth' });
  }, [selectedPartId, nesting.placed, pxPerMeter]);

  const togglePartSelection = (partId: string) => {
    setSelectedPartId((current) => (current === partId ? null : partId));
  };

  const usedCategories = useMemo(() => {
    const found = new Set<PartCategory>();
    for (const part of nesting.placed) {
      const category = categoryForPart(part.baseId ?? part.sourceId ?? part.id);
      if (category) found.add(category);
    }
    return (Object.keys(CATEGORY_TONE) as PartCategory[]).filter((c) => found.has(c));
  }, [nesting.placed]);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/50 shadow-(--shadow-card)">
      <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 px-4 pt-4 pb-3.5 sm:px-5 sm:pt-5 sm:pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-slate-800/80 text-slate-300">
            <Scissors size={16} />
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold leading-6 text-white">
              Plano de corte
              <span className="font-normal text-slate-400 tabular-nums">
                {' '}· rolo {formatMeters(rollWidth)} × {formatMeters(rollLength)} m
              </span>
            </h3>
            {materialLabel && <p className="mt-0.5 text-sm text-slate-400 break-words">{materialLabel}</p>}
            {caption && <p className="mt-0.5 text-xs text-slate-500 break-words">{caption}</p>}
            {fleetSize > 1 && nesting.usedLength > 0.001 && (
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {fleetSize} veículos · {formatMeters(nesting.usedLength / fleetSize)} m por veículo em média
              </p>
            )}
          </div>
        </div>
        <span className="mt-1 shrink-0 text-xs text-slate-500 tabular-nums max-sm:hidden" title="Escala aproximada do desenho">
          Escala 1:{displayScale}
        </span>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
      {rolls.length > 1 && (
        <ul className="flex flex-wrap gap-2" aria-label="Metragem por rolo">
          {rolls.map((roll) => (
            <li
              key={roll.index}
              className="rounded-md border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-xs text-slate-300"
            >
              <span className="font-medium text-white">Rolo {roll.index + 1}</span>
              {roll.index > 0 && <span className="text-slate-500"> (complementar)</span>}
              <span className="tabular-nums">
                {' '}&middot; {formatMeters(roll.usedLength)} de {formatMeters(rollLength)} m
              </span>
              {roll.leftoverLength > 0.001 && (
                <span className="text-slate-500 tabular-nums">
                  {' '}&middot; sobra {formatMeters(roll.leftoverLength)} m
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <div
        ref={scrollContainerRef}
        className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 sm:p-4 overflow-x-auto overscroll-x-contain"
        onClick={() => setSelectedPartId(null)}
      >
        <div className="space-y-3 mx-auto" style={{ width: rollVisualWidthPx, minWidth: 280 }}>
          {rolls.map((roll) => (
            <div key={roll.index} className="space-y-1">
              {rolls.length > 1 && (
                <p className="sticky left-0 w-fit text-xs text-slate-500 tabular-nums">
                  Rolo {roll.index + 1} &middot; {formatMeters(roll.usedLength)} m
                </p>
              )}
              <div
                className="relative rounded-md border border-slate-700/70 bg-slate-900/40"
                style={{ width: rollVisualWidthPx, minWidth: 280, height: ROLL_VISUAL_HEIGHT_PX }}
              >
                {nesting.placed
                  .filter((part) => part.rollIndex === roll.index)
                  .map((part) => {
                    const leftPx = part.y * pxPerMeter;
                    const topPx = (part.x / rollWidth) * ROLL_VISUAL_HEIGHT_PX;
                    const widthPx = part.height * pxPerMeter;
                    const heightPx = (part.width / rollWidth) * ROLL_VISUAL_HEIGHT_PX;
                    const isSelected = selectedPartId === part.id;
                    const isDimmed = selectedPartId !== null && !isSelected;
                    const category = categoryForPart(part.baseId ?? part.sourceId ?? part.id);
                    const tone = category ? CATEGORY_TONE[category] : fallbackTone(accent);
                    const isNarrowTall = widthPx < 40 && heightPx > widthPx * 1.8;
                    const showName = isNarrowTall || (widthPx > 28 && heightPx > 16);

                    return (
                      <button
                        type="button"
                        key={part.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePartSelection(part.id);
                        }}
                        className={cn(
                          'absolute flex items-center justify-center text-center overflow-hidden transition-[opacity,background-color,border-color] duration-200 cursor-pointer p-0 font-inherit border rounded-[3px]',
                          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-400',
                          isSelected ? cn(tone.selected, 'z-20') : cn(tone.box, 'z-10'),
                          isDimmed && 'opacity-35 saturate-50',
                        )}
                        style={{ left: leftPx, top: topPx, width: widthPx, height: heightPx }}
                        title={part.name}
                        aria-pressed={isSelected}
                        aria-label={part.name}
                      >
                        {isNarrowTall ? (
                          <span
                            className="text-[9px] font-medium leading-none px-0.5"
                            style={{ writingMode: 'vertical-rl' }}
                          >
                            {part.name}
                          </span>
                        ) : showName ? (
                          <span className="text-[9px] sm:text-[10px] font-medium leading-tight px-0.5 line-clamp-3">
                            {part.name}
                          </span>
                        ) : (
                          <span className="text-[7px] font-medium truncate w-full px-0.5">
                            {part.name.slice(0, 4)}
                          </span>
                        )}
                      </button>
                    );
                  })}

                {roll.leftoverLength > 0.001 && (
                  <div
                    className="absolute top-0 bottom-0 bg-slate-800/50 border-l border-dashed border-slate-500/70 flex items-center justify-center z-0 rounded-r-md"
                    style={{ left: roll.usedLength * pxPerMeter, width: roll.leftoverLength * pxPerMeter }}
                  >
                    <div className="flex flex-col items-center text-center px-1">
                      <span className="text-[10px] text-slate-400">Sobra</span>
                      <span className="text-[10px] sm:text-xs font-medium text-slate-200 tabular-nums">
                        {formatMeters(roll.leftoverLength)} m
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {usedCategories.length > 1 && (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400" aria-label="Legenda">
          {usedCategories.map((category) => (
            <li key={category} className="inline-flex items-center gap-1.5">
              <span className={cn('size-3 rounded-[3px] border', CATEGORY_TONE[category].swatch)} aria-hidden />
              {CATEGORY_TONE[category].label}
            </li>
          ))}
          <li className="text-slate-500">Toque numa peça para destacá-la.</li>
        </ul>
      )}

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-lg border border-slate-800 bg-slate-800">
        <StatTile
          label="Rolos usados"
          value={String(rolls.length)}
          valueClass={rolls.length > 1 ? 'text-amber-300' : undefined}
        />
        <StatTile label="Comprimento usado" value={`${formatMeters(nesting.usedLength)} m`} />
        <StatTile label="Área das peças" value={`${formatMeters(placedAreaM2)} m²`} />
        <StatTile
          label="Material faturado"
          value={`${formatMeters(billableAreaM2)} m²`}
          hint={`+${wastePercent}%`}
        />
      </dl>

      {nesting.unplaced.length > 0 && (
        <Alert tone="warning" title="Peças fora do plano">
          <ul className="mt-1 space-y-1.5">
            {nesting.unplaced.map((part) => (
              <li key={part.id}>
                <span className="font-medium text-amber-100">{part.name}</span>
                <span className="text-amber-200/80"> — {part.reason}</span>
              </li>
            ))}
          </ul>
        </Alert>
      )}
      </div>
    </section>
  );
}

function StatTile({
  label,
  value,
  hint,
  valueClass,
}: {
  label: string;
  value: string;
  hint?: string;
  valueClass?: string;
}) {
  return (
    <div className="min-w-0 bg-slate-950/70 px-3 py-2.5">
      <dt className="text-xs text-slate-500 truncate">{label}</dt>
      <dd className={cn('mt-0.5 text-sm sm:text-base font-semibold tabular-nums truncate', valueClass ?? 'text-white')}>
        {value}
        {hint && <span className="ml-1.5 text-xs font-normal text-slate-500">{hint}</span>}
      </dd>
    </div>
  );
}
