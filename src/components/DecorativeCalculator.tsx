import { useState, useMemo, useEffect, useRef, useCallback, type ChangeEvent, type ReactNode } from 'react';
import {
  Plus,
  Minus,
  Trash2,
  Copy,
  Package,
  Info,
  Refrigerator,
  Armchair,
  BrickWall,
  Pencil,
} from 'lucide-react';
import { databaseService } from '../services/databaseService';
import { FinancialSettings, Material, DecorativeItem, Appliance, BudgetLineItem, PaymentTerms } from '../types';
import { consolidateBudget } from '../utils/budgetLineItems';
import BudgetLineItemsPanel from './BudgetLineItemsPanel';
import BudgetPaymentTermsPanel from './BudgetPaymentTermsPanel';
import { hasPaymentTerms, normalizePaymentTerms } from '../constants/paymentMethods';
import { formatCurrency, generateId, cn } from '../lib/utils';
import { motion } from 'motion/react';
import { pdfService } from '../services/pdfService';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  Input,
  PageHeader,
  SectionLabel,
  Select,
  Textarea,
  inputClass,
  labelClass,
} from './ui';
import BudgetSavePdfActions from './BudgetSavePdfActions';
import BudgetFlowStepper, { type BudgetFlowStep } from './BudgetFlowStepper';
import BudgetWizardNavBar from './BudgetWizardNavBar';
import { useBudgetWizard } from '../hooks/useBudgetWizard';
import { useMobileBottomExtras } from '../contexts/MobileBottomExtrasContext';
import BudgetCollapsibleMaterialPanel from './budget-mobile/BudgetCollapsibleMaterialPanel';
import BudgetMobileTotalHero from './budget-mobile/BudgetMobileTotalHero';
import { mobileStepPanelClass } from './budget-mobile/budgetMobileStyles';
import MaterialCascadeSelect, { MaterialPricePerM2Field } from './MaterialCascadeSelect';
import MaterialRollDimensionSelect from './MaterialRollDimensionSelect';
import RollNestingPreview from './RollNestingPreview';
import BudgetCuttingPlan from './BudgetCuttingPlan';
import { filterMaterialsByContext, getMaterialProductLine } from '../utils/materialSelection';
import SupplierWhatsAppButton from './SupplierWhatsAppButton';
import {
  clearDecorativeBudgetDraft,
  loadDecorativeBudgetDraft,
  saveDecorativeBudgetDraft,
  type DecorativeBudgetDraft,
} from '../utils/budgetDraftStorage';
import { getMaterialRollDimensions } from '../utils/materialRoll';
import { computeRollMaterialUsage, ROLL_WASTE_FACTOR } from '../utils/rollNesting';
import type { NestingPartInput } from '../utils/rollNesting';
import BudgetNotice from './budget-mobile/BudgetNotice';
import { ServicePriceField, SupplyModeSelect } from './budget-mobile/BudgetSupplyMode';
import BudgetStepNav from './BudgetStepNav';
import BudgetSideSummary from './BudgetSideSummary';
import { useBudgetNotice } from '../hooks/useBudgetNotice';
import { useBudgetDraftPersistence } from '../hooks/useBudgetDraftPersistence';

type SubType = 'Móveis' | 'Eletrodomésticos' | 'Parede';
type DimensionField = 'width' | 'height';

function itemQuantity(item: DecorativeItem): number {
  return Math.max(1, Math.floor(item.quantity ?? 1));
}

function expandItemsForNesting(items: DecorativeItem[]): NestingPartInput[] {
  return items.flatMap((item) => {
    if (item.width <= 0 || item.height <= 0) return [];
    const qty = itemQuantity(item);
    if (qty <= 1) {
      return [{ id: item.id, name: item.name, width: item.width, length: item.height }];
    }
    return Array.from({ length: qty }, (_, index) => ({
      id: `${item.id}::q${index}`,
      name: `${item.name} (${index + 1}/${qty})`,
      width: item.width,
      length: item.height,
    }));
  });
}
type DimensionDrafts = Record<string, Partial<Record<DimensionField, string>>>;

function normalizeDecimalInput(raw: string): string {
  return raw.replace(',', '.').trim();
}

function isValidDecimalDraft(value: string): boolean {
  return value === '' || /^\d*\.?\d*$/.test(value);
}

function formatDimensionForDisplay(value: number): string {
  // Exibe com vírgula decimal; a digitação aceita vírgula ou ponto (normalizeDecimalInput).
  return value === 0 ? '' : String(value).replace('.', ',');
}

function parseDimensionDraft(raw: string): number {
  const normalized = normalizeDecimalInput(raw);
  if (normalized === '' || normalized === '.') return 0;
  const parsed = parseFloat(normalized);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export default function DecorativeCalculator() {
  const restoredDraft = useRef(loadDecorativeBudgetDraft());
  const isRestoringDraftRef = useRef(Boolean(restoredDraft.current));

  const [customerName, setCustomerName] = useState(restoredDraft.current?.customerName ?? '');
  const [description, setDescription] = useState(restoredDraft.current?.description ?? '');
  const [subType, setSubType] = useState<SubType>(
    restoredDraft.current?.subType ?? 'Eletrodomésticos',
  );
  const [selectedApplianceMake, setSelectedApplianceMake] = useState(
    restoredDraft.current?.selectedApplianceMake ?? '',
  );
  const [selectedApplianceType, setSelectedApplianceType] = useState(
    restoredDraft.current?.selectedApplianceType ?? '',
  );
  const [selectedApplianceId, setSelectedApplianceId] = useState(
    restoredDraft.current?.selectedApplianceId ?? '',
  );

  const [items, setItems] = useState<DecorativeItem[]>(
    restoredDraft.current?.items ?? [
      { id: generateId(), name: 'Peça Principal', width: 0, height: 0, complexity: 1 },
    ],
  );
  const [dimensionDrafts, setDimensionDrafts] = useState<DimensionDrafts>({});
  const syncedApplianceIdRef = useRef<string | null>(
    restoredDraft.current?.syncedApplianceId ?? null,
  );
  const [selectedMaterialId, setSelectedMaterialId] = useState(
    restoredDraft.current?.selectedMaterialId ?? '',
  );
  /** false = orçamento só de serviço: sem material, cobra a mão de obra. */
  const [includeMaterial, setIncludeMaterial] = useState(
    restoredDraft.current?.includeMaterial ?? true,
  );
  const [customPricePerM2, setCustomPricePerM2] = useState<number | null>(
    restoredDraft.current?.customPricePerM2 ?? null,
  );
  const [customTotalPrice, setCustomTotalPrice] = useState<number | null>(
    restoredDraft.current?.customTotalPrice ?? null,
  );
  const [isEditingTotal, setIsEditingTotal] = useState(false);
  const [totalDraft, setTotalDraft] = useState('');
  const [selectedRollWidth, setSelectedRollWidth] = useState<number | null>(
    restoredDraft.current?.selectedRollWidth ?? null,
  );
  const [selectedRollLength, setSelectedRollLength] = useState<number | null>(
    restoredDraft.current?.selectedRollLength ?? null,
  );
  const [lineItems, setLineItems] = useState<BudgetLineItem[]>(
    restoredDraft.current?.lineItems ?? [],
  );
  /** null = segue o padrão da configuração; ajustado, vale só para este orçamento. */
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms | null>(
    restoredDraft.current?.paymentTerms ? normalizePaymentTerms(restoredDraft.current.paymentTerms) : null,
  );
  const [restoreTick, setRestoreTick] = useState(0);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const { notice, showNotice, clearNotice } = useBudgetNotice();
  const [appliances, setAppliances] = useState<Appliance[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [settings, setSettings] = useState<FinancialSettings>({
    hourlyRate: 50,
    profitMarginPercentage: 30,
    taxPercentage: 6,
    fixedCosts: 1500,
  });

  const [materialsLoading, setMaterialsLoading] = useState(true);
  const [materialsLoadError, setMaterialsLoadError] = useState(false);

  useEffect(() => {
    Promise.all([
      databaseService.getAppliances(),
      databaseService.getMaterials(),
      databaseService.getFinancialSettings(),
    ])
      .then(([a, m, s]) => {
        setAppliances(a);
        setMaterials(m);
        setSettings(s);
      })
      .catch(() => setMaterialsLoadError(true))
      .finally(() => setMaterialsLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedMaterialId || materials.length === 0) return;
    const allowed = filterMaterialsByContext(materials, { mode: 'decorative', subType });
    if (!allowed.some((m) => m.id === selectedMaterialId)) {
      setSelectedMaterialId('');
      setCustomPricePerM2(null);
    }
  }, [subType, materials, selectedMaterialId]);

  // Filter options for 3-level select
  const applianceMakes = useMemo(() => Array.from(new Set(appliances.map(a => a.make))), [appliances]);
  const applianceTypes = useMemo(() => {
    if (!selectedApplianceMake) return [];
    return Array.from(new Set(appliances.filter(a => a.make === selectedApplianceMake).map(a => a.type)));
  }, [selectedApplianceMake, appliances]);
  const applianceModels = useMemo(() => {
    if (!selectedApplianceMake || !selectedApplianceType) return [];
    return appliances.filter(a => a.make === selectedApplianceMake && a.type === selectedApplianceType as any);
  }, [selectedApplianceMake, selectedApplianceType, appliances]);

  // Preenche peças ao escolher eletrodoméstico; não sobrescreve edições manuais depois.
  useEffect(() => {
    if (isRestoringDraftRef.current) return;
    if (subType !== 'Eletrodomésticos') {
      syncedApplianceIdRef.current = null;
      return;
    }
    if (!selectedApplianceId) {
      syncedApplianceIdRef.current = null;
      return;
    }
    if (syncedApplianceIdRef.current === selectedApplianceId) return;

    const app = appliances.find((a) => a.id === selectedApplianceId);
    if (!app) return;

    syncedApplianceIdRef.current = selectedApplianceId;
    setDimensionDrafts({});
    setItems([
      { id: generateId(), name: `Frente (${app.type})`, width: app.width, height: app.height, complexity: 2 },
      { id: generateId(), name: 'Lateral Dir', width: app.depth, height: app.height, complexity: 1 },
      { id: generateId(), name: 'Lateral Esq', width: app.depth, height: app.height, complexity: 1 },
      // Teto = largura × profundidade, sem margem: a sobra de 15% do rolo cobre as perdas.
      { id: generateId(), name: 'Teto', width: app.width, height: app.depth, complexity: 1 },
    ]);
  }, [selectedApplianceId, subType, appliances]);

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: generateId(), name: 'Nova Peça', width: 0, height: 0, complexity: 1 },
    ]);
    showNotice('Nova peça adicionada. Preencha o nome e as medidas.', 'success');
  };

  const updateItem = useCallback((id: string, updates: Partial<DecorativeItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...updates } : i)));
  }, []);

  const effectiveItems = useMemo((): DecorativeItem[] => {
    return items.map((item) => {
      const drafts = dimensionDrafts[item.id];
      if (!drafts) return item;
      return {
        ...item,
        width:
          drafts.width !== undefined ? parseDimensionDraft(drafts.width) : item.width,
        height:
          drafts.height !== undefined ? parseDimensionDraft(drafts.height) : item.height,
      };
    });
  }, [items, dimensionDrafts]);

  const validatePieces = useCallback((pieceItems: DecorativeItem[]): string | null => {
    if (pieceItems.length === 0) return 'Adicione ao menos uma peça ao orçamento.';
    for (const item of pieceItems) {
      const label = item.name.trim() || 'sem nome';
      if (!item.name.trim()) return 'Informe o nome de todas as peças.';
      if (item.width <= 0) return `Informe a largura da peça "${label}".`;
      if (item.height <= 0) return `Informe a altura da peça "${label}".`;
    }
    return null;
  }, []);

  const getItemValidationMessage = useCallback((): string | null => {
    if (subType === 'Eletrodomésticos' && !selectedApplianceId) {
      return 'Selecione marca, tipo e modelo do eletrodoméstico.';
    }
    const piecesError = validatePieces(effectiveItems);
    if (piecesError) return piecesError;
    if (includeMaterial && !selectedMaterialId) {
      return 'Selecione o material ou marque "Só serviço" antes de salvar ou gerar o PDF.';
    }
    return null;
  }, [subType, selectedApplianceId, effectiveItems, validatePieces, includeMaterial, selectedMaterialId]);

  const editorEmpty =
    !selectedMaterialId &&
    !selectedApplianceId &&
    effectiveItems.every((item) => item.width <= 0 && item.height <= 0);

  const getExportValidationMessage = useCallback((): string | null => {
    if (!customerName.trim()) return 'Informe o nome do cliente.';
    // Com itens já adicionados, um editor vazio não impede salvar.
    if (lineItems.length > 0 && editorEmpty) return null;
    return getItemValidationMessage();
  }, [customerName, lineItems.length, editorEmpty, getItemValidationMessage]);

  const getStepValidationMessage = useCallback(
    (stepIndex: number): string | null => {
      if (stepIndex < 3 && lineItems.length > 0 && editorEmpty) {
        return customerName.trim() ? null : 'Informe o nome do cliente.';
      }
      switch (stepIndex) {
        case 0:
          if (!customerName.trim()) return 'Informe o nome do cliente.';
          if (subType === 'Eletrodomésticos' && !selectedApplianceId) {
            return 'Selecione marca, tipo e modelo do eletrodoméstico.';
          }
          return null;
        case 1:
          return validatePieces(effectiveItems);
        case 2:
          if (includeMaterial && !selectedMaterialId) {
            return 'Selecione o material ou marque "Só serviço" para continuar.';
          }
          return null;
        default:
          return getExportValidationMessage();
      }
    },
    [
      customerName,
      subType,
      selectedApplianceId,
      effectiveItems,
      validatePieces,
      includeMaterial,
      selectedMaterialId,
      getExportValidationMessage,
      lineItems.length,
      editorEmpty,
    ],
  );
  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setDimensionDrafts((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const duplicateItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.min(999, itemQuantity(item) + 1) }
          : item,
      ),
    );
    showNotice('Quantidade da peça aumentada.', 'success');
  };

  const decrementItemQuantity = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextQty = itemQuantity(item) - 1;
        return { ...item, quantity: nextQty <= 1 ? undefined : nextQty };
      }),
    );
  };

  const getDimensionDisplay = useCallback(
    (itemId: string, field: DimensionField, value: number) => {
      const draft = dimensionDrafts[itemId]?.[field];
      if (draft !== undefined) return draft.replace('.', ',');
      return formatDimensionForDisplay(value);
    },
    [dimensionDrafts],
  );

  const handleDimensionChange = useCallback(
    (itemId: string, field: DimensionField, raw: string) => {
      const normalized = normalizeDecimalInput(raw);
      if (!isValidDecimalDraft(normalized)) return;

      setDimensionDrafts((prev) => ({
        ...prev,
        [itemId]: { ...prev[itemId], [field]: normalized },
      }));

      if (normalized === '' || normalized === '.') {
        updateItem(itemId, { [field]: 0 });
        return;
      }

      const parsed = parseFloat(normalized);
      if (!Number.isNaN(parsed)) {
        updateItem(itemId, { [field]: parsed });
      }
    },
    [updateItem],
  );

  const handleDimensionBlur = useCallback(
    (itemId: string, field: DimensionField) => {
      let committed: number | undefined;

      setDimensionDrafts((prev) => {
        const draft = prev[itemId]?.[field];
        if (draft !== undefined) {
          committed = parseDimensionDraft(draft);
        }

        if (!prev[itemId]) return prev;
        const entry = { ...prev[itemId] };
        delete entry[field];
        const next = { ...prev };
        if (Object.keys(entry).length === 0) delete next[itemId];
        else next[itemId] = entry;
        return next;
      });

      if (committed !== undefined) {
        updateItem(itemId, { [field]: committed });
      }
    },
    [updateItem],
  );

  const selectedMaterial = materials.find(m => m.id === selectedMaterialId);
  const selectedAppliance = appliances.find((a) => a.id === selectedApplianceId);
  const isRecommended = selectedMaterial?.recommendedFor.includes(subType);
  /** Material que entra no cálculo: nenhum quando o orçamento é só de serviço. */
  const activeMaterialId = includeMaterial ? selectedMaterialId : '';
  const activeMaterial = includeMaterial ? selectedMaterial : undefined;

  const handleSupplyModeChange = (next: boolean) => {
    if (next === includeMaterial) return;
    setIncludeMaterial(next);
    // O valor ajustado valia para o outro modo (com/sem material).
    setCustomTotalPrice(null);
  };

  useEffect(() => {
    if (isRestoringDraftRef.current) return;
    setSelectedRollWidth(null);
    setSelectedRollLength(null);
  }, [selectedMaterialId]);

  // Declarado depois dos efeitos que reagem ao eletro/material: ao restaurar um
  // rascunho ou reabrir um item, eles veem a flag ligada e não limpam o estado.
  useEffect(() => {
    isRestoringDraftRef.current = false;
  }, [restoreTick]);

  const rollDimensions = useMemo(
    () =>
      getMaterialRollDimensions(activeMaterial, {
        width: selectedRollWidth ?? undefined,
        length: selectedRollLength ?? undefined,
      }),
    [activeMaterial, selectedRollWidth, selectedRollLength],
  );

  const nestingParts = useMemo(
    (): NestingPartInput[] => expandItemsForNesting(effectiveItems),
    [effectiveItems],
  );

  const totals = useMemo(() => {
    const totalM2 = effectiveItems.reduce(
      (acc, item) => acc + item.width * item.height * itemQuantity(item),
      0,
    );

    const totalHours = effectiveItems.reduce((acc, item) => {
      const baseTime = item.width * item.height * itemQuantity(item);
      const multiplier = item.complexity === 1 ? 1.5 : item.complexity === 2 ? 2.5 : 4;
      return acc + baseTime * multiplier;
    }, 0);

    const material = materials.find(m => m.id === activeMaterialId);
    const pricePerM2 = material ? customPricePerM2 ?? (material.pricePerM2 || 0) : 0;

    let usedLength = 0;
    let rollAreaM2 = 0;
    let finalM2 = 0;
    let rollsNeeded = 1;
    let hasRollPricing = false;

    if (rollDimensions && nestingParts.length > 0) {
      const usage = computeRollMaterialUsage(
        nestingParts,
        rollDimensions.width,
        rollDimensions.length,
      );
      usedLength = usage.usedLength;
      rollAreaM2 = usage.rollAreaM2;
      finalM2 = usage.materialM2;
      rollsNeeded = usage.rollsNeeded;
      hasRollPricing = true;
    }

    const materialCost = finalM2 * pricePerM2;
    const laborCost = totalHours * settings.hourlyRate;

    const baseCost = materialCost + laborCost;
    const suggestedPrice = baseCost * (1 + (settings.profitMarginPercentage / 100)) * (1 + (settings.taxPercentage / 100));
    const totalPrice = customTotalPrice ?? suggestedPrice;
    const profit = totalPrice - baseCost - (totalPrice * (settings.taxPercentage / 100));

    return {
      m2: totalM2,
      usedLength,
      rollsNeeded,
      rollAreaM2,
      finalM2,
      hasRollPricing,
      hours: totalHours,
      cost: baseCost,
      price: totalPrice,
      suggestedPrice,
      profit,
    };
  }, [
    effectiveItems,
    nestingParts,
    rollDimensions,
    activeMaterialId,
    customPricePerM2,
    customTotalPrice,
    materials,
    settings,
  ]);

  /** O item em edição (eletro, móvel ou parede), só quando está completo. */
  const currentLineItem = useMemo((): BudgetLineItem | null => {
    if (getItemValidationMessage()) return null;
    const appliance = appliances.find((a) => a.id === selectedApplianceId);
    const names = effectiveItems.map((item) => item.name.trim()).filter(Boolean);
    const label = appliance
      ? `${subType}: ${appliance.make} ${appliance.model}`
      : `${subType}: ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`;
    return {
      id: 'current',
      label,
      subType,
      items: effectiveItems.map((item) => ({
        partId: item.id,
        quantity: itemQuantity(item),
        name: item.name,
        width: item.width,
        height: item.height,
      })),
      materialId: activeMaterialId,
      customPricePerM2: (activeMaterialId && customPricePerM2) || undefined,
      rollsNeeded: totals.rollsNeeded > 1 ? totals.rollsNeeded : undefined,
      totalHours: totals.hours,
      totalMaterialMeters: totals.usedLength,
      totalMaterialM2: totals.finalM2,
      totalCost: totals.cost,
      totalPrice: totals.price,
      profit: totals.profit,
      editor: {
        subType,
        selectedApplianceMake,
        selectedApplianceType,
        selectedApplianceId,
        syncedApplianceId: syncedApplianceIdRef.current,
        items: effectiveItems,
        selectedMaterialId,
        includeMaterial,
        customPricePerM2,
        customTotalPrice,
        selectedRollWidth,
        selectedRollLength,
      },
    };
  }, [
    getItemValidationMessage,
    appliances,
    selectedApplianceId,
    selectedApplianceMake,
    selectedApplianceType,
    effectiveItems,
    subType,
    selectedMaterialId,
    activeMaterialId,
    includeMaterial,
    customPricePerM2,
    customTotalPrice,
    selectedRollWidth,
    selectedRollLength,
    totals,
  ]);

  const allLineItems = useMemo(
    () => (currentLineItem ? [...lineItems, currentLineItem] : lineItems),
    [lineItems, currentLineItem],
  );

  const effectivePaymentTerms = useMemo(
    () => paymentTerms ?? normalizePaymentTerms(settings.paymentTerms),
    [paymentTerms, settings.paymentTerms],
  );

  const currentBudget = useMemo(
    () =>
      consolidateBudget(
        {
          id: generateId(),
          customerName,
          status: 'Pendente',
          date: new Date().toISOString(),
          description: description.trim() || undefined,
          type: 'Decorativo',
          paymentTerms: hasPaymentTerms(effectivePaymentTerms) ? effectivePaymentTerms : undefined,
        },
        allLineItems,
      ),
    [customerName, description, allLineItems, effectivePaymentTerms],
  );

  const defaultItemsFor = (cat: SubType): DecorativeItem[] => [
    {
      id: generateId(),
      name: cat === 'Parede' ? 'Parede 1' : 'Peça Principal',
      width: 0,
      height: 0,
      complexity: 1,
    },
  ];

  const resetItemEditor = () => {
    setSelectedApplianceMake('');
    setSelectedApplianceType('');
    setSelectedApplianceId('');
    syncedApplianceIdRef.current = null;
    setDimensionDrafts({});
    setItems(defaultItemsFor(subType));
    setSelectedMaterialId('');
    setCustomPricePerM2(null);
    setCustomTotalPrice(null);
    setSelectedRollWidth(null);
    setSelectedRollLength(null);
  };

  const budgetSnapshot = useMemo(
    () =>
      JSON.stringify({
        customerName,
        description,
        lineItems: lineItems.map((item) => [item.id, item.totalPrice]),
        paymentTerms: effectivePaymentTerms,
        subType,
        selectedApplianceId,
        items: effectiveItems.map((item) => ({
          id: item.id,
          name: item.name,
          width: item.width,
          height: item.height,
          quantity: itemQuantity(item),
        })),
        selectedMaterialId,
        includeMaterial,
        customPricePerM2,
        customTotalPrice,
        selectedRollWidth,
        selectedRollLength,
      }),
    [
      customerName,
      description,
      lineItems,
      effectivePaymentTerms,
      subType,
      selectedApplianceId,
      effectiveItems,
      selectedMaterialId,
      includeMaterial,
      customPricePerM2,
      customTotalPrice,
      selectedRollWidth,
      selectedRollLength,
    ],
  );

  const isBudgetSaved = savedSnapshot === budgetSnapshot;

  const handleSave = async (): Promise<boolean> => {
    const validationError = getExportValidationMessage();
    if (validationError) {
      showNotice(validationError, 'warning');
      return false;
    }
    await databaseService.saveBudget(currentBudget);
    clearDecorativeBudgetDraft();
    setSavedSnapshot(budgetSnapshot);
    showNotice('Orçamento salvo com sucesso.', 'success');
    return true;
  };

  const handleGeneratePDF = async () => {
    const validationError = getExportValidationMessage();
    if (validationError) {
      showNotice(validationError, 'warning');
      throw new Error(validationError);
    }
    await pdfService.generateBudgetPDF(currentBudget);
  };

  const canExportBudget = !getExportValidationMessage();

  const handleAddItem = () => {
    const itemError = getItemValidationMessage();
    if (itemError || !currentLineItem) {
      showNotice(itemError ?? 'Complete o item antes de adicionar.', 'warning');
      return;
    }
    setLineItems((prev) => [...prev, { ...currentLineItem, id: generateId() }]);
    resetItemEditor();
    wizard.goToStep(0);
    showNotice('Item adicionado ao orçamento. Monte o próximo.', 'success');
  };

  const handleEditItem = (id: string) => {
    const item = lineItems.find((i) => i.id === id);
    const editor = item?.editor as Partial<DecorativeBudgetDraft> | undefined;
    if (!item || !editor) return;
    setLineItems((prev) => {
      const rest = prev.filter((i) => i.id !== id);
      return currentLineItem ? [...rest, { ...currentLineItem, id: generateId() }] : rest;
    });
    isRestoringDraftRef.current = true;
    const restoredSubType = editor.subType ?? 'Eletrodomésticos';
    setSubType(restoredSubType);
    setSelectedApplianceMake(editor.selectedApplianceMake ?? '');
    setSelectedApplianceType(editor.selectedApplianceType ?? '');
    setSelectedApplianceId(editor.selectedApplianceId ?? '');
    syncedApplianceIdRef.current = editor.syncedApplianceId ?? null;
    setDimensionDrafts({});
    setItems(editor.items?.length ? editor.items : defaultItemsFor(restoredSubType));
    setSelectedMaterialId(editor.selectedMaterialId ?? '');
    setIncludeMaterial(editor.includeMaterial ?? true);
    setCustomPricePerM2(editor.customPricePerM2 ?? null);
    setCustomTotalPrice(editor.customTotalPrice ?? null);
    setSelectedRollWidth(editor.selectedRollWidth ?? null);
    setSelectedRollLength(editor.selectedRollLength ?? null);
    setRestoreTick((t) => t + 1);
    wizard.goToStep(0);
    showNotice(`Editando ${item.label}.`, 'success');
  };

  const handleRemoveItem = (id: string) => {
    setLineItems((prev) => prev.filter((i) => i.id !== id));
  };

  const flowSteps = useMemo((): BudgetFlowStep[] => {
    const onlySavedItems = lineItems.length > 0 && editorEmpty;
    const clientReady =
      Boolean(customerName.trim()) &&
      (subType !== 'Eletrodomésticos' || Boolean(selectedApplianceId) || onlySavedItems);
    const piecesReady =
      onlySavedItems ||
      (effectiveItems.length > 0 &&
        effectiveItems.every((i) => i.width > 0 && i.height > 0 && i.name.trim()));

    return [
      {
        id: 'cliente',
        shortLabel: 'Cliente',
        complete: clientReady,
      },
      {
        id: 'pecas',
        shortLabel: 'Peças',
        complete: piecesReady,
      },
      {
        id: 'material',
        shortLabel: 'Material',
        complete: !includeMaterial || Boolean(selectedMaterialId) || onlySavedItems,
      },
      {
        id: 'resumo',
        shortLabel: 'Revisar',
        complete: canExportBudget,
      },
    ];
  }, [
    customerName,
    subType,
    selectedApplianceId,
    effectiveItems,
    includeMaterial,
    selectedMaterialId,
    canExportBudget,
    lineItems.length,
    editorEmpty,
  ]);

  const wizard = useBudgetWizard(flowSteps, restoredDraft.current?.activeStep ?? 0);

  const materialContext = useMemo(
    () => ({ mode: 'decorative' as const, subType }),
    [subType],
  );

  const blurActiveField = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const tryGoNext = useCallback(() => {
    blurActiveField();
    const validationError = getStepValidationMessage(wizard.activeStep);
    if (validationError) {
      showNotice(validationError, 'warning');
      return;
    }
    wizard.goNext();
  }, [getStepValidationMessage, wizard.activeStep, wizard.goNext, showNotice]);

  const tryGoToStep = useCallback(
    (index: number) => {
      if (index === wizard.activeStep) return;

      if (index < wizard.activeStep) {
        wizard.goToStep(index);
        return;
      }

      blurActiveField();
      for (let step = wizard.activeStep; step < index; step++) {
        const validationError = getStepValidationMessage(step);
        if (validationError) {
          showNotice(validationError, 'warning');
          wizard.goToStep(step);
          return;
        }
      }
      wizard.goToStep(index);
    },
    [getStepValidationMessage, wizard.activeStep, wizard.goToStep, showNotice],
  );

  useBudgetDraftPersistence(
    () => ({
      customerName,
      description,
      subType,
      selectedApplianceMake,
      selectedApplianceType,
      selectedApplianceId,
      syncedApplianceId: syncedApplianceIdRef.current,
      items,
      selectedMaterialId,
      includeMaterial,
      customPricePerM2,
      customTotalPrice,
      selectedRollWidth,
      selectedRollLength,
      activeStep: wizard.activeStep,
      lineItems,
      paymentTerms,
    }),
    () =>
      Boolean(
        customerName.trim() ||
          selectedMaterialId ||
          items.some((i) => i.width > 0 || i.height > 0 || i.name !== 'Peça Principal') ||
          selectedApplianceId ||
          lineItems.length > 0,
      ),
    saveDecorativeBudgetDraft,
    clearDecorativeBudgetDraft,
  );

  const wizardNavBar = useMemo(
    () => (
      <BudgetWizardNavBar
        activeStep={wizard.activeStep}
        totalSteps={flowSteps.length}
        stepLabel={flowSteps[wizard.activeStep]?.shortLabel ?? ''}
        total={currentBudget.totalPrice}
        showTotal={wizard.activeStep >= 2 || lineItems.length > 0}
        canGoBack={wizard.canGoBack}
        canGoNext={wizard.activeStep < flowSteps.length - 1}
        onBack={wizard.goBack}
        onNext={tryGoNext}
        accent="indigo"
      />
    ),
    [
      wizard.activeStep,
      wizard.canGoBack,
      wizard.goBack,
      flowSteps,
      currentBudget.totalPrice,
      lineItems.length,
      tryGoNext,
    ],
  );

  useMobileBottomExtras(wizardNavBar);

  const completeItemsCount = allLineItems.length;

  const currentValueLabel =
    lineItems.length > 0 ? 'Valor deste item' : includeMaterial ? 'Total sugerido' : 'Valor do serviço';

  const filledPieces = effectiveItems.filter((item) => item.width > 0 && item.height > 0);
  const sideSummaryRows = [
    { label: 'Cliente', value: customerName.trim() || '—' },
    {
      label: 'Projeto',
      value: selectedAppliance ? `${selectedAppliance.make} ${selectedAppliance.model}` : subType,
    },
    {
      label: 'Peças',
      value:
        filledPieces.length > 0
          ? `${filledPieces.reduce((acc, item) => acc + itemQuantity(item), 0)} · ${formatNumber(totals.m2, 2)} m²`
          : '—',
    },
    {
      label: 'Material',
      value: !includeMaterial ? 'Só serviço' : selectedMaterial ? selectedMaterial.name : '—',
    },
    { label: 'Mão de obra', value: totals.hours > 0 ? `${formatNumber(totals.hours, 1)} h` : '—' },
  ];

  return (
    <div className="w-full space-y-6">
      <BudgetNotice notice={notice} onDismiss={clearNotice} accent="indigo" />
      <div className="hidden lg:block">
        <PageHeader title="Decorativo" />
      </div>

      <BudgetFlowStepper
        steps={flowSteps}
        activeStep={wizard.activeStep}
        onStepChange={tryGoToStep}
        canGoToStep={wizard.canGoToStep}
        accent="indigo"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Etapa 1 — cliente e projeto */}
          <Card className={wizard.stepPanelClass(0)}>
            <StepCardHeader
              step={1}
              title="Cliente e projeto"
            />
            <CardBody className="space-y-5 p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-5">
                <Field label="Nome do cliente" htmlFor="deco-customer">
                  <Input
                    id="deco-customer"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex.: João da Silva"
                    autoComplete="off"
                  />
                </Field>

                <div className="min-w-0">
                  <p className={labelClass} id="deco-category-label">
                    Categoria
                  </p>
                  <div
                    role="radiogroup"
                    aria-labelledby="deco-category-label"
                    className="grid grid-cols-3 gap-2"
                  >
                    {(['Eletrodomésticos', 'Móveis', 'Parede'] as SubType[]).map((cat) => {
                      const active = subType === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            if (cat === subType) return;
                            setSubType(cat);
                            setSelectedApplianceId('');
                            setSelectedApplianceMake('');
                            setSelectedApplianceType('');
                            syncedApplianceIdRef.current = null;
                            setDimensionDrafts({});
                            if (cat === 'Parede') {
                              setItems([
                                {
                                  id: generateId(),
                                  name: 'Parede 1',
                                  width: 0,
                                  height: 0,
                                  complexity: 1,
                                },
                              ]);
                            } else if (cat === 'Móveis') {
                              setItems([
                                {
                                  id: generateId(),
                                  name: 'Peça Principal',
                                  width: 0,
                                  height: 0,
                                  complexity: 1,
                                },
                              ]);
                            } else {
                              setItems([
                                {
                                  id: generateId(),
                                  name: 'Peça Principal',
                                  width: 0,
                                  height: 0,
                                  complexity: 1,
                                },
                              ]);
                            }
                          }}
                          className={cn(
                            'flex h-11 min-w-0 items-center justify-center gap-2 rounded-lg border px-2 text-sm font-medium transition-colors',
                            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
                            '[&_svg]:size-4',
                            active
                              ? 'border-brand-500/60 bg-brand-500/10 text-white ring-1 ring-inset ring-brand-500/30 [&_svg]:text-brand-400'
                              : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-600 hover:text-white [&_svg]:text-slate-500',
                          )}
                        >
                          {cat === 'Eletrodomésticos' && <Refrigerator />}
                          {cat === 'Móveis' && <Armchair />}
                          {cat === 'Parede' && <BrickWall />}
                          {cat === 'Eletrodomésticos' ? (
                            <>
                              <span className="sm:hidden">Eletros</span>
                              <span className="hidden sm:inline">Eletrodomésticos</span>
                            </>
                          ) : (
                            cat
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Field
                  label="Descrição e observações"
                  htmlFor="deco-description"
                  hint="Opcional. Aparece no PDF enviado ao cliente."
                >
                  <Textarea
                    id="deco-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Detalhes do serviço, condições combinadas, observações para o cliente…"
                    rows={3}
                  />
                </Field>
              </div>

              {subType === 'Eletrodomésticos' && (
                <div className="border-t border-slate-800/80 pt-5">
                  <SectionLabel>Eletrodoméstico do catálogo</SectionLabel>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Field label="Marca" htmlFor="deco-appliance-make">
                      <Select
                        id="deco-appliance-make"
                        value={selectedApplianceMake}
                        onChange={(e) => {
                          setSelectedApplianceMake(e.target.value);
                          setSelectedApplianceType('');
                          setSelectedApplianceId('');
                        }}
                      >
                        <option value="">Selecione a marca…</option>
                        {applianceMakes.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Tipo" htmlFor="deco-appliance-type">
                      <Select
                        id="deco-appliance-type"
                        value={selectedApplianceType}
                        disabled={!selectedApplianceMake}
                        onChange={(e) => {
                          setSelectedApplianceType(e.target.value);
                          setSelectedApplianceId('');
                        }}
                      >
                        <option value="">Selecione o tipo…</option>
                        {applianceTypes.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Modelo" htmlFor="deco-appliance-model">
                      <Select
                        id="deco-appliance-model"
                        value={selectedApplianceId}
                        disabled={!selectedApplianceType}
                        onChange={(e) => setSelectedApplianceId(e.target.value)}
                      >
                        <option value="">Selecione o modelo…</option>
                        {applianceModels.map((app) => (
                          <option key={app.id} value={app.id}>
                            {app.model}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>

                  {selectedAppliance && (
                    <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3">
                      <dl className="grid grid-cols-3 gap-3">
                        {[
                          { label: 'Largura', value: selectedAppliance.width },
                          { label: 'Altura', value: selectedAppliance.height },
                          { label: 'Profundidade', value: selectedAppliance.depth },
                        ].map((dim) => (
                          <div key={dim.label} className="min-w-0">
                            <dt className="text-xs text-slate-500">{dim.label}</dt>
                            <dd className="mt-0.5 text-sm font-medium text-white tabular-nums">
                              {formatNumber(dim.value, 2)} m
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <p className="mt-3 flex items-start gap-2 text-xs text-slate-500">
                        <Info size={14} className="mt-px shrink-0" />
                        As peças da próxima etapa foram preenchidas com estas medidas. Ajuste se precisar.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardBody>
          </Card>

          {/* Etapa 2 — peças e medidas */}
          <Card className={wizard.stepPanelClass(1)}>
            <StepCardHeader
              step={2}
              title="Peças e medidas"
              actions={
                totals.m2 > 0 ? (
                  <span className="text-sm font-medium text-slate-300 tabular-nums">
                    {formatNumber(totals.m2, 2)} m²
                  </span>
                ) : undefined
              }
            />
            <CardBody className="space-y-3 p-4 sm:p-5">
              {items.map((item, index) => {
                const qty = itemQuantity(item);
                const nameId = `deco-piece-${item.id}-name`;
                const widthId = `deco-piece-${item.id}-width`;
                const heightId = `deco-piece-${item.id}-height`;
                const complexityId = `deco-piece-${item.id}-complexity`;
                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    key={item.id}
                    className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/40 p-3 sm:p-4"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden
                        className="grid size-7 shrink-0 place-items-center rounded-md bg-slate-800/80 text-xs font-semibold text-slate-300 tabular-nums"
                      >
                        {index + 1}
                      </span>
                      <label htmlFor={nameId} className="sr-only">
                        Nome da peça {index + 1}
                      </label>
                      <Input
                        id={nameId}
                        value={item.name}
                        placeholder="Nome da peça"
                        onChange={(e) => updateItem(item.id, { name: e.target.value })}
                        className="min-w-0 flex-1 font-medium"
                      />
                      {qty > 1 && (
                        <Badge tone="brand" className="tabular-nums">
                          ×{qty}
                        </Badge>
                      )}
                      <div className="flex shrink-0 items-center">
                        {qty > 1 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="sm:size-9"
                            onClick={() => decrementItemQuantity(item.id)}
                            title="Diminuir quantidade"
                            aria-label={`Diminuir quantidade de ${item.name}`}
                          >
                            <Minus />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="sm:size-9"
                          onClick={() => duplicateItem(item.id)}
                          title={qty > 1 ? `Aumentar quantidade (atual: ×${qty})` : 'Duplicar peça (×2)'}
                          aria-label={`Duplicar ${item.name}`}
                        >
                          <Copy />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="sm:size-9 hover:bg-red-500/10 hover:text-red-400"
                          onClick={() => removeItem(item.id)}
                          title="Remover peça"
                          aria-label={`Remover ${item.name}`}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <Field label="Largura" htmlFor={widthId}>
                        <MeasureInput
                          id={widthId}
                          value={getDimensionDisplay(item.id, 'width', item.width)}
                          onChange={(e) => handleDimensionChange(item.id, 'width', e.target.value)}
                          onBlur={() => handleDimensionBlur(item.id, 'width')}
                        />
                      </Field>
                      <Field label="Altura" htmlFor={heightId}>
                        <MeasureInput
                          id={heightId}
                          value={getDimensionDisplay(item.id, 'height', item.height)}
                          onChange={(e) => handleDimensionChange(item.id, 'height', e.target.value)}
                          onBlur={() => handleDimensionBlur(item.id, 'height')}
                        />
                      </Field>
                      <Field label="Dificuldade" htmlFor={complexityId} className="col-span-2 sm:col-span-1">
                        <Select
                          id={complexityId}
                          value={item.complexity}
                          onChange={(e) => updateItem(item.id, { complexity: parseInt(e.target.value) as any })}
                        >
                          <option value={1}>Fácil (plano)</option>
                          <option value={2}>Médio (curvas)</option>
                          <option value={3}>Alto (cantos e puxadores)</option>
                        </Select>
                      </Field>
                    </div>
                  </motion.div>
                );
              })}

              <Button
                variant="secondary"
                fullWidth
                icon={<Plus />}
                onClick={addItem}
                className="border-dashed bg-transparent"
              >
                Adicionar peça
              </Button>
            </CardBody>
          </Card>

          {/* Etapa 3 — material ou só serviço */}
          <BudgetCollapsibleMaterialPanel
            accent="indigo"
            step={3}
            title={includeMaterial ? 'Material' : 'Só serviço'}
            panelClassName={mobileStepPanelClass('indigo', wizard.stepPanelClass(2))}
            selectedMaterial={activeMaterial}
            alwaysExpanded
            isExpanded
            onToggle={() => {}}
          >
            <SupplyModeSelect includeMaterial={includeMaterial} onChange={handleSupplyModeChange} />

            {!includeMaterial ? (
              <ServicePriceField
                id="deco-service-price"
                value={customTotalPrice}
                suggested={totals.suggestedPrice}
                hours={totals.hours}
                onChange={setCustomTotalPrice}
              />
            ) : (
            <>
            <MaterialCascadeSelect
              materials={materials}
              context={materialContext}
              selectedMaterialId={selectedMaterialId}
              onSelectMaterialId={setSelectedMaterialId}
              onSelectionChange={() => {
                setCustomPricePerM2(null);
                setCustomTotalPrice(null);
              }}
              accent="indigo"
              loading={materialsLoading}
              loadError={
                materialsLoadError
                  ? 'Verifique sua conexão e recarregue a página para escolher o material.'
                  : undefined
              }
            />

            <MaterialRollDimensionSelect
              material={selectedMaterial}
              selectedWidth={selectedRollWidth}
              selectedLength={selectedRollLength}
              onSelectWidth={setSelectedRollWidth}
              onSelectLength={setSelectedRollLength}
              accent="indigo"
            />

            <MaterialPricePerM2Field
              id="deco-price-m2"
              value={customPricePerM2}
              catalogPrice={selectedMaterial?.pricePerM2 || 0}
              onChange={setCustomPricePerM2}
            />

            {selectedMaterialId && selectedMaterial && (
              <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-800/80 text-slate-300">
                  <Package size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold text-white">{selectedMaterial.name}</p>
                  <p className="mt-0.5 break-words text-xs text-slate-400">
                    {selectedMaterial.brand} · {selectedMaterial.line}
                  </p>
                  <Badge tone={isRecommended ? 'success' : 'warning'} dot className="mt-2">
                    {isRecommended ? 'Recomendado' : 'Não indicado'}
                  </Badge>
                  {!isRecommended && (
                    <p className="mt-1.5 text-xs text-amber-300/90">
                      No catálogo, este material não está indicado para {subType.toLowerCase()}.
                    </p>
                  )}
                </div>
              </div>
            )}
            </>
            )}
          </BudgetCollapsibleMaterialPanel>

          {/* Etapa 4 — resumo, valores e ações */}
          <Card id="budget-summary" className={cn(wizard.stepPanelClass(3), 'scroll-mt-28')}>
            <StepCardHeader
              step={4}
              title="Resumo e valores"
            />
            <CardBody className="space-y-5 p-4 sm:p-5">
              {!editorEmpty && (
                <div className="hidden rounded-lg border border-slate-800 bg-slate-950/60 p-4 lg:block">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-400">
                      {currentValueLabel}
                    </p>
                    {customTotalPrice !== null && !isEditingTotal && (
                      <Badge tone="brand">Valor ajustado</Badge>
                    )}
                  </div>
                  {isEditingTotal ? (
                    <input
                      type="number"
                      autoFocus
                      aria-label="Valor do item"
                      value={totalDraft}
                      onChange={(e) => setTotalDraft(e.target.value)}
                      onBlur={() => {
                        setIsEditingTotal(false);
                        const parsed = parseFloat(totalDraft.replace(',', '.'));
                        setCustomTotalPrice(Number.isNaN(parsed) ? null : Math.round(parsed * 100) / 100);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                        if (e.key === 'Escape') setIsEditingTotal(false);
                      }}
                      className={cn(inputClass, 'mt-2 h-12 text-2xl font-semibold tabular-nums sm:text-2xl')}
                    />
                  ) : (
                    <button
                      type="button"
                      title="Editar valor"
                      onClick={() => {
                        setTotalDraft(totals.price ? totals.price.toFixed(2) : '');
                        setIsEditingTotal(true);
                      }}
                      className="group mt-1 flex w-full items-center justify-between gap-2 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                    >
                      <span className="text-3xl font-semibold tracking-tight text-white tabular-nums">
                        {formatCurrency(totals.price)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 group-hover:text-slate-300">
                        <Pencil size={14} />
                        Editar
                      </span>
                    </button>
                  )}
                  {customTotalPrice !== null && !isEditingTotal && (
                    <button
                      type="button"
                      onClick={() => setCustomTotalPrice(null)}
                      className="mt-2 text-xs text-brand-400 underline-offset-4 hover:text-brand-300 hover:underline"
                    >
                      Restaurar valor sugerido ({formatCurrency(totals.suggestedPrice)})
                    </button>
                  )}
                </div>
              )}

              {!editorEmpty && (
                <BudgetMobileTotalHero
                  total={totals.price}
                  label={currentValueLabel}
                  accent="indigo"
                  isOverridden={customTotalPrice !== null}
                  onChangeOverride={setCustomTotalPrice}
                />
              )}

              <div>
                <SectionLabel>{includeMaterial ? 'Consumo e mão de obra' : 'Mão de obra'}</SectionLabel>
                <dl className="divide-y divide-slate-800/80 text-sm">
                  <SummaryRow label="Área das peças" value={`${formatNumber(totals.m2, 2)} m²`} />
                  {!includeMaterial && <SummaryRow label="Material" value="Não incluso (só serviço)" />}
                  {totals.hasRollPricing && (
                    <>
                      <SummaryRow label="Comprimento usado no rolo" value={`${formatNumber(totals.usedLength, 2)} m`} />
                      {totals.rollsNeeded > 1 && (
                        <SummaryRow
                          label="Rolos necessários"
                          value={<Badge tone="warning">{totals.rollsNeeded} rolos</Badge>}
                        />
                      )}
                      <SummaryRow label="Área usada no rolo" value={`${formatNumber(totals.rollAreaM2, 2)} m²`} />
                      <SummaryRow
                        label={`Material faturado (usado + ${Math.round((ROLL_WASTE_FACTOR - 1) * 100)}%)`}
                        value={`${formatNumber(totals.finalM2, 2)} m²`}
                        strong
                      />
                    </>
                  )}
                  <SummaryRow label="Mão de obra estimada" value={`${formatNumber(totals.hours, 1)} h`} strong />
                </dl>
                {!totals.hasRollPricing && activeMaterialId && nestingParts.length > 0 && (
                  <Alert tone="warning" className="mt-3">
                    Cadastre largura e comprimento do rolo no material para calcular o consumo (usado + 15%).
                  </Alert>
                )}
              </div>

              <BudgetLineItemsPanel
                lineItems={lineItems}
                currentItem={currentLineItem}
                materials={materials}
                accent="indigo"
                itemNoun="item"
                onAdd={handleAddItem}
                onEdit={handleEditItem}
                onRemove={handleRemoveItem}
              />

              {activeMaterial && (
                <SupplierWhatsAppButton
                  brand={activeMaterial.brand}
                  line={getMaterialProductLine(activeMaterial)}
                  variant="primary"
                  messageContext={{
                    customerName: customerName || 'Cliente',
                    projectLabel: selectedAppliance
                      ? `${subType}: ${selectedAppliance.make} ${selectedAppliance.model}`
                      : subType,
                    brand: activeMaterial.brand,
                    line: getMaterialProductLine(activeMaterial),
                    areaM2: totals.finalM2,
                    totalPrice: totals.price,
                    budgetType: 'Decorativo',
                  }}
                />
              )}

              <BudgetPaymentTermsPanel
                value={effectivePaymentTerms}
                isCustom={paymentTerms !== null}
                onChange={setPaymentTerms}
                onReset={() => setPaymentTerms(null)}
                accent="indigo"
                total={currentBudget.totalPrice}
              />

              <BudgetSavePdfActions
                saveDisabled={!canExportBudget}
                pdfDisabled={!canExportBudget}
                isBudgetSaved={isBudgetSaved}
                onSave={handleSave}
                onGeneratePDF={handleGeneratePDF}
                accent="indigo"
                onSaveBlocked={() => {
                  const msg = getExportValidationMessage();
                  if (msg) showNotice(msg, 'warning');
                }}
                onPdfBlocked={() => {
                  const msg = getExportValidationMessage();
                  if (msg) showNotice(msg, 'warning');
                }}
              />
            </CardBody>
          </Card>

          {activeMaterialId && nestingParts.length > 0 && (
            <div className={wizard.stepPanelClass(3)}>
              {rollDimensions ? (
                <RollNestingPreview
                  accent="indigo"
                  rollWidth={rollDimensions.width}
                  rollLength={rollDimensions.length}
                  parts={nestingParts}
                  materialLabel={activeMaterial?.name}
                />
              ) : (
                <Alert tone="warning" title="Dimensões do rolo não cadastradas">
                  Este material não tem largura e comprimento do rolo cadastrados. Reimporte a planilha
                  &quot;Materiais e aplicações.xlsx&quot; com as colunas &quot;Larguras Disponíveis (m)&quot; e
                  &quot;Comprimento do Rolo (m)&quot; para ver o encaixe das peças.
                </Alert>
              )}
            </div>
          )}

          {allLineItems.some((item) => item.materialId) && (
            <div className={wizard.stepPanelClass(3)}>
              <BudgetCuttingPlan lineItems={allLineItems} materials={materials} accent="indigo" />
            </div>
          )}

          <BudgetStepNav
            steps={flowSteps}
            activeStep={wizard.activeStep}
            onBack={wizard.goBack}
            onNext={tryGoNext}
          />
        </div>

        <BudgetSideSummary
          total={currentBudget.totalPrice}
          caption={
            completeItemsCount === 0
              ? 'Complete as etapas para calcular'
              : `${completeItemsCount} ${completeItemsCount === 1 ? 'item' : 'itens'} no orçamento`
          }
          rows={sideSummaryRows}
        />
      </div>
    </div>
  );
}

/** Cabeçalho de etapa: número da etapa no quadrado do ícone, título e descrição. */
function StepCardHeader({
  step,
  title,
  description,
  actions,
}: {
  step: number;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <CardHeader
      icon={<span className="text-sm font-semibold tabular-nums">{step}</span>}
      title={title}
      description={description}
      actions={actions}
      className="px-4 pt-4 sm:px-5 sm:pt-5"
    />
  );
}

/** Campo de medida em metros, com sufixo "m". */
function MeasureInput({
  id,
  value,
  onChange,
  onBlur,
}: {
  id: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onBlur: () => void;
}) {
  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        placeholder="0,00"
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        className={cn(inputClass, 'pr-8 tabular-nums')}
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
        m
      </span>
    </div>
  );
}

/** Linha do resumo: rótulo à esquerda, valor alinhado à direita em tabular-nums. */
function SummaryRow({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0">
      <dt className="min-w-0 text-slate-400">{label}</dt>
      <dd className={cn('shrink-0 text-right tabular-nums', strong ? 'font-medium text-white' : 'text-slate-200')}>
        {value}
      </dd>
    </div>
  );
}

/** Número com vírgula decimal (pt-BR), sem separador de milhar. */
function formatNumber(value: number, digits: number): string {
  return value.toFixed(digits).replace('.', ',');
}
