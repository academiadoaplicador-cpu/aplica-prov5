import { useEffect, useId } from 'react';
import { Field, Select } from './ui/Field';
import { Material } from '../types';
import { cn } from '../lib/utils';
import {
  formatRollOptionList,
  getDefaultRollSelection,
  getMaterialRollOptions,
} from '../utils/materialRoll';

interface MaterialRollDimensionSelectProps {
  material: Material | undefined;
  selectedWidth: number | null;
  selectedLength: number | null;
  onSelectWidth: (width: number) => void;
  onSelectLength: (length: number) => void;
  /** Mantido por compatibilidade (o destaque é sempre a cor da marca). */
  accent?: 'indigo' | 'emerald';
  className?: string;
}

export default function MaterialRollDimensionSelect({
  material,
  selectedWidth,
  selectedLength,
  onSelectWidth,
  onSelectLength,
  className,
}: MaterialRollDimensionSelectProps) {
  const { widths, lengths } = getMaterialRollOptions(material);
  const baseId = `roll-${useId().replace(/:/g, '')}`;
  const widthId = `${baseId}-width`;
  const lengthId = `${baseId}-length`;

  useEffect(() => {
    if (!material) return;
    const defaults = getDefaultRollSelection(material);
    if (!defaults) return;
    onSelectWidth(defaults.width);
    onSelectLength(defaults.length);
  }, [material?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!material || (widths.length === 0 && lengths.length === 0)) return null;

  const showWidthSelect = widths.length > 1;
  const showLengthSelect = lengths.length > 1;
  const fmt = (value: number | undefined) => (value === undefined ? '—' : value.toFixed(2).replace('.', ','));

  if (!showWidthSelect && !showLengthSelect) {
    return (
      <div
        className={cn(
          'flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-sm',
          className,
        )}
      >
        <span className="text-slate-400">Rolo</span>
        <span className="text-slate-200 tabular-nums">
          {formatRollOptionList(widths)} × {formatRollOptionList(lengths)}
        </span>
      </div>
    );
  }

  const staticValue = (text: string) => (
    <p className="h-10 flex items-center rounded-lg border border-slate-800 bg-slate-950/30 px-3 text-sm text-slate-300 tabular-nums">
      {text}
    </p>
  );

  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className="mb-1.5 text-sm font-medium text-slate-300">Formato do rolo</legend>
      <div className="grid grid-cols-2 gap-3">
        <Field label={<span className="text-xs font-normal text-slate-400">Largura</span>} htmlFor={widthId}>
          {showWidthSelect ? (
            <Select
              id={widthId}
              value={selectedWidth ?? widths[0]}
              onChange={(e) => onSelectWidth(parseFloat(e.target.value))}
              className="tabular-nums"
            >
              {widths.map((w) => (
                <option key={w} value={w}>
                  {fmt(w)} m
                </option>
              ))}
            </Select>
          ) : (
            staticValue(`${fmt(widths[0])} m`)
          )}
        </Field>

        <Field label={<span className="text-xs font-normal text-slate-400">Comprimento</span>} htmlFor={lengthId}>
          {showLengthSelect ? (
            <Select
              id={lengthId}
              value={selectedLength ?? lengths[0]}
              onChange={(e) => onSelectLength(parseFloat(e.target.value))}
              className="tabular-nums"
            >
              {lengths.map((l) => (
                <option key={l} value={l}>
                  {fmt(l)} m
                </option>
              ))}
            </Select>
          ) : (
            staticValue(`${fmt(lengths[0])} m`)
          )}
        </Field>
      </div>
    </fieldset>
  );
}
