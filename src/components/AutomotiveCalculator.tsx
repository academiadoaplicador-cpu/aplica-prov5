import { useState, useMemo, useEffect, useRef, useCallback, type ReactNode } from 'react';
import {
  Car,
  Check,
  CheckCircle2,
  Info,
  ListChecks,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import {
  getMissingMeasurementParts,
  getPartInfo,
  getVehiclePartsWithMeasurementStatus,
  getVehiclePartsWithMeasurements,
  hasPartMeasurement,
  isVehicleMeasurementsComplete,
} from '../utils/vehiclePartsUtils';
import { BudgetLineItem, FinancialSettings, Material, PaymentTerms, Vehicle } from '../types';
import { consolidateBudget } from '../utils/budgetLineItems';
import BudgetLineItemsPanel from './BudgetLineItemsPanel';
import BudgetPaymentTermsPanel from './BudgetPaymentTermsPanel';
import { hasPaymentTerms, normalizePaymentTerms } from '../constants/paymentMethods';
import { databaseService } from '../services/databaseService';
import { formatCurrency, generateId, cn } from '../lib/utils';

import { pdfService } from '../services/pdfService';
import PageHeader from './ui/PageHeader';
import BudgetSavePdfActions from './BudgetSavePdfActions';
import BudgetFlowStepper, { type BudgetFlowStep } from './BudgetFlowStepper';
import BudgetWizardNavBar from './BudgetWizardNavBar';
import { useBudgetWizard } from '../hooks/useBudgetWizard';
import { useMobileBottomExtras } from '../contexts/MobileBottomExtrasContext';
import BudgetCollapsibleMaterialPanel from './budget-mobile/BudgetCollapsibleMaterialPanel';
import BudgetMobileTotalHero from './budget-mobile/BudgetMobileTotalHero';
import { mobileStepPanelClass } from './budget-mobile/budgetMobileStyles';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  Label,
  SectionLabel,
  Select,
  Textarea,
  hintClass,
  inputClass,
  labelClass,
} from './ui';
import MaterialCascadeSelect, { MaterialPricePerM2Field } from './MaterialCascadeSelect';
import MaterialRollDimensionSelect from './MaterialRollDimensionSelect';
import RollNestingPreview from './RollNestingPreview';
import BudgetCuttingPlan from './BudgetCuttingPlan';
import { getMaterialRollDimensions } from '../utils/materialRoll';
import { computeRollMaterialUsage, ROLL_WASTE_FACTOR } from '../utils/rollNesting';
import type { NestingPartInput } from '../utils/rollNesting';
import { getMaterialProductLine } from '../utils/materialSelection';
import SupplierWhatsAppButton from './SupplierWhatsAppButton';
import BudgetNotice from './budget-mobile/BudgetNotice';
import { ServicePriceField, SupplyModeSelect } from './budget-mobile/BudgetSupplyMode';
import BudgetStepNav from './BudgetStepNav';
import BudgetSideSummary from './BudgetSideSummary';
import { useBudgetNotice } from '../hooks/useBudgetNotice';
import {
  clearAutomotiveBudgetDraft,
  loadAutomotiveBudgetDraft,
  saveAutomotiveBudgetDraft,
  type AutomotiveBudgetDraft,
} from '../utils/budgetDraftStorage';
import { useBudgetDraftPersistence } from '../hooks/useBudgetDraftPersistence';

export default function AutomotiveCalculator() {
  const restoredDraft = useRef(loadAutomotiveBudgetDraft());
  const isRestoringDraftRef = useRef(Boolean(restoredDraft.current));

  const [customerName, setCustomerName] = useState(restoredDraft.current?.customerName ?? '');
  const [description, setDescription] = useState(restoredDraft.current?.description ?? '');
  const [selectedMake, setSelectedMake] = useState(restoredDraft.current?.selectedMake ?? '');
  const [selectedModel, setSelectedModel] = useState(restoredDraft.current?.selectedModel ?? '');
  const [selectedYear, setSelectedYear] = useState(restoredDraft.current?.selectedYear ?? '');
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    restoredDraft.current?.selectedVehicleId ?? '',
  );
  const [vehicleQuantity, setVehicleQuantity] = useState(
    Math.max(1, restoredDraft.current?.vehicleQuantity ?? 1),
  );
  const [budgetType, setBudgetType] = useState<'Completo' | 'Parcial'>(
    restoredDraft.current?.budgetType ?? 'Completo',
  );
  const [selectedPieces, setSelectedPieces] = useState<string[]>(
    restoredDraft.current?.selectedPieces ?? [],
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
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [settings, setSettings] = useState<FinancialSettings>({
    hourlyRate: 50,
    profitMarginPercentage: 30,
    taxPercentage: 6,
    fixedCosts: 1500,
  });

  const isAdmin = databaseService.getCachedUser()?.isAdmin ?? false;

  const [materialsLoading, setMaterialsLoading] = useState(true);
  const [materialsLoadError, setMaterialsLoadError] = useState(false);

  useEffect(() => {
    Promise.all([
      databaseService.getVehicles(),
      databaseService.getMaterials(),
      databaseService.getFinancialSettings(),
    ])
      .then(([v, m, s]) => {
        setVehicles(v);
        setMaterials(m);
        setSettings(s);
      })
      .catch(() => setMaterialsLoadError(true))
      .finally(() => setMaterialsLoading(false));
  }, []);

  // Filter options for 3-level select
  const makes = useMemo(() => Array.from(new Set(vehicles.map(v => v.make))), [vehicles]);
  const models = useMemo(() => {
    if (!selectedMake) return [];
    return Array.from(new Set(vehicles.filter(v => v.make === selectedMake).map(v => v.model)));
  }, [selectedMake, vehicles]);
  const years = useMemo(() => {
    if (!selectedMake || !selectedModel) return [];
    return vehicles.filter(v => v.make === selectedMake && v.model === selectedModel).map(v => v.year);
  }, [selectedMake, selectedModel, vehicles]);

  // Sync selectedVehicleId when 3 levels are chosen
  useEffect(() => {
    const vehicle = vehicles.find(v => v.make === selectedMake && v.model === selectedModel && v.year === selectedYear);
    if (vehicle) {
      setSelectedVehicleId(vehicle.id);
    } else {
      setSelectedVehicleId('');
    }
  }, [selectedMake, selectedModel, selectedYear, vehicles]);

  const selectedVehicle = useMemo(() => 
    vehicles.find(v => v.id === selectedVehicleId), 
    [selectedVehicleId, vehicles]
  );

  const isComplete = useMemo(
    () => (selectedVehicle ? isVehicleMeasurementsComplete(selectedVehicle) : false),
    [selectedVehicle],
  );

  const partialPartsList = useMemo(
    () => (selectedVehicle ? getVehiclePartsWithMeasurementStatus(selectedVehicle) : []),
    [selectedVehicle],
  );

  const missingMeasurementParts = useMemo(
    () => (selectedVehicle ? getMissingMeasurementParts(selectedVehicle) : []),
    [selectedVehicle],
  );

  // Ao escolher o veículo, inicia em Completo (Parcial só se o usuário clicar)
  useEffect(() => {
    if (isRestoringDraftRef.current) return;
    if (!selectedVehicleId) {
      setSelectedPieces([]);
      return;
    }
    setBudgetType('Completo');
  }, [selectedVehicleId]);

  // Completo: marca todas as peças do preset
  useEffect(() => {
    if (isRestoringDraftRef.current) return;
    if (budgetType === 'Completo' && selectedVehicle) {
      setSelectedPieces(getVehiclePartsWithMeasurements(selectedVehicle).map((p) => p.id));
    }
  }, [budgetType, selectedVehicle]);

  const handleBudgetType = (type: 'Completo' | 'Parcial') => {
    setBudgetType(type);
    if (type === 'Parcial') {
      setSelectedPieces([]);
    }
  };

  const togglePiece = (id: string) => {
    if (budgetType === 'Completo') return;
    if (!selectedVehicle) return;
    const part = partialPartsList.find((p) => p.id === id);
    if (!part?.hasMeasurement) return;
    setSelectedPieces(prev =>
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
  };

  const selectedMaterial = materials.find(m => m.id === selectedMaterialId);
  const isRecommended = selectedMaterial?.recommendedFor.includes('Automotivo');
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

  // Declarado depois dos efeitos que reagem ao veículo/material: ao restaurar um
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

  const nestingPartsPerVehicle = useMemo((): NestingPartInput[] => {
    if (!selectedVehicle) return [];
    return selectedPieces
      .map((partId) => {
        if (!hasPartMeasurement(selectedVehicle, partId)) return null;
        const part = getPartInfo(partId, selectedVehicle);
        const m = selectedVehicle.partMeasurements[partId]!;
        return {
          id: part.id,
          name: part.name,
          width: m.width,
          length: m.length,
        };
      })
      .filter((p): p is NestingPartInput => p !== null);
  }, [selectedVehicle, selectedPieces]);

  const totals = useMemo(() => {
    const empty = {
      usedLength: 0,
      usedLengthPerVehicle: 0,
      rollAreaM2: 0,
      materialM2: 0,
      rollsNeeded: 1,
      hasRollPricing: false,
      hours: 0,
      cost: 0,
      price: 0,
      suggestedPrice: 0,
      profit: 0,
    };

    if (!selectedVehicle) return empty;

    const pieces = selectedPieces.map((id) => getPartInfo(id, selectedVehicle));
    const totalDifficulty = pieces.reduce((acc, p) => acc + p.difficulty, 0);
    const estimatedHours = totalDifficulty * 0.75 * vehicleQuantity;

    const material = materials.find(m => m.id === activeMaterialId);
    const pricePerM2 = material ? customPricePerM2 ?? (material.pricePerM2 || 0) : 0;

    let usedLength = 0;
    let rollAreaM2 = 0;
    let materialM2 = 0;
    let rollsNeeded = 1;
    let hasRollPricing = false;

    if (rollDimensions && nestingPartsPerVehicle.length > 0) {
      const usage = computeRollMaterialUsage(
        nestingPartsPerVehicle,
        rollDimensions.width,
        rollDimensions.length,
        { vehicleQuantity },
      );
      usedLength = usage.usedLength;
      rollAreaM2 = usage.rollAreaM2;
      materialM2 = usage.materialM2;
      // Rolos reais do encaixe: a soma dos metros não diz quantos rolos são precisos.
      rollsNeeded = usage.rollsNeeded;
      hasRollPricing = true;
    }

    const usedLengthPerVehicle =
      vehicleQuantity > 0 ? usedLength / vehicleQuantity : 0;

    const materialCost = materialM2 * pricePerM2;
    const laborCost = estimatedHours * settings.hourlyRate;

    const baseCost = materialCost + laborCost;
    const suggestedPrice = baseCost * (1 + (settings.profitMarginPercentage / 100)) * (1 + (settings.taxPercentage / 100));
    const totalPrice = customTotalPrice ?? suggestedPrice;
    const profit = totalPrice - baseCost - (totalPrice * (settings.taxPercentage / 100));

    return {
      usedLength,
      usedLengthPerVehicle,
      rollAreaM2,
      materialM2,
      rollsNeeded,
      hasRollPricing,
      hours: estimatedHours,
      cost: baseCost,
      price: totalPrice,
      suggestedPrice,
      profit,
    };
  }, [
    selectedVehicle,
    selectedPieces,
    vehicleQuantity,
    nestingPartsPerVehicle,
    rollDimensions,
    activeMaterialId,
    customPricePerM2,
    customTotalPrice,
    materials,
    settings,
  ]);

  const getItemValidationMessage = useCallback((): string | null => {
    if (!selectedVehicleId) return 'Selecione fabricante, modelo e ano do veículo.';
    if (selectedPieces.length === 0) return 'Selecione ao menos uma peça para o orçamento.';
    if (includeMaterial && !selectedMaterialId) {
      return 'Selecione o material ou marque "Só serviço" antes de salvar ou gerar o PDF.';
    }
    return null;
  }, [selectedVehicleId, selectedPieces.length, includeMaterial, selectedMaterialId]);

  const editorEmpty = !selectedVehicleId && !selectedMaterialId;

  /** O veículo em edição como item do orçamento (só quando está completo). */
  const currentLineItem = useMemo((): BudgetLineItem | null => {
    if (getItemValidationMessage() || !selectedVehicle) return null;
    return {
      id: 'current',
      label: `${selectedVehicle.make} ${selectedVehicle.model} (${selectedVehicle.year})`,
      vehicleId: selectedVehicleId,
      vehicleQuantity: vehicleQuantity > 1 ? vehicleQuantity : undefined,
      items: selectedPieces.map((p) => ({ partId: p, quantity: 1 })),
      materialId: activeMaterialId,
      customPricePerM2: (activeMaterialId && customPricePerM2) || undefined,
      rollsNeeded: totals.rollsNeeded > 1 ? totals.rollsNeeded : undefined,
      totalHours: totals.hours,
      totalMaterialMeters: totals.usedLength,
      totalMaterialM2: totals.materialM2,
      totalCost: totals.cost,
      totalPrice: totals.price,
      profit: totals.profit,
      editor: {
        selectedMake,
        selectedModel,
        selectedYear,
        selectedVehicleId,
        vehicleQuantity,
        budgetType,
        selectedPieces,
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
    selectedVehicle,
    selectedVehicleId,
    vehicleQuantity,
    selectedPieces,
    selectedMaterialId,
    activeMaterialId,
    includeMaterial,
    customPricePerM2,
    customTotalPrice,
    totals,
    selectedMake,
    selectedModel,
    selectedYear,
    budgetType,
    selectedRollWidth,
    selectedRollLength,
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
          type: 'Automotivo',
          paymentTerms: hasPaymentTerms(effectivePaymentTerms) ? effectivePaymentTerms : undefined,
        },
        allLineItems,
      ),
    [customerName, description, allLineItems, effectivePaymentTerms],
  );

  const resetItemEditor = () => {
    setSelectedMake('');
    setSelectedModel('');
    setSelectedYear('');
    setSelectedVehicleId('');
    setVehicleQuantity(1);
    setBudgetType('Completo');
    setSelectedPieces([]);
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
        selectedVehicleId,
        vehicleQuantity,
        budgetType,
        selectedPieces: [...selectedPieces].sort(),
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
      selectedVehicleId,
      vehicleQuantity,
      budgetType,
      selectedPieces,
      selectedMaterialId,
      includeMaterial,
      customPricePerM2,
      customTotalPrice,
      selectedRollWidth,
      selectedRollLength,
    ],
  );

  const isBudgetSaved = savedSnapshot === budgetSnapshot;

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
          if (!selectedVehicleId) return 'Selecione fabricante, modelo e ano do veículo.';
          return null;
        case 1:
          if (selectedPieces.length === 0) {
            return budgetType === 'Parcial'
              ? 'Selecione ao menos uma peça para incluir no orçamento.'
              : 'Nenhuma peça com medida disponível para este veículo.';
          }
          return null;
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
      selectedVehicleId,
      selectedPieces.length,
      budgetType,
      includeMaterial,
      selectedMaterialId,
      getExportValidationMessage,
      lineItems.length,
      editorEmpty,
    ],
  );

  const handleSave = async (): Promise<boolean> => {
    const validationError = getExportValidationMessage();
    if (validationError) {
      showNotice(validationError, 'warning');
      return false;
    }
    await databaseService.saveBudget(currentBudget);
    clearAutomotiveBudgetDraft();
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
      showNotice(itemError ?? 'Complete o veículo antes de adicionar.', 'warning');
      return;
    }
    setLineItems((prev) => [...prev, { ...currentLineItem, id: generateId() }]);
    resetItemEditor();
    wizard.goToStep(0);
    showNotice('Veículo adicionado ao orçamento. Monte o próximo.', 'success');
  };

  const handleEditItem = (id: string) => {
    const item = lineItems.find((i) => i.id === id);
    const editor = item?.editor as Partial<AutomotiveBudgetDraft> | undefined;
    if (!item || !editor) return;
    setLineItems((prev) => {
      const rest = prev.filter((i) => i.id !== id);
      return currentLineItem ? [...rest, { ...currentLineItem, id: generateId() }] : rest;
    });
    isRestoringDraftRef.current = true;
    setSelectedMake(editor.selectedMake ?? '');
    setSelectedModel(editor.selectedModel ?? '');
    setSelectedYear(editor.selectedYear ?? '');
    setSelectedVehicleId(editor.selectedVehicleId ?? '');
    setVehicleQuantity(Math.max(1, editor.vehicleQuantity ?? 1));
    setBudgetType(editor.budgetType ?? 'Completo');
    setSelectedPieces(editor.selectedPieces ?? []);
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
    return [
      {
        id: 'cliente',
        shortLabel: 'Cliente',
        complete: Boolean(customerName.trim() && (selectedVehicleId || onlySavedItems)),
      },
      {
        id: 'pecas',
        shortLabel: 'Peças',
        complete: selectedPieces.length > 0 || onlySavedItems,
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
    selectedVehicleId,
    selectedPieces.length,
    includeMaterial,
    selectedMaterialId,
    canExportBudget,
    lineItems.length,
    editorEmpty,
  ]);

  const wizard = useBudgetWizard(flowSteps, restoredDraft.current?.activeStep ?? 0);

  const materialContext = useMemo(() => ({ mode: 'automotive' as const }), []);

  const tryGoNext = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const validationError = getStepValidationMessage(wizard.activeStep);
    if (validationError) {
      showNotice(validationError, 'warning');
      return;
    }
    wizard.goNext();
    // Dependências pelos campos estáveis, não pelo objeto `wizard` (novo a cada render):
    // com `wizard`, a barra inferior (wizardNavBar) mudava a cada render e o
    // MobileBottomExtras entrava em loop de setState.
  }, [getStepValidationMessage, wizard.activeStep, wizard.goNext, showNotice]);

  const tryGoToStep = useCallback(
    (index: number) => {
      if (index === wizard.activeStep) return;

      if (index < wizard.activeStep) {
        wizard.goToStep(index);
        return;
      }

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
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
      selectedMake,
      selectedModel,
      selectedYear,
      selectedVehicleId,
      vehicleQuantity,
      budgetType,
      selectedPieces,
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
          selectedVehicleId ||
          selectedMaterialId ||
          selectedPieces.length > 0 ||
          lineItems.length > 0,
      ),
    saveAutomotiveBudgetDraft,
    clearAutomotiveBudgetDraft,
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
  const wastePercent = Math.round((ROLL_WASTE_FACTOR - 1) * 100);

  const currentValueLabel =
    lineItems.length > 0 ? 'Valor deste veículo' : includeMaterial ? 'Total sugerido' : 'Valor do serviço';

  const sideSummaryRows = [
    { label: 'Cliente', value: customerName.trim() || '—' },
    {
      label: 'Veículo',
      value: selectedVehicle
        ? `${selectedVehicle.make} ${selectedVehicle.model}${vehicleQuantity > 1 ? ` · ${vehicleQuantity}×` : ''}`
        : '—',
    },
    {
      label: 'Peças',
      value: selectedPieces.length > 0 ? `${selectedPieces.length} · ${budgetType.toLowerCase()}` : '—',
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
        <PageHeader title="Automotivo" />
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
          {/* Etapa 1 — cliente e veículo */}
          <Card className={wizard.stepPanelClass(0)}>
            <StepCardHeader
              step={1}
              title="Cliente e veículo"
            />
            <CardBody className="space-y-5 p-4 sm:p-5">
              <Field label="Cliente" htmlFor="auto-customer">
                <div className="relative">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    id="auto-customer"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nome do cliente"
                    autoComplete="off"
                    className={cn(inputClass, 'pl-9')}
                  />
                </div>
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="Fabricante" htmlFor="auto-make">
                  <Select
                    id="auto-make"
                    value={selectedMake}
                    title={selectedMake || undefined}
                    onChange={(e) => {
                      setSelectedMake(e.target.value);
                      setSelectedModel('');
                      setSelectedYear('');
                    }}
                  >
                    <option value="">Selecione…</option>
                    {makes.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Modelo" htmlFor="auto-model">
                  <Select
                    id="auto-model"
                    value={selectedModel}
                    title={selectedModel || undefined}
                    disabled={!selectedMake}
                    onChange={(e) => {
                      setSelectedModel(e.target.value);
                      setSelectedYear('');
                    }}
                  >
                    <option value="">{selectedMake ? 'Selecione…' : 'Escolha o fabricante'}</option>
                    {models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Ano" htmlFor="auto-year">
                  <Select
                    id="auto-year"
                    value={selectedYear}
                    title={selectedYear || undefined}
                    disabled={!selectedModel}
                    onChange={(e) => setSelectedYear(e.target.value)}
                  >
                    <option value="">{selectedModel ? 'Selecione…' : 'Escolha o modelo'}</option>
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              {selectedVehicleId && (
                <div className="grid grid-cols-1 gap-5 border-t border-slate-800/80 pt-5 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="min-w-0">
                    <p className={labelClass} id="auto-budget-type-label">
                      Tipo de orçamento
                    </p>
                    <div
                      role="radiogroup"
                      aria-labelledby="auto-budget-type-label"
                      className="grid grid-cols-2 gap-2"
                    >
                      <BudgetTypeOption
                        selected={budgetType === 'Completo'}
                        onSelect={() => handleBudgetType('Completo')}
                        icon={<Car />}
                        title="Completo"
                        description={
                          budgetType === 'Completo'
                            ? `${selectedPieces.length} ${selectedPieces.length === 1 ? 'peça' : 'peças'} com medida`
                            : 'Todas as peças com medida'
                        }
                      />
                      <BudgetTypeOption
                        selected={budgetType === 'Parcial'}
                        onSelect={() => handleBudgetType('Parcial')}
                        icon={<ListChecks />}
                        title="Parcial"
                        description="Escolha as peças"
                      />
                    </div>
                    {!isComplete && (
                      <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-300/90">
                        <Info size={14} className="mt-px shrink-0" />
                        Algumas medidas deste veículo estão incompletas no cadastro.
                      </p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="auto-vehicle-qty">Quantidade de veículos</Label>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="icon"
                        onClick={() => setVehicleQuantity((current) => Math.max(1, current - 1))}
                        disabled={vehicleQuantity <= 1}
                        aria-label="Diminuir quantidade"
                        className="shrink-0 max-lg:size-11"
                      >
                        <Minus />
                      </Button>
                      <input
                        id="auto-vehicle-qty"
                        type="number"
                        min={1}
                        max={999}
                        value={vehicleQuantity}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          if (!Number.isFinite(parsed)) {
                            setVehicleQuantity(1);
                            return;
                          }
                          setVehicleQuantity(Math.max(1, Math.min(999, parsed)));
                        }}
                        className={cn(
                          inputClass,
                          'w-full min-w-0 text-center font-medium tabular-nums sm:w-20 max-lg:h-11',
                          '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
                        )}
                        aria-label="Quantidade de veículos"
                      />
                      <Button
                        variant="secondary"
                        size="icon"
                        onClick={() => setVehicleQuantity((current) => Math.min(999, current + 1))}
                        disabled={vehicleQuantity >= 999}
                        aria-label="Aumentar quantidade"
                        className="shrink-0 max-lg:size-11"
                      >
                        <Plus />
                      </Button>
                    </div>
                    <p className={cn(hintClass, 'sm:max-w-52')}>
                      Repete o mesmo modelo e as mesmas peças (ex.: frota com 20 unidades).
                    </p>
                  </div>
                </div>
              )}

              <Field label="Observações (opcional)" htmlFor="auto-description">
                <Textarea
                  id="auto-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalhes do serviço, condições combinadas, observações para o cliente…"
                  rows={4}
                />
              </Field>
            </CardBody>
          </Card>

          {/* Etapa 2 — peças */}
          <Card className={wizard.stepPanelClass(1)}>
            <StepCardHeader
              step={2}
              title="Peças do orçamento"
              actions={
                budgetType === 'Parcial' && selectedVehicle && partialPartsList.length > 0 ? (
                  <Badge tone={selectedPieces.length > 0 ? 'brand' : 'neutral'} className="tabular-nums">
                    {selectedPieces.length} {selectedPieces.length === 1 ? 'selecionada' : 'selecionadas'}
                  </Badge>
                ) : undefined
              }
            />
            <CardBody className="space-y-4 p-4 sm:p-5">
              {budgetType === 'Parcial' && selectedVehicle && (
                <>
                  {missingMeasurementParts.length > 0 && (
                    <Alert
                      tone="warning"
                      title={`${missingMeasurementParts.length} ${
                        missingMeasurementParts.length > 1 ? 'peças' : 'peça'
                      } sem medida neste veículo`}
                    >
                      <p>
                        {isAdmin
                          ? 'Cadastre na base de veículos ou importe a planilha para incluir no orçamento.'
                          : 'Estas peças não podem ser incluídas no orçamento para este veículo.'}
                      </p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {missingMeasurementParts.map((part) => (
                          <li key={part.id}>
                            <Badge tone="warning">{part.name}</Badge>
                          </li>
                        ))}
                      </ul>
                    </Alert>
                  )}

                  {partialPartsList.length === 0 ? (
                    <Alert tone="warning">
                      {isAdmin
                        ? 'Este veículo ainda não tem peças cadastradas. Adicione na base de veículos antes de montar o orçamento.'
                        : 'Este veículo ainda não tem peças com medida cadastradas.'}
                    </Alert>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                      {partialPartsList.map((part) => {
                        const isSelected = selectedPieces.includes(part.id);
                        const canSelect = part.hasMeasurement;
                        return (
                          <button
                            key={part.id}
                            type="button"
                            role="checkbox"
                            aria-checked={isSelected}
                            disabled={!canSelect}
                            onClick={() => togglePiece(part.id)}
                            className={cn(
                              'flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors',
                              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
                              !canSelect && 'cursor-not-allowed border-slate-800 bg-slate-950/30 text-slate-500',
                              canSelect && isSelected && 'border-brand-500/50 bg-brand-500/10 text-white',
                              canSelect &&
                                !isSelected &&
                                'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:bg-slate-800/40',
                            )}
                          >
                            <span
                              className={cn(
                                'grid size-[18px] shrink-0 place-items-center rounded border',
                                isSelected && canSelect
                                  ? 'border-brand-500 bg-brand-600 text-white'
                                  : 'border-slate-600 bg-slate-950',
                                !canSelect && 'border-slate-700 opacity-60',
                              )}
                              aria-hidden
                            >
                              {isSelected && canSelect && <Check size={12} strokeWidth={3} />}
                            </span>
                            <span className="min-w-0 flex-1 leading-snug">{part.name}</span>
                            {!canSelect && <span className="shrink-0 text-xs text-amber-400/90">Sem medida</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {budgetType === 'Completo' && selectedVehicle && (
                <>
                  <div className="flex items-start gap-3 rounded-lg border border-brand-500/25 bg-brand-500/[0.06] px-4 py-3">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white">Orçamento completo</p>
                      <p className="mt-0.5 text-sm text-slate-400">
                        {selectedPieces.length} {selectedPieces.length === 1 ? 'peça' : 'peças'} com medida
                        incluídas automaticamente.
                      </p>
                    </div>
                    <Button variant="link" size="sm" onClick={() => handleBudgetType('Parcial')} className="shrink-0">
                      Escolher as peças
                    </Button>
                  </div>
                  {selectedPieces.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                      {selectedPieces.map((id) => (
                        <li key={id}>
                          <Badge>{getPartInfo(id, selectedVehicle).name}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}

              {!selectedVehicleId && (
                <p className="text-sm text-slate-500">Volte à etapa anterior e selecione um veículo.</p>
              )}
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
                id="auto-service-price"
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
              id="auto-price-m2"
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
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-white">{selectedMaterial.name}</p>
                    <Badge tone={isRecommended ? 'success' : 'warning'} dot>
                      {isRecommended ? 'Recomendado' : 'Não indicado'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {selectedMaterial.brand} · {selectedMaterial.line}
                  </p>
                  {!isRecommended && (
                    <p className="mt-1.5 text-xs text-amber-300/90">
                      No catálogo, este material não está indicado para automotivo.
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
                    {customTotalPrice !== null && !isEditingTotal && <Badge tone="brand">Valor ajustado</Badge>}
                  </div>
                  {isEditingTotal ? (
                    <input
                      type="number"
                      autoFocus
                      aria-label="Valor do veículo"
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
                  {!includeMaterial && <SummaryRow label="Material" value="Não incluso (só serviço)" />}
                  {vehicleQuantity > 1 && (
                    <SummaryRow label="Quantidade de veículos" value={`${vehicleQuantity}×`} />
                  )}
                  {totals.hasRollPricing && (
                    <>
                      {vehicleQuantity > 1 && (
                        <SummaryRow
                          label="Comprimento por veículo"
                          value={`${formatNumber(totals.usedLengthPerVehicle, 2)} m`}
                        />
                      )}
                      <SummaryRow
                        label={vehicleQuantity > 1 ? 'Comprimento total no rolo' : 'Comprimento usado no rolo'}
                        value={`${formatNumber(totals.usedLength, 2)} m`}
                      />
                      {totals.rollsNeeded > 1 && (
                        <SummaryRow
                          label="Rolos necessários"
                          value={<Badge tone="warning">{totals.rollsNeeded} rolos</Badge>}
                        />
                      )}
                      <SummaryRow label="Área usada no rolo" value={`${formatNumber(totals.rollAreaM2, 2)} m²`} />
                      <SummaryRow
                        label={`Material cobrado (usado + ${wastePercent}%)`}
                        value={`${formatNumber(totals.materialM2, 2)} m²`}
                        strong
                      />
                    </>
                  )}
                  <SummaryRow label="Mão de obra estimada" value={`${formatNumber(totals.hours, 1)} h`} strong />
                </dl>
                {!totals.hasRollPricing && activeMaterialId && nestingPartsPerVehicle.length > 0 && (
                  <Alert tone="warning" className="mt-3">
                    Cadastre largura e comprimento do rolo no material para calcular o consumo (usado + {wastePercent}%).
                  </Alert>
                )}
              </div>

              {!isRecommended && activeMaterialId && (
                <Alert tone="warning">
                  Este material não tem recomendação de fábrica para uso automotivo.
                </Alert>
              )}

              <BudgetLineItemsPanel
                lineItems={lineItems}
                currentItem={currentLineItem}
                materials={materials}
                accent="indigo"
                itemNoun="veículo"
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
                    projectLabel:
                      selectedVehicle
                        ? `${selectedVehicle.make} ${selectedVehicle.model} ${selectedVehicle.year}${vehicleQuantity > 1 ? ` (${vehicleQuantity} un.)` : ''}`
                        : 'Veículo',
                    brand: activeMaterial.brand,
                    line: getMaterialProductLine(activeMaterial),
                    areaM2: totals.materialM2,
                    totalPrice: totals.price,
                    budgetType: 'Automotivo',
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

          {selectedVehicleId && activeMaterialId && nestingPartsPerVehicle.length > 0 && (
            <div className={wizard.stepPanelClass(3)}>
              {rollDimensions ? (
                <RollNestingPreview
                  accent="indigo"
                  rollWidth={rollDimensions.width}
                  rollLength={rollDimensions.length}
                  parts={nestingPartsPerVehicle}
                  vehicleQuantity={vehicleQuantity}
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
              <BudgetCuttingPlan lineItems={allLineItems} materials={materials} vehicles={vehicles} accent="indigo" />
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
              : `${completeItemsCount} ${completeItemsCount === 1 ? 'veículo' : 'veículos'} no orçamento`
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

/** Opção do tipo de orçamento (Completo/Parcial), com aparência de rádio em cartão. */
function BudgetTypeOption({
  selected,
  onSelect,
  icon,
  title,
  description,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-11 items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
        selected
          ? 'border-brand-500/60 bg-brand-500/10 ring-1 ring-inset ring-brand-500/30'
          : 'border-slate-700/80 bg-slate-950/60 hover:border-slate-600 hover:bg-slate-800/40',
      )}
    >
      <span className={cn('mt-0.5 shrink-0 [&_svg]:size-4', selected ? 'text-brand-400' : 'text-slate-500')}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className={cn('block text-sm font-medium', selected ? 'text-white' : 'text-slate-300')}>{title}</span>
        <span className="block text-xs text-slate-500 leading-snug">{description}</span>
      </span>
    </button>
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
