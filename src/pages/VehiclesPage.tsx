import { useState, useEffect, useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, CarFront, CircleAlert, CircleCheck, LayoutList } from 'lucide-react';
import { databaseService } from '../services/databaseService';
import { Vehicle, VehicleSize } from '../types';
import { generateId } from '../lib/utils';
import PageHeader from '../components/settings/PageHeader';
import PagePanel from '../components/settings/PagePanel';
import { EmptyCatalog, ImportFeedback, SpreadsheetActions } from '../components/settings/SettingsBlock';
import Button from '../components/ui/Button';
import { Select, Tabs, useConfirm } from '../components/ui';
import { cn } from '../lib/utils';
import ImportProgressBar from '../components/settings/ImportProgressBar';
import VehicleCatalogTable, { vehicleMatchesSearch } from '../components/settings/VehicleCatalogTable';
import VehicleImportPreviewModal from '../components/settings/VehicleImportPreviewModal';
import VehicleFormPanel from '../components/settings/VehicleFormPanel';
import { mergeVehicles, parseVehiclesFromExcel, type VehicleImportResult } from '../utils/vehicleImport';
import { downloadVehiclesTemplate } from '../utils/spreadsheetTemplates';
import { downloadVehiclesCatalog } from '../utils/vehicleExport';
import { isVehicleMeasurementsComplete } from '../utils/vehiclePartsUtils';
import { useImportPreviewFlow } from '../hooks/useImportPreviewFlow';

/** Abas pela situação das medidas das peças. */
type MeasureTab = 'todos' | 'completas' | 'incompletas';

const MEASURE_TABS: { value: MeasureTab; label: ReactNode; icon: ReactNode }[] = [
  { value: 'todos', label: 'Todos', icon: <LayoutList /> },
  {
    value: 'completas',
    // No celular o rótulo encurta para as três abas caberem.
    label: (
      <>
        <span className="sm:hidden">Completas</span>
        <span className="hidden sm:inline">Medidas completas</span>
      </>
    ),
    icon: <CircleCheck />,
  },
  {
    value: 'incompletas',
    label: (
      <>
        <span className="sm:hidden">Incompletas</span>
        <span className="hidden sm:inline">Medidas incompletas</span>
      </>
    ),
    icon: <CircleAlert />,
  },
];

function matchesMeasureTab(vehicle: Vehicle, tab: MeasureTab): boolean {
  if (tab === 'todos') return true;
  return isVehicleMeasurementsComplete(vehicle) === (tab === 'completas');
}

/** Filtros guardados na URL (?medidas=incompletas&fabricante=BYD). */
type VehicleFilterParam = 'medidas' | 'fabricante';

/** Ícone das abas só a partir do tablet: no celular as abas precisam caber. */
function TabIcon({ children }: { children: ReactNode }) {
  return <span className="hidden sm:inline-flex">{children}</span>;
}

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const { confirm, dialog } = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState('');
  const [panelVehicle, setPanelVehicle] = useState<Vehicle | null>(null);
  const [isNewVehicle, setIsNewVehicle] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importPreview, setImportPreview] = useState<VehicleImportResult | null>(null);

  const {
    fileInputRef,
    isParsingFile,
    parseProgress,
    isPreviewOpen,
    importFileName,
    isConfirmingImport,
    importProgress,
    importProgressLabel,
    importModalError,
    closePreview,
    handleFileSelect,
    handleConfirmImport,
  } = useImportPreviewFlow();

  const mergePreview = useMemo(() => {
    if (!importPreview) return { added: 0, updated: 0 };
    return mergeVehicles(vehicles, importPreview.vehicles);
  }, [vehicles, importPreview]);

  useEffect(() => {
    databaseService.getVehicles().then(setVehicles);
  }, []);

  // O destaque do registro salvo some sozinho depois de alguns segundos.
  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(timer);
  }, [highlightId]);

  const measureParam = searchParams.get('medidas');
  const measureTab: MeasureTab = MEASURE_TABS.some((t) => t.value === measureParam)
    ? (measureParam as MeasureTab)
    : 'todos';
  const makeParam = searchParams.get('fabricante') ?? '';

  const makes = useMemo(
    () =>
      Array.from(new Set(vehicles.map((v) => v.make.trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }),
      ),
    [vehicles],
  );
  const makeFilter = makes.includes(makeParam) ? makeParam : '';

  /** Atualiza vários filtros de uma vez (chamadas seguidas ao setSearchParams se sobrescrevem). */
  const setFilters = (patch: Partial<Record<VehicleFilterParam, string>>) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(patch)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  const hasFilters = measureTab !== 'todos' || makeFilter !== '';
  const clearFilters = () => setFilters({ medidas: '', fabricante: '' });

  // Busca primeiro; a contagem de cada filtro considera a busca e o outro filtro.
  const searchedVehicles = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return term ? vehicles.filter((v) => vehicleMatchesSearch(v, term)) : vehicles;
  }, [vehicles, searchTerm]);

  const visibleVehicles = useMemo(
    () =>
      searchedVehicles.filter(
        (v) => (!makeFilter || v.make.trim() === makeFilter) && matchesMeasureTab(v, measureTab),
      ),
    [searchedVehicles, makeFilter, measureTab],
  );

  const measureCounts = useMemo(() => {
    const ofMake = searchedVehicles.filter((v) => !makeFilter || v.make.trim() === makeFilter);
    return Object.fromEntries(
      MEASURE_TABS.map((t) => [t.value, ofMake.filter((v) => matchesMeasureTab(v, t.value)).length]),
    ) as Record<MeasureTab, number>;
  }, [searchedVehicles, makeFilter]);

  const makeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of searchedVehicles) {
      if (!matchesMeasureTab(v, measureTab)) continue;
      const make = v.make.trim();
      counts.set(make, (counts.get(make) ?? 0) + 1);
    }
    return counts;
  }, [searchedVehicles, measureTab]);
  const makeTotal = Array.from(makeCounts.values()).reduce((sum, n) => sum + n, 0);

  const addVehicle = () => {
    setPanelVehicle({
      id: generateId(),
      make: '',
      model: '',
      year: new Date().getFullYear().toString(),
      size: VehicleSize.MEDIUM,
      partMeasurements: {},
    });
    setIsNewVehicle(true);
  };

  const editVehicle = (id: string) => {
    const vehicle = vehicles.find((v) => v.id === id);
    if (!vehicle) return;
    setPanelVehicle(vehicle);
    setIsNewVehicle(false);
  };

  const handleSaveVehicle = async (draft: Vehicle) => {
    const saved = await databaseService.saveVehicle(draft);
    setVehicles((prev) =>
      prev.some((v) => v.id === saved.id)
        ? prev.map((v) => (v.id === saved.id ? saved : v))
        : [saved, ...prev],
    );
    const label = `${saved.make} ${saved.model} (${saved.year})`;
    setImportStatus(isNewVehicle ? `Veículo ${label} cadastrado.` : `Veículo ${label} atualizado.`);
    setImportErrors([]);
    setPanelVehicle(null);
    // Mostra o registro salvo: tira os filtros que o esconderiam.
    const patch: Partial<Record<VehicleFilterParam, string>> = {};
    if (makeFilter && saved.make.trim() !== makeFilter) patch.fabricante = '';
    if (!matchesMeasureTab(saved, measureTab)) patch.medidas = '';
    if (Object.keys(patch).length > 0) setFilters(patch);
    setHighlightId(saved.id);
  };

  const removeVehicle = async (id: string) => {
    const vehicle = vehicles.find((v) => v.id === id);
    if (!vehicle) return;
    const confirmed = await confirm({
      title: 'Excluir veículo?',
      description: (
        <>
          O veículo{' '}
          <strong className="text-slate-200">
            {vehicle.make} {vehicle.model} ({vehicle.year})
          </strong>{' '}
          será removido do catálogo, com as medidas cadastradas.
        </>
      ),
      confirmLabel: 'Excluir veículo',
      tone: 'danger',
    });
    if (!confirmed) return;
    await databaseService.deleteVehicle(id);
    setVehicles((prev) => prev.filter((v) => v.id !== id));
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleFileSelect(
              file,
              parseVehiclesFromExcel,
              (result) => setImportPreview(result),
              (message) => setImportStatus(message),
            );
          }
        }}
      />

      <VehicleImportPreviewModal
        open={isPreviewOpen}
        fileName={importFileName}
        preview={importPreview}
        existingVehicles={vehicles}
        added={mergePreview.added}
        updated={mergePreview.updated}
        loading={isConfirmingImport}
        progress={importProgress}
        progressLabel={importProgressLabel}
        error={importModalError}
        onConfirm={() => {
          if (!importPreview || importPreview.vehicles.length === 0) return;
          void handleConfirmImport(
            async () => {
              const { vehicles: parsed, skipped, errors, warnings } = importPreview;
              const { merged, added, updated } = mergeVehicles(vehicles, parsed);
              await databaseService.setVehicles(merged);
              setVehicles(merged);
              const parts = [
                `${parsed.length} veículo(s) importado(s)`,
                `${added} novo(s)`,
                updated > 0 ? `${updated} atualizado(s)` : null,
                skipped > 0 ? `${skipped} linha(s) ignorada(s)` : null,
              ].filter(Boolean);
              setImportStatus(`Importação concluída: ${parts.join(' • ')}.`);
              setImportErrors([...errors, ...warnings].slice(0, 5));
            },
            { errorFallback: 'Erro ao importar veículos.' },
          );
        }}
        onClose={() => {
          closePreview();
          setImportPreview(null);
        }}
      />

      <PageHeader
        title="Base de veículos"
        actions={
          <>
            <SpreadsheetActions
              itemLabel="veículos"
              importing={isParsingFile}
              exportDisabled={vehicles.length === 0}
              onDownloadTemplate={() => downloadVehiclesTemplate()}
              onExport={() => downloadVehiclesCatalog(vehicles)}
              onImport={() => fileInputRef.current?.click()}
            />
            <Button
              variant="primary"
              icon={<Plus />}
              onClick={addVehicle}
              className="max-sm:order-first max-sm:basis-full"
            >
              Novo veículo
            </Button>
          </>
        }
        footer={
          importStatus || (isParsingFile && parseProgress > 0) ? (
            <div className="space-y-3">
              {isParsingFile && parseProgress > 0 && (
                <ImportProgressBar progress={parseProgress} label="Lendo planilha…" size="sm" />
              )}
              {importStatus ? <ImportFeedback status={importStatus} errors={importErrors} /> : null}
            </div>
          ) : undefined
        }
      />

      <VehicleFormPanel
        vehicle={panelVehicle}
        isNew={isNewVehicle}
        onClose={() => setPanelVehicle(null)}
        onSave={handleSaveVehicle}
      />

      {vehicles.length > 0 && (
        <Tabs<MeasureTab>
          aria-label="Filtrar pela situação das medidas"
          className="gap-4 sm:gap-6"
          value={measureTab}
          onChange={(tab) => setFilters({ medidas: tab === 'todos' ? '' : tab })}
          items={MEASURE_TABS.map((t) => ({
            value: t.value,
            label: t.label,
            icon: <TabIcon>{t.icon}</TabIcon>,
            count: measureCounts[t.value],
          }))}
        />
      )}

      <PagePanel>
        {vehicles.length === 0 ? (
          <EmptyCatalog
            icon={<CarFront />}
            title="Nenhum veículo cadastrado"
            message="Importe a planilha de veículos (o modelo está no menu Planilha) ou cadastre o primeiro veículo."
            action={
              <Button variant="primary" icon={<Plus />} onClick={addVehicle}>
                Novo veículo
              </Button>
            }
          />
        ) : (
          <VehicleCatalogTable
            vehicles={visibleVehicles}
            totalCount={vehicles.length}
            query={searchTerm}
            onQueryChange={setSearchTerm}
            filtersActive={hasFilters}
            onClearFilters={clearFilters}
            toolbar={
              makes.length > 1 ? (
                <div className="sm:col-span-2 lg:w-56">
                  <Select
                    aria-label="Fabricante"
                    title="Fabricante"
                    value={makeFilter}
                    onChange={(e) => setFilters({ fabricante: e.target.value })}
                    className={cn(makeFilter && 'border-brand-500/60')}
                  >
                    <option value="">Todos os fabricantes ({makeTotal})</option>
                    {makes
                      .filter((make) => makeCounts.has(make) || make === makeFilter)
                      .map((make) => (
                        <option key={make} value={make}>
                          {make} ({makeCounts.get(make) ?? 0})
                        </option>
                      ))}
                  </Select>
                </div>
              ) : undefined
            }
            highlightId={highlightId}
            onEdit={editVehicle}
            onRemove={(id) => void removeVehicle(id)}
            isVehicleComplete={isVehicleMeasurementsComplete}
          />
        )}
      </PagePanel>

      {dialog}
    </div>
  );
}
