import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Refrigerator } from 'lucide-react';
import { databaseService } from '../services/databaseService';
import { Appliance } from '../types';
import { generateId } from '../lib/utils';
import PageHeader from '../components/settings/PageHeader';
import PagePanel from '../components/settings/PagePanel';
import { EmptyCatalog, ImportFeedback, SpreadsheetActions } from '../components/settings/SettingsBlock';
import Button from '../components/ui/Button';
import { Tabs, useConfirm } from '../components/ui';
import ImportProgressBar from '../components/settings/ImportProgressBar';
import ApplianceCatalogTable, { applianceMatchesSearch } from '../components/settings/ApplianceCatalogTable';
import ApplianceImportPreviewModal from '../components/settings/ApplianceImportPreviewModal';
import ApplianceFormPanel from '../components/settings/ApplianceFormPanel';
import { mergeAppliances, parseAppliancesFromExcel, type ApplianceImportResult } from '../utils/applianceImport';
import { downloadAppliancesTemplate } from '../utils/spreadsheetTemplates';
import { downloadAppliancesCatalog } from '../utils/applianceExport';
import { useImportPreviewFlow } from '../hooks/useImportPreviewFlow';

export default function AppliancesPage() {
  const [appliances, setAppliances] = useState<Appliance[]>([]);
  const { confirm, dialog } = useConfirm();
  const [panelAppliance, setPanelAppliance] = useState<Appliance | null>(null);
  const [isNewAppliance, setIsNewAppliance] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importPreview, setImportPreview] = useState<ApplianceImportResult | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState('');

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
    return mergeAppliances(appliances, importPreview.appliances);
  }, [appliances, importPreview]);

  useEffect(() => {
    databaseService.getAppliances().then(setAppliances);
  }, []);

  // O destaque do registro salvo some sozinho depois de alguns segundos.
  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(timer);
  }, [highlightId]);

  // Tipos vêm do cadastro (texto livre); a aba fica na URL (?tipo=Geladeira).
  const types = useMemo(
    () =>
      Array.from(new Set(appliances.map((a) => a.type.trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }),
      ),
    [appliances],
  );
  const typeParam = searchParams.get('tipo') ?? '';
  const typeFilter = types.includes(typeParam) ? typeParam : '';
  const setTypeFilter = (type: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (type) next.set('tipo', type);
        else next.delete('tipo');
        return next;
      },
      { replace: true },
    );

  // As contagens das abas consideram a busca.
  const searchedAppliances = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return term ? appliances.filter((a) => applianceMatchesSearch(a, term)) : appliances;
  }, [appliances, searchTerm]);
  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of searchedAppliances) counts.set(a.type.trim(), (counts.get(a.type.trim()) ?? 0) + 1);
    return counts;
  }, [searchedAppliances]);
  const visibleAppliances = useMemo(
    () => (typeFilter ? searchedAppliances.filter((a) => a.type.trim() === typeFilter) : searchedAppliances),
    [searchedAppliances, typeFilter],
  );

  const addAppliance = () => {
    setPanelAppliance({
      id: generateId(),
      make: '',
      model: '',
      type: 'Geladeira',
      width: 0,
      height: 0,
      depth: 0,
    });
    setIsNewAppliance(true);
  };

  const editAppliance = (id: string) => {
    const appliance = appliances.find((a) => a.id === id);
    if (!appliance) return;
    setPanelAppliance(appliance);
    setIsNewAppliance(false);
  };

  const handleSaveAppliance = async (draft: Appliance) => {
    const saved = await databaseService.saveAppliance(draft);
    setAppliances((prev) =>
      prev.some((a) => a.id === saved.id)
        ? prev.map((a) => (a.id === saved.id ? saved : a))
        : [saved, ...prev],
    );
    const label = `${saved.make} ${saved.model}`;
    setImportStatus(isNewAppliance ? `Eletro ${label} cadastrado.` : `Eletro ${label} atualizado.`);
    setImportErrors([]);
    setPanelAppliance(null);
    // Mostra o registro salvo: sai da aba que o esconderia.
    if (typeFilter && saved.type.trim() !== typeFilter) setTypeFilter('');
    setHighlightId(saved.id);
  };

  const removeAppliance = async (id: string) => {
    const appliance = appliances.find((a) => a.id === id);
    if (!appliance) return;
    const confirmed = await confirm({
      title: 'Excluir eletrodoméstico?',
      description: (
        <>
          O eletro{' '}
          <strong className="text-slate-200">
            {appliance.make} {appliance.model}
          </strong>{' '}
          será removido do catálogo, com as medidas cadastradas.
        </>
      ),
      confirmLabel: 'Excluir eletro',
      tone: 'danger',
    });
    if (!confirmed) return;
    await databaseService.deleteAppliance(id);
    setAppliances((prev) => prev.filter((a) => a.id !== id));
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
              parseAppliancesFromExcel,
              (result) => setImportPreview(result),
              (message) => setImportStatus(message),
            );
          }
        }}
      />

      <ApplianceImportPreviewModal
        open={isPreviewOpen}
        fileName={importFileName}
        preview={importPreview}
        existingAppliances={appliances}
        added={mergePreview.added}
        updated={mergePreview.updated}
        loading={isConfirmingImport}
        progress={importProgress}
        progressLabel={importProgressLabel}
        error={importModalError}
        onConfirm={() => {
          if (!importPreview || importPreview.appliances.length === 0) return;
          void handleConfirmImport(
            async () => {
              const { appliances: parsed, skipped, errors } = importPreview;
              const { merged, added, updated } = mergeAppliances(appliances, parsed);
              await databaseService.setAppliances(merged);
              setAppliances(merged);
              const parts = [
                `${parsed.length} eletro(s) importado(s)`,
                `${added} novo(s)`,
                updated > 0 ? `${updated} atualizado(s)` : null,
                skipped > 0 ? `${skipped} linha(s) ignorada(s)` : null,
              ].filter(Boolean);
              setImportStatus(`Importação concluída: ${parts.join(' • ')}.`);
              setImportErrors(errors.slice(0, 5));
            },
            { errorFallback: 'Erro ao importar eletros.' },
          );
        }}
        onClose={() => {
          closePreview();
          setImportPreview(null);
        }}
      />

      <PageHeader
        title="Base de eletrodomésticos"
        description="Modelos e dimensões usados no cálculo das peças dos orçamentos decorativos."
        actions={
          <>
            <SpreadsheetActions
              itemLabel="eletrodomésticos"
              importing={isParsingFile}
              exportDisabled={appliances.length === 0}
              onDownloadTemplate={() => downloadAppliancesTemplate()}
              onExport={() => downloadAppliancesCatalog(appliances)}
              onImport={() => fileInputRef.current?.click()}
            />
            <Button
              variant="primary"
              icon={<Plus />}
              onClick={addAppliance}
              className="max-sm:order-first max-sm:basis-full"
            >
              Novo eletro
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

      <ApplianceFormPanel
        appliance={panelAppliance}
        isNew={isNewAppliance}
        onClose={() => setPanelAppliance(null)}
        onSave={handleSaveAppliance}
      />

      {appliances.length > 0 && (
        <Tabs
          aria-label="Filtrar por tipo de eletrodoméstico"
          className="gap-4 sm:gap-6"
          value={typeFilter || '__todos'}
          onChange={(tab) => setTypeFilter(tab === '__todos' ? '' : tab)}
          items={[
            { value: '__todos', label: 'Todos', count: searchedAppliances.length },
            ...types.map((type) => ({ value: type, label: type, count: typeCounts.get(type) ?? 0 })),
          ]}
        />
      )}

      <PagePanel>
        {appliances.length === 0 ? (
          <EmptyCatalog
            icon={<Refrigerator />}
            title="Nenhum eletrodoméstico cadastrado"
            message="Importe a planilha de eletros (o modelo está no menu Planilha) ou cadastre o primeiro modelo."
            action={
              <Button variant="primary" icon={<Plus />} onClick={addAppliance}>
                Novo eletro
              </Button>
            }
          />
        ) : (
          <ApplianceCatalogTable
            appliances={visibleAppliances}
            totalCount={appliances.length}
            query={searchTerm}
            onQueryChange={setSearchTerm}
            filtersActive={typeFilter !== ''}
            onClearFilters={() => setTypeFilter('')}
            highlightId={highlightId}
            onEdit={editAppliance}
            onRemove={(id) => void removeAppliance(id)}
          />
        )}
      </PagePanel>

      {dialog}
    </div>
  );
}
