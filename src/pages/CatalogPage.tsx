import { startTransition, useEffect, useMemo, useOptimistic, useState } from 'react';
import { Plus, Layers, Tags, X, Package, ListChecks } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSearchParams } from 'react-router-dom';
import { databaseService } from '../services/databaseService';
import { Material, MaterialType } from '../types';
import { generateId, cn } from '../lib/utils';
import PageHeader from '../components/settings/PageHeader';
import PagePanel from '../components/settings/PagePanel';
import { EmptyCatalog, ImportFeedback, SpreadsheetActions } from '../components/settings/SettingsBlock';
import { Button, Card, CardBody, CardFooter, CardHeader, Field, Input, Select, Tabs, Textarea, useConfirm } from '../components/ui';
import ImportProgressBar from '../components/settings/ImportProgressBar';
import MaterialCatalogTable, { materialMatchesSearch } from '../components/settings/MaterialCatalogTable';
import MaterialImportPreviewModal from '../components/settings/MaterialImportPreviewModal';
import MaterialFormPanel from '../components/settings/MaterialFormPanel';
import MaterialBulkPricePanel from '../components/settings/MaterialBulkPricePanel';
import { mergeMaterials, parseMaterialsFromExcel, type MaterialImportResult } from '../utils/materialImport';
import { downloadMaterialsTemplate } from '../utils/spreadsheetTemplates';
import { downloadMaterialsCatalog } from '../utils/materialExport';
import { useImportPreviewFlow } from '../hooks/useImportPreviewFlow';

const MATERIAL_TYPES: MaterialType[] = ['Cast', 'Calandrado', 'PPF', 'Poliéster'];

type TypeTab = 'todos' | MaterialType;

/** Filtros guardados na URL (?tipo=PPF&familia=3M · 2080). */
type CatalogFilterParam = 'tipo' | 'familia';

/** Família de produtos = marca + linha (ex.: 3M · 2080). */
function familyKey(material: Material): string {
  return `${material.brand.trim()} · ${material.line.trim()}`;
}

function emptyMaterial(): Material {
  return {
    id: generateId(),
    name: '',
    brand: '',
    pricePerM2: 0,
    type: 'Cast',
    line: '',
    colorTexture: '',
    durability: '',
    recommendedFor: [],
    details: '',
  };
}

export default function CatalogPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [panelMaterial, setPanelMaterial] = useState<Material | null>(null);
  const [isNewMaterial, setIsNewMaterial] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [materialsImportStatus, setMaterialsImportStatus] = useState<string | null>(null);
  const [materialsImportErrors, setMaterialsImportErrors] = useState<string[]>([]);
  const [importPreview, setImportPreview] = useState<MaterialImportResult | null>(null);

  const {
    fileInputRef: materialsFileRef,
    isParsingFile: isParsingMaterials,
    parseProgress: materialsParseProgress,
    isPreviewOpen: isMaterialsPreviewOpen,
    importFileName: materialsImportFileName,
    isConfirmingImport: isConfirmingMaterialsImport,
    importProgress: materialsImportProgress,
    importProgressLabel: materialsImportProgressLabel,
    importModalError: materialsImportModalError,
    closePreview: closeMaterialsPreview,
    handleFileSelect: handleMaterialsFileSelect,
    handleConfirmImport: handleMaterialsConfirmImport,
  } = useImportPreviewFlow();

  const materialsMergePreview = useMemo(() => {
    if (!importPreview) return { added: 0, updated: 0 };
    return mergeMaterials(materials, importPreview.materials);
  }, [materials, importPreview]);
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [batchData, setBatchData] = useState({
    brand: '',
    line: '',
    type: 'Cast' as MaterialType,
    pricePerM2: 50,
    colors: '',
    durability: '1-2 anos',
    recommendedFor: ['Automotivo'] as string[],
  });
  // Texto digitado no preço do lote (aceita "48,50"); o número fica em batchData.pricePerM2.
  const [batchPriceText, setBatchPriceText] = useState('50');
  const { confirm, dialog } = useConfirm();

  useEffect(() => {
    databaseService.getMaterials().then(setMaterials);
  }, []);

  // O destaque do registro salvo some sozinho depois de alguns segundos.
  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(timer);
  }, [highlightId]);

  const families = useMemo(
    () =>
      Array.from(new Set<string>(materials.map(familyKey))).sort((a, b) =>
        a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }),
      ),
    [materials],
  );

  const typeParam = searchParams.get('tipo');
  const typeFilter: MaterialType | '' = MATERIAL_TYPES.includes(typeParam as MaterialType)
    ? (typeParam as MaterialType)
    : '';
  const familyParam = searchParams.get('familia') ?? '';
  const familyFilter = families.includes(familyParam) ? familyParam : '';

  /** Atualiza vários filtros de uma vez (chamadas seguidas ao setSearchParams se sobrescrevem). */
  const setFilters = (patch: Partial<Record<CatalogFilterParam, string>>) =>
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
  // A aba mostra a escolha na hora; a lista acompanha quando a transição da URL termina.
  const [shownType, setShownType] = useOptimistic<MaterialType | ''>(typeFilter);
  const setTypeFilter = (type: MaterialType | '') =>
    startTransition(() => {
      setShownType(type);
      setFilters({ tipo: type });
    });
  const setFamilyFilter = (family: string) => setFilters({ familia: family });
  const hasFilters = typeFilter !== '' || familyFilter !== '';
  const clearFilters = () => setFilters({ tipo: '', familia: '' });

  // Busca primeiro; a contagem de cada filtro considera a busca e o outro filtro.
  const searchedMaterials = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return term ? materials.filter((m) => materialMatchesSearch(m, term)) : materials;
  }, [materials, searchTerm]);

  const visibleMaterials = useMemo(
    () =>
      searchedMaterials.filter(
        (m) =>
          (!familyFilter || familyKey(m) === familyFilter) && (!typeFilter || m.type === typeFilter),
      ),
    [searchedMaterials, familyFilter, typeFilter],
  );

  const typeCounts = useMemo(() => {
    const ofFamily = searchedMaterials.filter((m) => !familyFilter || familyKey(m) === familyFilter);
    const counts = { todos: ofFamily.length } as Record<TypeTab, number>;
    for (const type of MATERIAL_TYPES) counts[type] = ofFamily.filter((m) => m.type === type).length;
    return counts;
  }, [searchedMaterials, familyFilter]);

  const familyCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of searchedMaterials) {
      if (typeFilter && m.type !== typeFilter) continue;
      const key = familyKey(m);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [searchedMaterials, typeFilter]);
  // Famílias sem resultado na busca/tipo atuais somem do select, menos a escolhida.
  const familyOptions = useMemo(
    () =>
      families
        .filter((family) => familyCounts.has(family) || family === familyFilter)
        .map((family) => ({ value: family, label: `${family} (${familyCounts.get(family) ?? 0})` })),
    [families, familyCounts, familyFilter],
  );
  const familyTotal = Array.from(familyCounts.values()).reduce((sum, n) => sum + n, 0);

  const selectedMaterials = useMemo(
    () => materials.filter((m) => selectedIds.has(m.id)),
    [materials, selectedIds],
  );
  const allVisibleSelected =
    visibleMaterials.length > 0 && visibleMaterials.every((m) => selectedIds.has(m.id));

  const addMaterial = () => {
    setPanelMaterial(emptyMaterial());
    setIsNewMaterial(true);
    setIsBatchMode(false);
  };

  const editMaterial = (id: string) => {
    const material = materials.find((m) => m.id === id);
    if (!material) return;
    setPanelMaterial(material);
    setIsNewMaterial(false);
  };

  /** Mostra o registro salvo: tira os filtros que o esconderiam e destaca a linha. */
  const revealMaterial = (material: Material) => {
    const patch: Partial<Record<CatalogFilterParam, string>> = {};
    if (familyFilter && familyKey(material) !== familyFilter) patch.familia = '';
    if (typeFilter && material.type !== typeFilter) patch.tipo = '';
    if (Object.keys(patch).length > 0) setFilters(patch);
    setHighlightId(material.id);
  };

  const handleSaveMaterial = async (draft: Material) => {
    const saved = await databaseService.saveMaterial(draft);
    setMaterials((prev) =>
      prev.some((m) => m.id === saved.id)
        ? prev.map((m) => (m.id === saved.id ? saved : m))
        : [saved, ...prev],
    );
    setMaterialsImportStatus(
      isNewMaterial ? `Material "${saved.name}" cadastrado.` : `Material "${saved.name}" atualizado.`,
    );
    setMaterialsImportErrors([]);
    setPanelMaterial(null);
    revealMaterial(saved);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const m of visibleMaterials) {
        if (allVisibleSelected) next.delete(m.id);
        else next.add(m.id);
      }
      return next;
    });
  };

  const handleApplyBulkPrices = async (updates: { id: string; pricePerM2: number }[]) => {
    const { updated } = await databaseService.updateMaterialPrices(updates);
    const prices = new Map(updates.map((u) => [u.id, u.pricePerM2]));
    setMaterials((prev) =>
      prev.map((m) => (prices.has(m.id) ? { ...m, pricePerM2: prices.get(m.id)! } : m)),
    );
    setMaterialsImportStatus(`Preço atualizado em ${updated} material(is).`);
    setMaterialsImportErrors([]);
    setSelectedIds(new Set());
    setIsBulkOpen(false);
  };

  const handleBatchAdd = async () => {
    const colorList = batchData.colors.split(',').map((c) => c.trim()).filter((c) => c !== '');
    if (colorList.length === 0) return;

    const newMaterials: Material[] = colorList.map((color) => ({
      id: generateId(),
      name: `${batchData.line} - ${color}`,
      brand: batchData.brand,
      pricePerM2: batchData.pricePerM2,
      type: batchData.type,
      line: batchData.line,
      colorTexture: color,
      durability: batchData.durability,
      recommendedFor: batchData.recommendedFor,
      details: `Cadastrado via lote: ${batchData.line}`,
    }));

    const next = [...newMaterials, ...materials];
    await databaseService.setMaterials(next);
    setMaterials(next);
    setIsBatchMode(false);
    setBatchData({ ...batchData, colors: '' });
    setMaterialsImportStatus(`${newMaterials.length} material(is) cadastrado(s) em lote.`);
    setMaterialsImportErrors([]);
    revealMaterial(newMaterials[0]);
  };

  const removeMaterial = async (id: string) => {
    const material = materials.find((m) => m.id === id);
    if (!material) return;
    const confirmed = await confirm({
      title: 'Excluir material?',
      description: (
        <>
          O material <strong className="text-slate-200">{material.name}</strong> será removido do catálogo.
        </>
      ),
      confirmLabel: 'Excluir material',
      tone: 'danger',
    });
    if (!confirmed) return;
    await databaseService.deleteMaterial(id);
    setMaterials((prev) => prev.filter((m) => m.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleImportMaterials = async (file: File) => {
    setMaterialsImportStatus(null);
    setMaterialsImportErrors([]);
    await handleMaterialsFileSelect(
      file,
      parseMaterialsFromExcel,
      (result) => setImportPreview(result),
      (message) => setMaterialsImportStatus(message),
    );
  };

  // A lista pode ter centenas de linhas. A troca de filtro na URL roda em transição; com a
  // tabela memorizada, o clique na aba (valor otimista) não re-renderiza a tabela inteira.
  const catalogTable = useMemo(
    () => (
      <MaterialCatalogTable
        materials={visibleMaterials}
        totalCount={materials.length}
        query={searchTerm}
        onQueryChange={setSearchTerm}
        filtersActive={hasFilters}
        onClearFilters={clearFilters}
        highlightId={highlightId}
        onEdit={editMaterial}
        onRemove={(id) => void removeMaterial(id)}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        toolbar={
          <FilterSelect
            label="Família (marca · linha)"
            value={familyFilter}
            onChange={setFamilyFilter}
            options={familyOptions}
            allLabel={`Todas as famílias (${familyTotal})`}
          />
        }
        actions={
          selectedIds.size > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={<ListChecks />}
                onClick={toggleSelectVisible}
                disabled={visibleMaterials.length === 0}
              >
                {allVisibleSelected ? 'Desmarcar filtrados' : `Selecionar filtrados (${visibleMaterials.length})`}
              </Button>
              <span className="h-5 w-px bg-slate-800 max-sm:hidden" aria-hidden />
              <span className="flex items-center gap-2 max-sm:w-full">
              <span className="text-sm text-slate-300 tabular-nums whitespace-nowrap">
                {selectedIds.size} selecionado{selectedIds.size === 1 ? '' : 's'}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setSelectedIds(new Set())}
                title="Limpar seleção"
                aria-label="Limpar seleção"
              >
                <X />
              </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Tags />}
                  onClick={() => setIsBulkOpen(true)}
                  className="max-sm:ml-auto"
                >
                  Alterar preço
                </Button>
              </span>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              icon={<ListChecks />}
              onClick={toggleSelectVisible}
              disabled={visibleMaterials.length === 0}
            >
              {allVisibleSelected ? 'Desmarcar filtrados' : `Selecionar filtrados (${visibleMaterials.length})`}
            </Button>
          )
        }
      />
    ),
    // As funções usadas na tabela só leem estes valores (setFilters lê searchParams).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      visibleMaterials,
      materials,
      highlightId,
      selectedIds,
      searchTerm,
      hasFilters,
      familyFilter,
      familyOptions,
      familyTotal,
      allVisibleSelected,
      searchParams,
    ],
  );

  return (
    <div className="space-y-6">
      <input
        ref={materialsFileRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleImportMaterials(file);
        }}
      />

      <MaterialImportPreviewModal
        open={isMaterialsPreviewOpen}
        fileName={materialsImportFileName}
        preview={importPreview}
        existingMaterials={materials}
        added={materialsMergePreview.added}
        updated={materialsMergePreview.updated}
        loading={isConfirmingMaterialsImport}
        progress={materialsImportProgress}
        progressLabel={materialsImportProgressLabel}
        error={materialsImportModalError}
        onConfirm={() => {
          if (!importPreview || importPreview.materials.length === 0) return;
          void handleMaterialsConfirmImport(
            async () => {
              const { materials: parsed, skipped, errors } = importPreview;
              const { merged, added, updated } = mergeMaterials(materials, parsed);
              await databaseService.setMaterials(merged);
              setMaterials(merged);
              const parts = [
                `${parsed.length} material(is) importado(s)`,
                `${added} novo(s)`,
                updated > 0 ? `${updated} atualizado(s)` : null,
                skipped > 0 ? `${skipped} linha(s) ignorada(s)` : null,
              ].filter(Boolean);
              setMaterialsImportStatus(`Importação concluída: ${parts.join(' • ')}.`);
              setMaterialsImportErrors(errors.slice(0, 5));
            },
            { errorFallback: 'Erro ao importar materiais.' },
          );
        }}
        onClose={() => {
          closeMaterialsPreview();
          setImportPreview(null);
        }}
      />

      <PageHeader
        title="Catálogo profissional"
        description="Materiais e preços por m² usados nos orçamentos automotivo e decorativo."
        actions={
          <>
            <SpreadsheetActions
              itemLabel="materiais"
              importing={isParsingMaterials}
              exportDisabled={materials.length === 0}
              onDownloadTemplate={() => downloadMaterialsTemplate()}
              onExport={() => downloadMaterialsCatalog(materials)}
              onImport={() => materialsFileRef.current?.click()}
            />
            <Button
              variant="secondary"
              icon={<Layers />}
              aria-pressed={isBatchMode}
              onClick={() => setIsBatchMode(!isBatchMode)}
              className={cn(isBatchMode && 'border-brand-500/50 bg-brand-500/10 text-brand-200 hover:bg-brand-500/15')}
            >
              Cadastro em lote
            </Button>
            <Button
              variant="primary"
              icon={<Plus />}
              onClick={addMaterial}
              className="max-sm:order-first max-sm:basis-full"
            >
              Novo material
            </Button>
          </>
        }
        footer={
          (materialsImportStatus || isBatchMode || (isParsingMaterials && materialsParseProgress > 0)) ? (
            <div className="space-y-4">
              {isParsingMaterials && materialsParseProgress > 0 && (
                <ImportProgressBar progress={materialsParseProgress} label="Lendo planilha…" size="sm" />
              )}
              <ImportFeedback status={materialsImportStatus} errors={materialsImportErrors} />
              <AnimatePresence>
                {isBatchMode && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <Card>
                      <CardHeader
                        icon={<Layers />}
                        title="Cadastro em lote"
                        actions={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Fechar cadastro em lote"
                            title="Fechar"
                            onClick={() => setIsBatchMode(false)}
                          >
                            <X />
                          </Button>
                        }
                      />
                      <CardBody className="space-y-4 max-sm:p-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <BatchField
                            id="batch-brand"
                            label="Marca"
                            required
                            placeholder="Ex.: 3M"
                            value={batchData.brand}
                            onChange={(v) => setBatchData({ ...batchData, brand: v })}
                          />
                          <BatchField
                            id="batch-line"
                            label="Linha"
                            placeholder="Ex.: 2080"
                            value={batchData.line}
                            onChange={(v) => setBatchData({ ...batchData, line: v })}
                          />
                          <Field label="Tipo" htmlFor="batch-type">
                            <Select
                              id="batch-type"
                              value={batchData.type}
                              onChange={(e) => setBatchData({ ...batchData, type: e.target.value as MaterialType })}
                            >
                              <option value="Cast">Cast</option>
                              <option value="Calandrado">Calandrado</option>
                              <option value="PPF">PPF</option>
                              <option value="Poliéster">Poliéster</option>
                            </Select>
                          </Field>
                          <BatchField
                            id="batch-price"
                            label="Preço (R$/m²)"
                            inputMode="decimal"
                            placeholder="Ex.: 48,50"
                            value={batchPriceText}
                            onChange={(v) => {
                              setBatchPriceText(v);
                              setBatchData({ ...batchData, pricePerM2: parseBrazilianDecimal(v) });
                            }}
                          />
                        </div>
                        <Field
                          label="Cores"
                          htmlFor="batch-colors"
                          required
                          hint="Separe por vírgula. Cada cor vira um material “Linha - Cor”."
                        >
                          <Textarea
                            id="batch-colors"
                            rows={2}
                            value={batchData.colors}
                            onChange={(e) => setBatchData({ ...batchData, colors: e.target.value })}
                            placeholder="Amarelo, Vermelho, Preto…"
                          />
                        </Field>
                      </CardBody>
                      <CardFooter className="max-sm:flex-col-reverse max-sm:[&>*]:w-full">
                        <Button variant="secondary" onClick={() => setIsBatchMode(false)}>
                          Cancelar
                        </Button>
                        <Button
                          variant="primary"
                          icon={<Layers />}
                          onClick={() => void handleBatchAdd()}
                          disabled={!batchData.brand || !batchData.colors}
                        >
                          Gerar materiais
                        </Button>
                      </CardFooter>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : undefined
        }
      />

      <MaterialFormPanel
        material={panelMaterial}
        isNew={isNewMaterial}
        onClose={() => setPanelMaterial(null)}
        onSave={handleSaveMaterial}
      />

      <MaterialBulkPricePanel
        open={isBulkOpen}
        materials={selectedMaterials}
        onClose={() => setIsBulkOpen(false)}
        onApply={handleApplyBulkPrices}
      />

      {dialog}

      {materials.length > 0 && (
        <Tabs<TypeTab>
          aria-label="Filtrar por tipo de material"
          className="gap-4 sm:gap-6"
          value={shownType || 'todos'}
          onChange={(tab) => setTypeFilter(tab === 'todos' ? '' : tab)}
          items={[
            { value: 'todos' as const, label: 'Todos', count: typeCounts.todos },
            ...MATERIAL_TYPES.map((type) => ({ value: type, label: type, count: typeCounts[type] })),
          ]}
        />
      )}

      {/* Enquanto a lista da aba nova renderiza, a antiga fica esmaecida. */}
      <PagePanel className={cn(shownType !== typeFilter && 'opacity-60 transition-opacity')}>
        {materials.length === 0 ? (
          <EmptyCatalog
            icon={<Package />}
            title="Nenhum material cadastrado"
            message="Importe a planilha do catálogo (o modelo está no menu Planilha) ou cadastre o primeiro material."
            action={
              <Button variant="primary" icon={<Plus />} onClick={addMaterial}>
                Novo material
              </Button>
            }
          />
        ) : (
          catalogTable
        )}
      </PagePanel>
    </div>
  );
}

/**
 * Número digitado no formato brasileiro ou com ponto: "48,50", "48.50", "1.234,56".
 * Vazio ou inválido vira 0 (nunca NaN).
 */
function parseBrazilianDecimal(text: string): number {
  let s = text.trim().replace(/[^\d.,-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function BatchField({
  id,
  label,
  value,
  onChange,
  required,
  placeholder,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  inputMode?: 'decimal' | 'text';
}) {
  return (
    <Field label={label} htmlFor={id} required={required}>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  allLabel: string;
}) {
  return (
    <div className="sm:col-span-2 lg:w-64">
      {/* Não controlado: a URL muda em transição e um select controlado voltaria ao valor antigo até lá. */}
      <Select
        key={value}
        aria-label={label}
        title={label}
        defaultValue={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(value && 'border-brand-500/60')}
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
