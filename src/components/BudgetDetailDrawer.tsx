import { useEffect, useRef, type ReactNode } from 'react';
import {
  X,
  ArrowLeft,
  Building2,
  ChevronDown,
  Eye,
  ChevronLeft,
  ChevronRight,
  Car,
  Home,
  Trash2,
  Package,
  Clock,
  Ruler,
  Layers,
  User,
  Calendar,
  Hash,
  CreditCard,
  Wrench,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Budget, Material, Vehicle } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import GeneratePdfButton from './GeneratePdfButton';
import SupplierWhatsAppButton from './SupplierWhatsAppButton';
import { getMaterialProductLine } from '../utils/materialSelection';
import { getBudgetPieceNames } from '../utils/vehiclePartsUtils';
import { getBudgetLineItems } from '../utils/budgetLineItems';
import { Badge, Button, SectionLabel, budgetStatusTone, inputClass, labelClass, toneClasses } from './ui';
import { formatPaymentMethods, hasPaymentTerms } from '../constants/paymentMethods';

interface BudgetDetailDrawerProps {
  budget: Budget | null;
  materials: Material[];
  vehicles?: Vehicle[];
  open: boolean;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  hasPrevious: boolean;
  hasNext: boolean;
  currentIndex: number;
  totalCount: number;
  onStatusChange: (status: Budget['status']) => void;
  onDelete: () => void;
  onGeneratePDF: () => void | Promise<void>;
  /** Modo somente leitura (painel admin — orçamento de outro usuário) */
  readOnly?: boolean;
  officeLabel?: string;
}

function formatBudgetRef(id: string): string {
  const clean = id.replace(/-/g, '').toUpperCase();
  return clean.length > 8 ? clean.slice(-8) : clean;
}

export default function BudgetDetailDrawer({
  budget,
  materials,
  vehicles = [],
  open,
  onClose,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
  currentIndex,
  totalCount,
  onStatusChange,
  onDelete,
  onGeneratePDF,
  readOnly = false,
  officeLabel,
}: BudgetDetailDrawerProps) {
  const lineItems = budget ? getBudgetLineItems(budget) : [];
  const multi = lineItems.length > 1;
  const material =
    budget && !multi ? materials.find((m) => m.id === budget.materialId) : null;
  const vehicle = budget ? vehicles.find((v) => v.id === budget.vehicleId) : undefined;
  const pieceNames =
    budget && !multi && budget.type === 'Automotivo' ? getBudgetPieceNames(budget, vehicle) : [];
  const projectLabel =
    budget?.vehicleModel || budget?.applianceModel || 'Projeto personalizado';
  const vehicleQty = Math.max(1, budget?.vehicleQuantity ?? 1);
  // Metros de materiais diferentes (e larguras de rolo diferentes) não se somam.
  const metersByMaterial = Array.from(
    lineItems
      .reduce((acc, item) => {
        if (!item.materialId) return acc; // item só de serviço
        acc.set(item.materialId, (acc.get(item.materialId) ?? 0) + (Number(item.totalMaterialMeters) || 0));
        return acc;
      }, new Map<string, number>())
      .entries(),
  );
  const displayProjectLabel =
    !multi && budget?.type === 'Automotivo' && vehicleQty > 1
      ? `${projectLabel} · ${vehicleQty} veículos`
      : projectLabel;

  const statusTone = budget ? budgetStatusTone(budget.status) : 'neutral';
  const profitClass =
    budget && budget.profit > 0
      ? 'text-emerald-400'
      : budget && budget.profit < 0
        ? 'text-red-400'
        : 'text-slate-300';

  const asideRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Fecha com Esc — mas não quando outro modal (ex.: confirmação) está aberto por cima,
  // nem quando o Esc já foi tratado por um campo/atalho.
  const isVisible = open && !!budget;
  useEffect(() => {
    if (!isVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
      const otherModalOpen = Array.from(
        document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'),
      ).some((el) => el !== asideRef.current && !asideRef.current?.contains(el));
      if (otherModalOpen) return;
      onCloseRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isVisible]);

  return (
    <AnimatePresence>
      {open && budget && (
        <>
          <motion.button
            type="button"
            aria-label="Fechar detalhes"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="scrim fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm"
          />

          <motion.aside
            ref={asideRef}
            role="dialog"
            aria-modal="true"
            aria-label="Detalhes do orçamento"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed inset-y-0 right-0 z-50 w-full sm:max-w-md bg-slate-900 sm:border-l border-slate-800 shadow-(--shadow-pop) flex flex-col"
          >
            {/* Cabeçalho */}
            <div className="shrink-0 border-b border-slate-800">
              <div className="flex items-center justify-between gap-2 px-3 sm:px-4 h-14 border-b border-slate-800/80">
                <Button variant="ghost" size="sm" icon={<ArrowLeft />} onClick={onClose} className="h-10 sm:h-8">
                  Voltar à lista
                </Button>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-slate-500 tabular-nums mr-1.5">
                    {currentIndex + 1} de {totalCount}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={!hasPrevious}
                    onClick={onPrevious}
                    aria-label="Orçamento anterior"
                    className="max-sm:size-10"
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={!hasNext}
                    onClick={onNext}
                    aria-label="Próximo orçamento"
                    className="max-sm:size-10"
                  >
                    <ChevronRight />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={onClose}
                    aria-label="Fechar"
                    className="max-sm:size-10 ml-1"
                  >
                    <X />
                  </Button>
                </div>
              </div>

              <div className="px-5 pt-4 pb-5 space-y-1">
                <p className="text-xs text-slate-500">
                  Orçamento <span className="font-mono text-slate-400">#{formatBudgetRef(budget.id)}</span>
                </p>
                <h3 className="text-lg font-semibold text-white leading-snug break-words">{budget.customerName}</h3>
                <p className="text-sm text-slate-400 break-words">{displayProjectLabel}</p>
                {officeLabel && (
                  <div className="pt-1.5">
                    <Badge icon={<Building2 />}>{officeLabel}</Badge>
                  </div>
                )}
              </div>
            </div>

            {/* Conteúdo */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Valor e status */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 space-y-4">
                <div>
                  <p className="text-sm text-slate-400">Valor total</p>
                  <p className="mt-1 text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {formatCurrency(budget.totalPrice)}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    Lucro estimado{' '}
                    <span className={cn('font-medium tabular-nums', profitClass)}>{formatCurrency(budget.profit)}</span>
                  </p>
                </div>

                <div>
                  <p className={labelClass} id="budget-status-label">
                    Status
                  </p>
                  {readOnly ? (
                    <Badge tone={statusTone} dot size="md">
                      {budget.status}
                    </Badge>
                  ) : (
                    <div className="relative">
                      <span
                        className={cn(
                          'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-2 rounded-full',
                          toneClasses[statusTone].dot,
                        )}
                      />
                      <select
                        value={budget.status}
                        aria-labelledby="budget-status-label"
                        onChange={(e) => onStatusChange(e.target.value as Budget['status'])}
                        className={cn(inputClass, 'appearance-none pl-8 pr-9 cursor-pointer font-medium')}
                      >
                        <option value="Proposta aguardando aceite">Proposta aguardando aceite</option>
                        <option value="Pendente">Pendente</option>
                        <option value="Aprovado">Aprovado</option>
                        <option value="Finalizado">Finalizado</option>
                        <option value="Cancelado">Cancelado</option>
                      </select>
                      <ChevronDown
                        size={16}
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                    </div>
                  )}
                </div>
              </section>

              {/* Dados */}
              <section>
                <SectionLabel>Dados do orçamento</SectionLabel>
                <dl className="rounded-xl border border-slate-800 divide-y divide-slate-800/80">
                  <DetailRow icon={<Calendar />} label="Data">
                    {new Date(budget.date).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </DetailRow>
                  <DetailRow icon={<User />} label="Cliente">
                    {budget.customerName}
                  </DetailRow>
                  <DetailRow
                    icon={budget.type === 'Automotivo' ? <Car /> : <Home />}
                    label={budget.type === 'Automotivo' ? 'Veículo' : 'Projeto'}
                  >
                    {displayProjectLabel}
                  </DetailRow>
                  {!multi && budget.type === 'Automotivo' && vehicleQty > 1 && (
                    <DetailRow icon={<Car />} label="Quantidade">
                      {vehicleQty} veículos idênticos
                    </DetailRow>
                  )}
                  <DetailRow icon={<Hash />} label="Tipo">
                    {budget.subType ? `${budget.type} · ${budget.subType}` : budget.type}
                  </DetailRow>
                </dl>
              </section>

              {budget.description?.trim() && (
                <section>
                  <SectionLabel>Descrição e observações</SectionLabel>
                  <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/40 border border-slate-800 rounded-xl px-4 py-3 whitespace-pre-wrap break-words">
                    {budget.description}
                  </p>
                </section>
              )}

              {material && (
                <section>
                  <SectionLabel>Material</SectionLabel>
                  <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                    <span className="grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-slate-300 [&_svg]:size-4">
                      <Package />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-white">{material.name}</p>
                      <p className="text-sm text-slate-400">
                        {material.brand} · {material.type} · Linha {material.line}
                      </p>
                      <p className="text-sm text-slate-400">{material.colorTexture}</p>
                      {budget.customPricePerM2 != null && (
                        <div className="pt-1.5">
                          <Badge tone="warning">
                            Preço customizado: {formatCurrency(budget.customPricePerM2)}/m²
                          </Badge>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {!multi && !budget.materialId && (
                <section>
                  <SectionLabel>Material</SectionLabel>
                  <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                    <span className="grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-slate-300 [&_svg]:size-4">
                      <Wrench />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-white">Só serviço</p>
                      <p className="text-sm text-slate-400">Material não incluso neste orçamento.</p>
                    </div>
                  </div>
                </section>
              )}

              {multi && (
                <section>
                  <SectionLabel>Itens ({lineItems.length})</SectionLabel>
                  <ul className="rounded-xl border border-slate-800 divide-y divide-slate-800/80">
                    {lineItems.map((item, index) => {
                      const itemMaterial = materials.find((m) => m.id === item.materialId);
                      return (
                        <li key={item.id} className="px-4 py-3 space-y-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-medium text-white min-w-0 break-words">
                              <span className="text-slate-500 tabular-nums mr-1.5">{index + 1}.</span>
                              {item.label}
                              {(item.vehicleQuantity ?? 1) > 1 && (
                                <span className="text-slate-400 font-normal">
                                  {' '}
                                  · {item.vehicleQuantity} veículos
                                </span>
                              )}
                            </p>
                            <p className="text-sm font-semibold text-white tabular-nums shrink-0">
                              {formatCurrency(item.totalPrice)}
                            </p>
                          </div>
                          <p className="text-xs text-slate-400 break-words">
                            {!item.materialId
                              ? 'Só serviço (sem material)'
                              : itemMaterial
                                ? `${itemMaterial.brand} · ${itemMaterial.line} · ${itemMaterial.colorTexture}`
                                : 'Material não encontrado no catálogo'}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {item.totalMaterialM2.toFixed(2)} m² · {item.totalHours.toFixed(1)} h ·{' '}
                            {item.items.length} peça{item.items.length !== 1 ? 's' : ''}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {pieceNames.length > 0 && (
                <section>
                  <SectionLabel>Peças ({pieceNames.length})</SectionLabel>
                  <ul className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 space-y-1.5 max-h-44 overflow-y-auto">
                    {pieceNames.map((name) => (
                      <li key={name} className="text-sm text-slate-300 flex items-center gap-2.5">
                        <span className="size-1 rounded-full bg-slate-500 shrink-0" />
                        {name}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {metersByMaterial.length > 1 && (
                <section>
                  <SectionLabel>Consumo linear por material</SectionLabel>
                  <ul className="rounded-xl border border-slate-800 divide-y divide-slate-800/80">
                    {metersByMaterial.map(([materialId, meters]) => {
                      const m = materials.find((entry) => entry.id === materialId);
                      return (
                        <li key={materialId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                          <span className="text-slate-300 truncate">
                            {m ? `${m.brand} · ${m.line} · ${m.colorTexture}` : 'Material não encontrado'}
                          </span>
                          <span className="text-white tabular-nums shrink-0">{meters.toFixed(2)} m</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              <section>
                <SectionLabel>Consumo e custos</SectionLabel>
                <div className="grid grid-cols-2 gap-3">
                  {metersByMaterial.length <= 1 && (
                    <MetricCard
                      icon={<Ruler />}
                      label="Consumo linear"
                      value={`${budget.totalMaterialMeters.toFixed(2)} m`}
                    />
                  )}
                  <MetricCard
                    icon={<Layers />}
                    label="Área"
                    value={
                      budget.totalMaterialM2
                        ? `${budget.totalMaterialM2.toFixed(2)} m²`
                        : '—'
                    }
                  />
                  <MetricCard
                    icon={<Clock />}
                    label="Mão de obra"
                    value={`${budget.totalHours.toFixed(1)} h`}
                  />
                  <MetricCard
                    icon={<Package />}
                    label="Custo base"
                    value={formatCurrency(budget.totalCost)}
                  />
                </div>
              </section>

              {hasPaymentTerms(budget.paymentTerms) && (
                <section>
                  <SectionLabel>Condições de pagamento</SectionLabel>
                  <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm text-slate-300">
                    <CreditCard size={16} className="text-slate-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      {budget.paymentTerms.methods.length > 0 && (
                        <p>{formatPaymentMethods(budget.paymentTerms, budget.totalPrice)}</p>
                      )}
                      {budget.paymentTerms.notes.trim() && (
                        <p className="text-slate-400 whitespace-pre-line break-words">
                          {budget.paymentTerms.notes.trim()}
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              )}
            </div>

            {/* Ações */}
            {!readOnly && (
              <div className="shrink-0 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-800 bg-slate-900 space-y-2">
                <GeneratePdfButton
                  onGenerate={async () => {
                    await onGeneratePDF();
                  }}
                  label="Gerar PDF do orçamento"
                  size="sm"
                />
                {material && (
                  <SupplierWhatsAppButton
                    brand={material.brand}
                    line={getMaterialProductLine(material)}
                    messageContext={{
                      customerName: budget.customerName,
                      projectLabel: displayProjectLabel,
                      brand: material.brand,
                      line: getMaterialProductLine(material),
                      areaM2: budget.totalMaterialM2,
                      totalPrice: budget.totalPrice,
                      budgetType: budget.type,
                    }}
                  />
                )}
                <Button
                  variant="ghost"
                  icon={<Trash2 />}
                  onClick={onDelete}
                  fullWidth
                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                >
                  Excluir orçamento
                </Button>
              </div>
            )}
            {readOnly && (
              <div className="shrink-0 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-800">
                <p className="flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Eye size={14} />
                  Visualização administrativa, somente leitura
                </p>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span className="mt-0.5 text-slate-500 shrink-0 [&_svg]:size-4" aria-hidden>
        {icon}
      </span>
      <dt className="w-24 shrink-0 text-sm text-slate-400">{label}</dt>
      <dd className="min-w-0 flex-1 text-sm text-white break-words">{children}</dd>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3.5">
      <div className="flex items-center gap-1.5 text-slate-400 [&_svg]:size-3.5">
        {icon}
        <p className="text-xs">{label}</p>
      </div>
      <p className="mt-1.5 text-base font-semibold text-white tabular-nums">{value}</p>
    </div>
  );
}
