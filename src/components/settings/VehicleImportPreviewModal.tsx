import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Vehicle } from '../../types';
import { cn } from '../../lib/utils';
import { getPartInfo } from '../../utils/vehiclePartsUtils';
import type { VehicleImportResult } from '../../utils/vehicleImport';
import ImportPreviewModalLayout from './ImportPreviewModalLayout';
import { PreviewTh } from './ApplianceImportPreviewModal';
import Badge from '../ui/Badge';

interface VehicleImportPreviewModalProps {
  open: boolean;
  fileName: string;
  preview: VehicleImportResult | null;
  existingVehicles: Vehicle[];
  added: number;
  updated: number;
  loading?: boolean;
  progress?: number;
  progressLabel?: string;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

function vehicleKey(make: string, model: string, year: string) {
  return `${make}|${model}|${year}`.toLowerCase();
}

export default function VehicleImportPreviewModal({
  open,
  fileName,
  preview,
  existingVehicles,
  added,
  updated,
  loading = false,
  progress = 0,
  progressLabel,
  error = null,
  onConfirm,
  onClose,
}: VehicleImportPreviewModalProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const existingKeys = useMemo(
    () => new Set(existingVehicles.map((v) => vehicleKey(v.make, v.model, v.year))),
    [existingVehicles],
  );

  const totalParts = useMemo(
    () =>
      preview?.vehicles.reduce(
        (acc, v) => acc + Object.keys(v.partMeasurements || {}).length,
        0,
      ) ?? 0,
    [preview],
  );

  if (!open || !preview) return null;

  return (
    <ImportPreviewModalLayout
      open={open}
      fileName={fileName}
      titleId="vehicle-import-preview-title"
      description="Somente peças do catálogo automotivo são importadas."
      stats={[
        { label: 'Veículos', value: String(preview.vehicles.length) },
        { label: 'Peças', value: String(totalParts) },
        { label: 'Novos', value: String(added), accent: 'emerald' },
        { label: 'Atualizados', value: String(updated), accent: 'indigo' },
      ]}
      isEmpty={preview.vehicles.length === 0}
      emptyMessage="Nenhum veículo válido encontrado na planilha."
      loading={loading}
      progress={progress}
      progressLabel={progressLabel}
      error={error}
      errors={preview.errors}
      warnings={preview.warnings}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <ul className="rounded-xl border border-slate-800 divide-y divide-slate-800/70 overflow-hidden">
        {preview.vehicles.map((vehicle) => {
          const rowKey = vehicleKey(vehicle.make, vehicle.model, vehicle.year);
          const isExpanded = expandedId === rowKey;
          const isUpdate = existingKeys.has(rowKey);
          const partEntries = Object.entries(vehicle.partMeasurements || {});

          return (
            <li key={rowKey}>
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpandedId(isExpanded ? null : rowKey)}
                className="w-full px-4 py-3 flex items-center gap-3 hover:bg-slate-800/30 transition-colors text-left"
              >
                <ChevronDown
                  size={16}
                  className={cn(
                    'text-slate-500 shrink-0 transition-transform',
                    isExpanded && 'rotate-180',
                  )}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {vehicle.make} {vehicle.model}{' '}
                    <span className="font-normal text-slate-400 tabular-nums">{vehicle.year}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {partEntries.length} {partEntries.length === 1 ? 'peça' : 'peças'}
                  </p>
                </div>
                <Badge tone={isUpdate ? 'brand' : 'success'}>{isUpdate ? 'Atualizar' : 'Novo'}</Badge>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 sm:pl-11">
                      <div className="rounded-lg border border-slate-800 overflow-hidden">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-900 border-b border-slate-800">
                            <tr>
                              <PreviewTh>Peça</PreviewTh>
                              <PreviewTh className="text-right">Largura (m)</PreviewTh>
                              <PreviewTh className="text-right">Comprimento (m)</PreviewTh>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {partEntries.map(([partId, measure]) => (
                              <tr key={partId}>
                                <td className="px-3 py-2 text-slate-300">
                                  {getPartInfo(partId, vehicle).name}
                                </td>
                                <td className="px-3 py-2 text-right text-slate-200 tabular-nums">
                                  {measure.width.toFixed(2)}
                                </td>
                                <td className="px-3 py-2 text-right text-slate-200 tabular-nums">
                                  {measure.length.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </ImportPreviewModalLayout>
  );
}
