import { useState, useEffect, useMemo, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Search,
  Trash2,
  ChevronRight,
  ChevronDown,
  Car,
  Clock,
  Home,
  FileText,
  Calculator,
  LayoutList,
  ThumbsUp,
  X,
  XCircle,
} from 'lucide-react';
import { databaseService } from '../services/databaseService';
import { sortBudgetsByDateDesc } from '../utils/budgetSort';
import { pdfService } from '../services/pdfService';
import { Budget, Material, Vehicle } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import BudgetDetailDrawer from './BudgetDetailDrawer';
import { useCalculatorMode } from '../contexts/CalculatorModeContext';
import { ROUTES } from '../routes/paths';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  Tabs,
  Table,
  TBody,
  THead,
  Td,
  Th,
  Tr,
  budgetStatusTone,
  inputClass,
  toneClasses,
  useConfirm,
} from './ui';

const STATUS_OPTIONS: Budget['status'][] = [
  'Proposta aguardando aceite',
  'Pendente',
  'Aprovado',
  'Finalizado',
  'Cancelado',
];

const STATUS_SELECT_TONE: Record<string, string> = {
  success: 'border-emerald-500/30 text-emerald-300',
  warning: 'border-amber-500/30 text-amber-300',
  danger: 'border-red-500/30 text-red-300',
  neutral: 'border-slate-700/80 text-slate-300',
  brand: 'border-brand-500/30 text-brand-300',
  info: 'border-sky-500/30 text-sky-300',
};

/** Abas por situação. "Em aberto" junta o que ainda espera resposta. */
type StatusTab = 'todos' | 'abertos' | 'aprovados' | 'finalizados' | 'cancelados';

const STATUS_TABS: { value: StatusTab; label: string; icon: ReactNode; statuses?: Budget['status'][] }[] = [
  { value: 'todos', label: 'Todos', icon: <LayoutList /> },
  { value: 'abertos', label: 'Em aberto', icon: <Clock />, statuses: ['Pendente', 'Proposta aguardando aceite'] },
  { value: 'aprovados', label: 'Aprovados', icon: <ThumbsUp />, statuses: ['Aprovado'] },
  { value: 'finalizados', label: 'Finalizados', icon: <BadgeCheck />, statuses: ['Finalizado'] },
  { value: 'cancelados', label: 'Cancelados', icon: <XCircle />, statuses: ['Cancelado'] },
];

function matchesStatusTab(budget: Budget, tab: StatusTab): boolean {
  const statuses = STATUS_TABS.find((t) => t.value === tab)?.statuses;
  return !statuses || statuses.includes(budget.status);
}

/** Ícone das abas só a partir do tablet: no celular as abas precisam caber. */
function TabIcon({ children }: { children: ReactNode }) {
  return <span className="hidden sm:inline-flex">{children}</span>;
}

/** Seletor de status compacto, colorido pelo tom do status. */
function StatusSelect({
  value,
  onChange,
}: {
  value: Budget['status'];
  onChange: (status: Budget['status']) => void;
}) {
  const tone = budgetStatusTone(value);
  return (
    <div className="relative inline-flex items-center">
      <span className={cn('pointer-events-none absolute left-2.5 size-1.5 rounded-full', toneClasses[tone].dot)} />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Budget['status'])}
        aria-label="Status do orçamento"
        className={cn(
          'h-8 max-w-[13rem] appearance-none truncate rounded-lg border bg-slate-950/60 pl-6 pr-7 text-xs font-medium cursor-pointer',
          'hover:border-slate-600 focus:outline-none focus:ring-3 focus:ring-brand-500/20 focus:border-brand-500',
          STATUS_SELECT_TONE[tone],
        )}
      >
        {STATUS_OPTIONS.map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2 text-slate-500" />
    </div>
  );
}

export default function BudgetHistory() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get('status');
  const statusTab: StatusTab = STATUS_TABS.some((t) => t.value === statusParam) ? (statusParam as StatusTab) : 'todos';
  const setStatusTab = (next: StatusTab) =>
    setSearchParams(next === 'todos' ? {} : { status: next }, { replace: true });
  const { goToCalculator, goToRoute } = useCalculatorMode();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [fixedCosts, setFixedCosts] = useState(1500);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'Tudo' | 'Automotivo' | 'Decorativo'>('Tudo');
  // A visão geral pode pedir para abrir um orçamento específico ao navegar para cá.
  const [selectedId, setSelectedId] = useState<string | null>(
    () => (location.state as { openBudgetId?: string } | null)?.openBudgetId ?? null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    Promise.all([
      databaseService.getBudgets(),
      databaseService.getFinancialSettings(),
      databaseService.getMaterials(),
      databaseService.getVehicles(),
    ])
      .then(([b, s, m, v]) => {
        setBudgets(b);
        setFixedCosts(s.fixedCosts);
        setMaterials(m);
        setVehicles(v);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: string) => {
    const budget = budgets.find((b) => b.id === id);
    const ok = await confirm({
      title: 'Excluir orçamento?',
      description: budget
        ? `O orçamento de ${budget.customerName} será excluído permanentemente. Essa ação não pode ser desfeita.`
        : 'Este orçamento será excluído permanentemente. Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir orçamento',
      tone: 'danger',
    });
    if (ok) {
      await databaseService.deleteBudget(id);
      setBudgets((prev) => prev.filter((b) => b.id !== id));
      if (selectedId === id) setSelectedId(null);
    }
  };

  const updateStatus = async (id: string, status: Budget['status']) => {
    const budget = budgets.find((b) => b.id === id);
    if (budget) {
      const updated = { ...budget, status };
      await databaseService.saveBudget(updated);
      setBudgets((prev) => prev.map((b) => (b.id === id ? updated : b)));
    }
  };

  // Busca primeiro; as contagens de cada filtro consideram os outros filtros ativos.
  const searchedBudgets = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return budgets;
    return budgets.filter((b) => {
      const project = (b.vehicleModel || b.applianceModel || '').toLowerCase();
      return b.customerName.toLowerCase().includes(term) || project.includes(term);
    });
  }, [budgets, searchTerm]);

  const filteredBudgets = useMemo(
    () =>
      sortBudgetsByDateDesc(
        searchedBudgets.filter(
          (b) => (filterType === 'Tudo' || b.type === filterType) && matchesStatusTab(b, statusTab),
        ),
      ),
    [searchedBudgets, filterType, statusTab],
  );

  const statusCounts = useMemo(() => {
    const ofType = searchedBudgets.filter((b) => filterType === 'Tudo' || b.type === filterType);
    return Object.fromEntries(
      STATUS_TABS.map((t) => [t.value, ofType.filter((b) => matchesStatusTab(b, t.value)).length]),
    ) as Record<StatusTab, number>;
  }, [searchedBudgets, filterType]);

  const filteredTotal = filteredBudgets.reduce((acc, b) => acc + (Number(b.totalPrice) || 0), 0);

  const selectedIndex = selectedId
    ? filteredBudgets.findIndex((b) => b.id === selectedId)
    : -1;
  // Do total, não da lista filtrada: mudar o status no painel não fecha o painel
  // quando o orçamento sai da aba atual.
  const selectedBudget = selectedId ? (budgets.find((b) => b.id === selectedId) ?? null) : null;

  const openDetails = (id: string) => setSelectedId(id);
  const closeDetails = () => setSelectedId(null);

  const goToPrevious = () => {
    if (selectedIndex > 0) {
      setSelectedId(filteredBudgets[selectedIndex - 1].id);
    }
  };

  const goToNext = () => {
    if (selectedIndex >= 0 && selectedIndex < filteredBudgets.length - 1) {
      setSelectedId(filteredBudgets[selectedIndex + 1].id);
    }
  };

  const handleDrawerDelete = async () => {
    if (!selectedBudget) return;
    await handleDelete(selectedBudget.id);
  };

  const handleDrawerStatusChange = (status: Budget['status']) => {
    if (!selectedBudget) return;
    void updateStatus(selectedBudget.id, status);
  };

  const handleGeneratePDF = async () => {
    if (!selectedBudget) {
      throw new Error('Nenhum orçamento selecionado.');
    }
    const material = materials.find((m) => m.id === selectedBudget.materialId);
    await pdfService.generateBudgetPDF(selectedBudget, { material });
  };

  const ofStatus = searchedBudgets.filter((b) => matchesStatusTab(b, statusTab));
  const typeCounts = {
    Tudo: ofStatus.length,
    Automotivo: ofStatus.filter((b) => b.type === 'Automotivo').length,
    Decorativo: ofStatus.filter((b) => b.type === 'Decorativo').length,
  };
  const hasFilters = searchTerm.trim() !== '' || filterType !== 'Tudo' || statusTab !== 'todos';
  const clearFilters = () => {
    setSearchTerm('');
    setFilterType('Tudo');
    setStatusTab('todos');
  };
  const projectOf = (budget: Budget) => budget.vehicleModel || budget.applianceModel || 'Projeto personalizado';

  return (
    <div className="space-y-6 w-full">
      <PageHeader
        title="Orçamentos"
        actions={
          <>
            <Button variant="primary" icon={<Car />} onClick={() => goToCalculator('automotive')}>
              Novo automotivo
            </Button>
            <Button icon={<Home />} onClick={() => goToCalculator('decorative')}>
              Novo decorativo
            </Button>
          </>
        }
      />

      <Tabs<StatusTab>
        aria-label="Filtrar por situação"
        className="gap-4 sm:gap-6"
        value={statusTab}
        onChange={setStatusTab}
        items={STATUS_TABS.map((t) => ({
          value: t.value,
          label: t.label,
          icon: <TabIcon>{t.icon}</TabIcon>,
          count: loading ? undefined : statusCounts[t.value],
        }))}
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            placeholder="Buscar por cliente ou modelo"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Buscar orçamentos"
            className={cn(inputClass, 'pl-9')}
          />
        </div>
        <Tabs
          variant="segmented"
          aria-label="Filtrar por tipo"
          value={filterType}
          onChange={(type) => setFilterType(type as typeof filterType)}
          className="self-start md:self-auto"
          items={(['Tudo', 'Automotivo', 'Decorativo'] as const).map((type) => ({
            value: type,
            label: type === 'Tudo' ? 'Todos' : type,
            count: loading ? undefined : typeCounts[type],
          }))}
        />
      </div>

      {loadError ? (
        <Card>
          <EmptyState
            icon={<FileText />}
            title="Não foi possível carregar os orçamentos"
            description="Verifique sua conexão e tente de novo."
            action={<Button onClick={() => window.location.reload()}>Recarregar página</Button>}
          />
        </Card>
      ) : loading ? (
        <Card className="divide-y divide-slate-800/70">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-4">
              <Skeleton className="size-9 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-48 max-w-full" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </Card>
      ) : filteredBudgets.length === 0 ? (
        <Card>
          {budgets.length === 0 ? (
            <EmptyState
              icon={<FileText />}
              title="Nenhum orçamento ainda"
              description="Crie o primeiro na calculadora. Ele aparece aqui assim que for salvo."
              action={
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button variant="primary" icon={<Car />} onClick={() => goToCalculator('automotive')}>
                    Novo automotivo
                  </Button>
                  <Button icon={<Home />} onClick={() => goToCalculator('decorative')}>
                    Novo decorativo
                  </Button>
                </div>
              }
            />
          ) : (
            <EmptyState
              icon={<Search />}
              title="Nenhum orçamento encontrado"
              action={
                hasFilters ? (
                  <Button icon={<X />} onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          )}
        </Card>
      ) : (
        <>
          {/* Desktop: tabela */}
          <Card className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <tr>
                    <Th>Data</Th>
                    <Th>Cliente e projeto</Th>
                    <Th>Tipo</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Valor</Th>
                    <Th className="w-24">
                      <span className="sr-only">Ações</span>
                    </Th>
                  </tr>
                </THead>
                <TBody>
                  {filteredBudgets.map((budget) => (
                    <Tr
                      key={budget.id}
                      onClick={() => openDetails(budget.id)}
                      className={cn('group cursor-pointer', selectedId === budget.id && 'bg-brand-500/5')}
                    >
                      <Td className="whitespace-nowrap text-slate-400 tabular-nums">
                        {new Date(budget.date).toLocaleDateString('pt-BR')}
                      </Td>
                      <Td className="max-w-0 w-full">
                        <p className="font-medium text-white truncate group-hover:text-brand-300 transition-colors">
                          {budget.customerName}
                        </p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">{projectOf(budget)}</p>
                      </Td>
                      <Td className="whitespace-nowrap">
                        <Badge icon={budget.type === 'Automotivo' ? <Car /> : <Home />}>{budget.type}</Badge>
                      </Td>
                      <Td onClick={(e) => e.stopPropagation()}>
                        <StatusSelect value={budget.status} onChange={(status) => updateStatus(budget.id, status)} />
                      </Td>
                      <Td className="text-right whitespace-nowrap">
                        <p className="font-semibold text-white tabular-nums">{formatCurrency(budget.totalPrice)}</p>
                        <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                          Lucro <span className={cn(budget.profit < 0 && 'text-red-400')}>{formatCurrency(budget.profit)}</span>
                        </p>
                      </Td>
                      <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDelete(budget.id)}
                            title="Excluir orçamento"
                            aria-label={`Excluir orçamento de ${budget.customerName}`}
                            className="hover:text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openDetails(budget.id)}
                            title="Ver detalhes"
                            aria-label={`Ver detalhes do orçamento de ${budget.customerName}`}
                            className={cn(selectedId === budget.id && 'text-brand-400 bg-brand-500/10')}
                          >
                            <ChevronRight />
                          </Button>
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </div>
          </Card>

          {/* Mobile: lista de cards (status e exclusão ficam no painel de detalhes) */}
          <Card className="md:hidden overflow-hidden">
            <ul className="divide-y divide-slate-800/70">
              {filteredBudgets.map((budget) => {
                const isAuto = budget.type === 'Automotivo';
                return (
                  <li key={budget.id}>
                    <button
                      type="button"
                      onClick={() => openDetails(budget.id)}
                      className={cn(
                        'w-full flex items-start gap-3 px-4 py-3.5 text-left transition-colors active:bg-slate-800/40',
                        selectedId === budget.id && 'bg-brand-500/5',
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 grid place-items-center size-9 shrink-0 rounded-lg bg-slate-800/80 [&_svg]:size-4',
                          isAuto ? 'text-brand-400' : 'text-slate-300',
                        )}
                        aria-hidden
                      >
                        {isAuto ? <Car /> : <Home />}
                      </span>
                      <span className="min-w-0 flex-1 space-y-1">
                        <span className="flex items-start justify-between gap-3">
                          <span className="text-sm font-medium text-white truncate">{budget.customerName}</span>
                          <span className="text-sm font-semibold text-white tabular-nums shrink-0">
                            {formatCurrency(budget.totalPrice)}
                          </span>
                        </span>
                        <span className="block text-xs text-slate-500 truncate">
                          {projectOf(budget)} · {new Date(budget.date).toLocaleDateString('pt-BR')}
                        </span>
                        <span className="flex items-center justify-between gap-3 pt-0.5">
                          <Badge tone={budgetStatusTone(budget.status)} dot className="min-w-0 truncate">
                            {budget.status}
                          </Badge>
                          <span className="text-xs text-slate-500 tabular-nums shrink-0">
                            Lucro <span className={cn(budget.profit < 0 && 'text-red-400')}>{formatCurrency(budget.profit)}</span>
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <p className="text-xs text-slate-500">
            {filteredBudgets.length} {filteredBudgets.length === 1 ? 'orçamento' : 'orçamentos'}
            {hasFilters ? ' com os filtros atuais' : ''} · total de{' '}
            <span className="font-medium text-slate-300 tabular-nums">{formatCurrency(filteredTotal)}</span>
          </p>
        </>
      )}

      {!loading && !loadError && budgets.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3.5">
          <span className="grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-slate-300 [&_svg]:size-4">
            <Calculator />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-200">Ponto de equilíbrio</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Seus custos fixos são de {formatCurrency(fixedCosts)} por mês. O faturamento do mês precisa cobrir
              esse valor antes de virar lucro.
            </p>
          </div>
          <Button variant="link" size="sm" onClick={() => goToRoute(ROUTES.costs)} className="self-start sm:self-auto">
            Ajustar custos
          </Button>
        </div>
      )}

      <BudgetDetailDrawer
        budget={selectedBudget}
        materials={materials}
        vehicles={vehicles}
        open={selectedBudget !== null}
        onClose={closeDetails}
        onPrevious={goToPrevious}
        onNext={goToNext}
        hasPrevious={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredBudgets.length - 1}
        currentIndex={Math.max(selectedIndex, 0)}
        totalCount={filteredBudgets.length}
        onStatusChange={handleDrawerStatusChange}
        onDelete={handleDrawerDelete}
        onGeneratePDF={handleGeneratePDF}
      />
      {confirmDialog}
    </div>
  );
}
