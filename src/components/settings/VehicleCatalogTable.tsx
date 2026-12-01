import { useState } from 'react';
import BudgetNotice from '../budget-mobile/BudgetNotice';
import { useBudgetNotice } from '../../hooks/useBudgetNotice';
import { Trash2, Ruler, Plus, AlertTriangle } from 'lucide-react';
import { Vehicle } from '../../types';
import {
  findVehiclePartWithSameName,
  getAvailableStandardPartsToAdd,
  getVehiclePartList,
  hasPartMeasurement,
  resolveCustomPartId,
} from '../../utils/vehiclePartsUtils';
import { cn } from '../../lib/utils';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { Field, Input, Select, inputClass } from '../ui/Field';
import DataTable, { RowActions, type DataTableColumn, type DataTableFilterProps } from './DataTable';

/** Busca da lista de veículos (termo já em minúsculas). A página usa para as contagens dos filtros. */
export function vehicleMatchesSearch(v: Vehicle, q: string): boolean {
  return `${v.make} ${v.model} ${v.year} ${v.size}`.toLowerCase().includes(q);
}

interface VehicleCatalogTableProps extends DataTableFilterProps {
  vehicles: Vehicle[];
  /** Veículo recém-salvo, destacado na lista. */
  highlightId: string | null;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  isVehicleComplete: (vehicle: Vehicle) => boolean;
}

export default function VehicleCatalogTable({
  vehicles,
  highlightId,
  onEdit,
  onRemove,
  isVehicleComplete,
  ...filterProps
}: VehicleCatalogTableProps) {
  const columns: DataTableColumn<Vehicle>[] = [
    {
      id: 'make',
      header: 'Fabricante',
      sortable: true,
      sortValue: (v) => v.make,
      mobile: 'title',
      cell: (v) => <span className="font-medium text-white">{v.make || '—'}</span>,
      mobileCell: (v) => (
        <span className="font-medium text-white">
          {v.make || '—'} <span className="font-normal text-slate-300">{v.model}</span>
        </span>
      ),
    },
    {
      id: 'model',
      header: 'Modelo',
      sortable: true,
      sortValue: (v) => v.model,
      mobile: 'hidden',
      cell: (v) => <span className="text-slate-200">{v.model}</span>,
    },
    {
      id: 'year',
      header: 'Ano',
      sortable: true,
      sortValue: (v) => v.year,
      className: 'w-24',
      mobile: 'subtitle',
      cell: (v) => <span className="text-slate-300 tabular-nums">{v.year}</span>,
    },
    {
      id: 'size',
      header: 'Porte',
      sortable: true,
      sortValue: (v) => v.size,
      className: 'hidden lg:table-cell',
      mobile: 'subtitle',
      cell: (v) => (
        <span className="text-slate-400 max-w-[240px] truncate block" title={v.size}>
          {v.size.replace(' (', '\n(').split('\n')[0]}
        </span>
      ),
      mobileCell: (v) => <span>{v.size.replace(' (', '\n(').split('\n')[0]}</span>,
    },
    {
      id: 'status',
      header: 'Medidas',
      sortable: true,
      sortValue: (v) => (isVehicleComplete(v) ? 1 : 0),
      className: 'w-36',
      mobile: 'badge',
      cell: (v) =>
        isVehicleComplete(v) ? (
          <Badge tone="success" dot>
            Completas
          </Badge>
        ) : (
          <Badge tone="warning" dot>
            Incompletas
          </Badge>
        ),
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      className: 'w-20',
      mobile: 'actions',
      cell: (v) => (
        <RowActions
          label={`${v.make} ${v.model} ${v.year}`.trim()}
          onEdit={() => onEdit(v.id)}
          onRemove={() => onRemove(v.id)}
        />
      ),
    },
  ];

  return (
    <DataTable
      rows={vehicles}
      getRowId={(v) => v.id}
      columns={columns}
      onSelectRow={(id) => id && onEdit(id)}
      highlightId={highlightId}
      defaultSort={{ columnId: 'make', direction: 'asc' }}
      searchPlaceholder="Buscar veículo ou ano…"
      filterRow={vehicleMatchesSearch}
      emptyMessage="Nenhum veículo na lista."
      itemLabel="veículos"
      {...filterProps}
    />
  );
}

export function VehiclePartsEditor({
  vehicle,
  onUpdate,
}: {
  vehicle: Vehicle;
  onUpdate: (id: string, updates: Partial<Vehicle>) => void;
}) {
  const [partToAdd, setPartToAdd] = useState('');
  const [customPartName, setCustomPartName] = useState('');
  const [customPartError, setCustomPartError] = useState<string | null>(null);
  const [renameErrors, setRenameErrors] = useState<Record<string, string>>({});
  const { notice, showNotice, clearNotice } = useBudgetNotice();
  const configuredParts = getVehiclePartList(vehicle);
  const availableParts = getAvailableStandardPartsToAdd(vehicle);

  const handleAddStandardPart = () => {
    if (!partToAdd) return;
    onUpdate(vehicle.id, {
      partMeasurements: {
        ...vehicle.partMeasurements,
        [partToAdd]: { width: 1.52, length: 0 },
      },
    });
    setPartToAdd('');
    showNotice('Peça padrão adicionada. Preencha as medidas.', 'success');
  };

  const handleAddCustomPart = () => {
    const name = customPartName.trim();
    if (!name) return;

    const duplicate = findVehiclePartWithSameName(vehicle, name);
    if (duplicate) {
      setCustomPartError(`Já existe uma peça com o nome "${duplicate.name}".`);
      return;
    }

    const partId = resolveCustomPartId(name, Object.keys(vehicle.partMeasurements));
    onUpdate(vehicle.id, {
      partMeasurements: {
        ...vehicle.partMeasurements,
        [partId]: { width: 1.52, length: 0, name },
      },
    });
    setCustomPartName('');
    setCustomPartError(null);
    showNotice('Nova peça adicionada. Preencha as medidas.', 'success');
  };

  const handleUpdateCustomPartName = (partId: string, name: string) => {
    const m = vehicle.partMeasurements[partId];
    if (!m) return;

    const trimmed = name.trim();
    if (!trimmed) {
      setRenameErrors((prev) => {
        const next = { ...prev };
        delete next[partId];
        return next;
      });
      onUpdate(vehicle.id, {
        partMeasurements: {
          ...vehicle.partMeasurements,
          [partId]: { ...m, name: trimmed },
        },
      });
      return;
    }

    const duplicate = findVehiclePartWithSameName(vehicle, trimmed, partId);
    if (duplicate) {
      setRenameErrors((prev) => ({
        ...prev,
        [partId]: `Já existe uma peça com o nome "${duplicate.name}".`,
      }));
      return;
    }

    setRenameErrors((prev) => {
      const next = { ...prev };
      delete next[partId];
      return next;
    });
    onUpdate(vehicle.id, {
      partMeasurements: {
        ...vehicle.partMeasurements,
        [partId]: { ...m, name: trimmed },
      },
    });
  };

  const handleRemovePart = (partId: string) => {
    const { [partId]: _removed, ...rest } = vehicle.partMeasurements;
    onUpdate(vehicle.id, { partMeasurements: rest });
  };

  const missingCount = configuredParts.filter((part) => !hasPartMeasurement(vehicle, part.id)).length;

  return (
    <section className="space-y-4 relative">
      <BudgetNotice notice={notice} onDismiss={clearNotice} accent="indigo" className="sm:max-w-sm" />

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="mt-0.5 grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-slate-300">
            <Ruler size={16} />
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-white leading-6">Medidas por peça</h3>
            <p className="text-sm text-slate-400">Largura e comprimento em metros.</p>
          </div>
        </div>
        {configuredParts.length > 0 && (
          <Badge tone={missingCount > 0 ? 'warning' : 'success'} dot className="mt-1">
            {missingCount > 0 ? `${missingCount} sem medida` : `${configuredParts.length} peças`}
          </Badge>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 space-y-4">
        {availableParts.length > 0 && (
          <Field label="Peça padrão" htmlFor="vehicle-standard-part">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 min-w-0">
                <Select
                  id="vehicle-standard-part"
                  value={partToAdd}
                  onChange={(e) => setPartToAdd(e.target.value)}
                >
                  <option value="">Selecione capô, para-choque…</option>
                  {availableParts.map((part) => (
                    <option key={part.id} value={part.id}>
                      {part.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                variant="secondary"
                icon={<Plus />}
                disabled={!partToAdd}
                onClick={handleAddStandardPart}
                className="shrink-0"
              >
                Adicionar
              </Button>
            </div>
          </Field>
        )}
        <Field
          label="Peça personalizada"
          htmlFor="vehicle-custom-part"
          error={customPartError ?? undefined}
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              id="vehicle-custom-part"
              type="text"
              value={customPartName}
              aria-invalid={customPartError ? true : undefined}
              onChange={(e) => {
                setCustomPartName(e.target.value);
                if (customPartError) setCustomPartError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomPart();
                }
              }}
              placeholder="Nome da peça (ex.: Spoiler traseiro)"
              className="flex-1"
            />
            <Button
              variant="secondary"
              icon={<Plus />}
              disabled={!customPartName.trim()}
              onClick={handleAddCustomPart}
              className="shrink-0"
            >
              Adicionar
            </Button>
          </div>
        </Field>
      </div>

      {configuredParts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 px-4 py-6 text-center text-sm text-slate-500">
          Nenhuma peça cadastrada. Escolha uma peça padrão ou digite um nome personalizado acima.
        </p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {configuredParts.map((part) => {
            const m = vehicle.partMeasurements[part.id] || { width: 1.52, length: 0 };
            const measured = hasPartMeasurement(vehicle, part.id);
            return (
              <li
                key={part.id}
                className={cn(
                  'rounded-xl border bg-slate-900/60 p-3 space-y-3',
                  measured ? 'border-slate-800' : 'border-amber-500/30',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  {part.isCustom ? (
                    <div className="flex-1 min-w-0">
                      <input
                        type="text"
                        value={m.name ?? part.name}
                        onChange={(e) => handleUpdateCustomPartName(part.id, e.target.value)}
                        aria-label="Nome da peça"
                        aria-invalid={renameErrors[part.id] ? true : undefined}
                        className={cn(inputClass, 'h-8 px-2 text-sm font-medium')}
                        placeholder="Nome da peça"
                      />
                      {renameErrors[part.id] && (
                        <span className="mt-1 text-xs text-red-400 block leading-tight">
                          {renameErrors[part.id]}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="min-w-0 pt-1 text-sm font-medium text-slate-100 leading-tight">
                      {part.name}
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleRemovePart(part.id)}
                    title="Remover peça"
                    aria-label={`Remover ${part.name}`}
                    className="shrink-0 -mr-1 -mt-0.5 hover:text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="mb-1 block text-xs text-slate-400">Largura</span>
                    <PartMeasurementInput
                      value={m.width}
                      onChange={(width) => {
                        onUpdate(vehicle.id, {
                          partMeasurements: {
                            ...vehicle.partMeasurements,
                            [part.id]: { ...m, width },
                          },
                        });
                      }}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs text-slate-400">Comprimento</span>
                    <PartMeasurementInput
                      value={m.length}
                      onChange={(length) => {
                        onUpdate(vehicle.id, {
                          partMeasurements: {
                            ...vehicle.partMeasurements,
                            [part.id]: { ...m, length },
                          },
                        });
                      }}
                    />
                  </label>
                </div>
                {!measured && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-300">
                    <AlertTriangle size={12} className="shrink-0" />
                    Preencha largura e comprimento
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function PartMeasurementInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);

  const displayValue = focused ? draft : value === 0 ? '' : String(value);

  return (
    <div className="relative">
      <input
        type="text"
        inputMode="decimal"
        value={displayValue}
        placeholder="0,00"
        onFocus={() => {
          setFocused(true);
          setDraft(value === 0 ? '' : String(value));
        }}
        onChange={(e) => {
          const raw = e.target.value.replace(',', '.');
          if (!/^\d*\.?\d*$/.test(raw)) return;
          setDraft(raw);
          if (raw === '' || raw === '.') return;
          const parsed = parseFloat(raw);
          if (!Number.isNaN(parsed)) onChange(parsed);
        }}
        onBlur={() => {
          setFocused(false);
          if (draft === '' || draft === '.') {
            onChange(0);
            return;
          }
          const parsed = parseFloat(draft);
          onChange(Number.isNaN(parsed) ? 0 : parsed);
        }}
        className={cn(inputClass, 'h-9 pr-7 tabular-nums')}
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">
        m
      </span>
    </div>
  );
}
