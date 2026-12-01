import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Search,
  Car,
  Home,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  LayoutList,
  ThumbsUp,
  X,
  XCircle,
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { databaseService } from '../../services/databaseService';
import { AdminBudgetListItem, Budget, Material } from '../../types';
import { formatCurrency, cn } from '../../lib/utils';
import BudgetDetailDrawer from '../../components/BudgetDetailDrawer';
import {
  Alert,
  Badge,
  budgetStatusTone,
  Button,
  EmptyState,
  inputClass,
  Skeleton,
  Table,
  TableWrap,
  Tabs,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from '../../components/ui';

/** Abas por situação (iguais ao histórico do aplicador). "Em aberto" junta o que espera resposta. */
type StatusTab = 'todos' | 'abertos' | 'aprovados' | 'finalizados' | 'cancelados';

const STATUS_TABS: { value: StatusTab; label: string; icon: ReactNode }[] = [
  { value: 'todos', label: 'Todos', icon: <LayoutList /> },
  { value: 'abertos', label: 'Em aberto', icon: <Clock /> },
  { value: 'aprovados', label: 'Aprovados', icon: <ThumbsUp /> },
  { value: 'finalizados', label: 'Finalizados', icon: <BadgeCheck /> },
  { value: 'cancelados', label: 'Cancelados', icon: <XCircle /> },
];

type TypeFilter = 'all' | 'Automotivo' | 'Decorativo';

const TYPE_TABS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'Automotivo', label: 'Automotivo' },
  { value: 'Decorativo', label: 'Decorativo' },
];

/** Ícone das abas só a partir do tablet: no celular as abas precisam caber. */
function TabIcon({ children }: { children: ReactNode }) {
  return <span className="hidden sm:inline-flex">{children}</span>;
}

export default function AdminBudgetsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<AdminBudgetListItem[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalValue, setTotalValue] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number> | null>(null);
  const [typeCounts, setTypeCounts] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');

  const page = Number(searchParams.get('page') || '1');
  const userId = searchParams.get('userId') || '';
  const q = searchParams.get('q') || '';
  const statusParam = searchParams.get('status');
  const statusTab: StatusTab = STATUS_TABS.some((t) => t.value === statusParam)
    ? (statusParam as StatusTab)
    : 'todos';
  const typeParam = searchParams.get('type');
  const typeFilter: TypeFilter = typeParam === 'Automotivo' || typeParam === 'Decorativo' ? typeParam : 'all';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const budgetsRes = await adminService.getBudgets({
        page,
        limit: 30,
        userId: userId || undefined,
        q: q || undefined,
        status: statusTab === 'todos' ? undefined : statusTab,
        type: typeFilter === 'all' ? undefined : typeFilter,
      });
      setItems(budgetsRes.items);
      setTotalPages(budgetsRes.totalPages);
      setTotal(budgetsRes.total);
      setTotalValue(budgetsRes.totalValue ?? 0);
      setStatusCounts(budgetsRes.counts ?? null);
      setTypeCounts(budgetsRes.typeCounts ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }, [page, userId, q, statusTab, typeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  // Materiais só servem ao painel de detalhes: carrega uma vez, não a cada troca de filtro.
  useEffect(() => {
    databaseService
      .getMaterials()
      .then(setMaterials)
      .catch(() => {});
  }, []);

  const selectedIndex = selectedId ? items.findIndex((b) => b.id === selectedId) : -1;
  const selectedBudget: Budget | null = selectedIndex >= 0 ? items[selectedIndex] : null;

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const applySearch = () => {
    const next = new URLSearchParams(searchParams);
    if (searchInput.trim()) next.set('q', searchInput.trim());
    else next.delete('q');
    next.delete('page');
    setSearchParams(next);
  };

  const setPage = (p: number) => {
    const next = new URLSearchParams(searchParams);
    if (p > 1) next.set('page', String(p));
    else next.delete('page');
    setSearchParams(next);
  };

  const itemLabel = (b: AdminBudgetListItem) => b.vehicleModel || b.applianceModel || 'Projeto';
  const hasActiveFilters = Boolean(statusTab !== 'todos' || typeFilter !== 'all' || userId || q);
  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  return (
    <div className="space-y-4">
      <Tabs<StatusTab>
        aria-label="Filtrar por situação"
        className="gap-4 sm:gap-6"
        value={statusTab}
        onChange={(tab) => updateFilter('status', tab === 'todos' ? '' : tab)}
        items={STATUS_TABS.map((t) => ({
          value: t.value,
          label: t.label,
          icon: <TabIcon>{t.icon}</TabIcon>,
          count: statusCounts ? statusCounts[t.value === 'todos' ? 'all' : t.value] : undefined,
        }))}
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <form
          role="search"
          className="flex gap-2 w-full md:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            applySearch();
          }}
        >
          <div className="relative flex-1 min-w-0">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cliente, oficina ou veículo"
              aria-label="Buscar orçamentos"
              className={cn(inputClass, 'pl-9')}
            />
          </div>
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
        </form>
        <Tabs<TypeFilter>
          variant="segmented"
          aria-label="Filtrar por tipo"
          value={typeFilter}
          onChange={(value) => updateFilter('type', value === 'all' ? '' : value)}
          className="self-start md:self-auto"
          items={TYPE_TABS.map((t) => ({
            value: t.value,
            label: t.label,
            count: typeCounts?.[t.value],
          }))}
        />
      </div>

      {userId && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
          <span>Filtrando por uma oficina</span>
          <Button variant="secondary" size="sm" icon={<X />} onClick={() => updateFilter('userId', '')}>
            Limpar filtro de oficina
          </Button>
        </div>
      )}

      {error && (
        <Alert tone="danger" title="Não foi possível carregar os orçamentos">
          {error}
        </Alert>
      )}

      {loading ? (
        <TableWrap>
          <div className="divide-y divide-slate-800/70">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                </div>
                <Skeleton className="hidden sm:block h-5 w-24" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </TableWrap>
      ) : items.length === 0 ? (
        <TableWrap>
          <EmptyState
            icon={hasActiveFilters ? <Search /> : <FileText />}
            title="Nenhum orçamento encontrado"
            description={
              hasActiveFilters
                ? 'Nenhum orçamento corresponde aos filtros. Ajuste a busca, a situação ou o tipo.'
                : 'Os orçamentos aparecem aqui quando os aplicadores começam a usar a calculadora.'
            }
            action={
              hasActiveFilters ? (
                <Button icon={<X />} onClick={clearFilters}>
                  Limpar filtros
                </Button>
              ) : undefined
            }
          />
        </TableWrap>
      ) : (
        <>
          {/* Desktop: tabela */}
          <TableWrap className="hidden sm:block">
            <Table className="min-w-[860px] table-fixed">
              <THead>
                <tr>
                  <Th className="w-[28%]">Cliente</Th>
                  <Th className="w-[17%]">Oficina</Th>
                  <Th className="w-[12%]">Tipo</Th>
                  <Th className="w-[10%]">Data</Th>
                  <Th className="w-[21%]">Status</Th>
                  <Th className="w-[12%] text-right">Valor</Th>
                </tr>
              </THead>
              <TBody>
                {items.map((b) => (
                  <Tr
                    key={`${b.userId}-${b.id}`}
                    onClick={() => setSelectedId(b.id)}
                    className={cn('cursor-pointer', selectedId === b.id && 'bg-brand-500/5')}
                  >
                    <Td>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(b.id);
                        }}
                        className="block max-w-full text-left font-medium text-white hover:text-brand-300 truncate rounded-sm"
                      >
                        {b.customerName}
                      </button>
                      <p className="text-xs text-slate-500 truncate" title={itemLabel(b)}>
                        {itemLabel(b)}
                      </p>
                    </Td>
                    <Td className="text-slate-400">
                      <span className="block truncate">{b.businessName}</span>
                    </Td>
                    <Td className="text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        {b.type === 'Automotivo' ? <Car size={14} className="text-slate-500" /> : <Home size={14} className="text-slate-500" />}
                        {b.type}
                      </span>
                    </Td>
                    <Td className="text-slate-400 tabular-nums">{formatDate(b.date)}</Td>
                    <Td>
                      <Badge tone={statusTone(b.status)} dot className="max-w-full">
                        <span className="truncate" title={b.status}>{b.status}</span>
                      </Badge>
                    </Td>
                    <Td className="text-right font-medium text-white tabular-nums whitespace-nowrap">
                      {formatCurrency(b.totalPrice)}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>

          {/* Mobile: lista de cards */}
          <ul className="sm:hidden space-y-2">
            {items.map((b) => (
              <li key={`${b.userId}-${b.id}`}>
                <button
                  type="button"
                  onClick={() => setSelectedId(b.id)}
                  className={cn(
                    'w-full text-left rounded-xl border p-4 transition-colors',
                    selectedId === b.id
                      ? 'border-brand-500/40 bg-brand-500/5'
                      : 'border-slate-800 bg-slate-900/50 active:bg-slate-800/50',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">{b.customerName}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {b.businessName} · <span className="tabular-nums">{formatDate(b.date)}</span>
                      </p>
                    </div>
                    <p className="font-semibold text-white tabular-nums shrink-0">{formatCurrency(b.totalPrice)}</p>
                  </div>
                  <p className="mt-2 text-sm text-slate-400 line-clamp-2">{itemLabel(b)}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(b.status)} dot>
                      {b.status}
                    </Badge>
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                      {b.type === 'Automotivo' ? <Car size={13} /> : <Home size={13} />}
                      {b.type}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          <p className="text-xs text-slate-500">
            <span className="tabular-nums">{total}</span> {total === 1 ? 'orçamento' : 'orçamentos'}
            {hasActiveFilters ? ' com os filtros atuais' : ''} · total de{' '}
            <span className="font-medium text-slate-300 tabular-nums">{formatCurrency(totalValue)}</span>
          </p>
        </>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-between gap-3 pt-1" aria-label="Paginação">
          <p className="text-sm text-slate-400 tabular-nums">
            Página {page} de {totalPages}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={<ChevronLeft />} disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Anterior
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconRight={<ChevronRight />}
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </nav>
      )}

      <BudgetDetailDrawer
        budget={selectedBudget}
        materials={materials}
        open={Boolean(selectedBudget)}
        onClose={() => setSelectedId(null)}
        onPrevious={() => {
          if (selectedIndex > 0) setSelectedId(items[selectedIndex - 1].id);
        }}
        onNext={() => {
          if (selectedIndex >= 0 && selectedIndex < items.length - 1) {
            setSelectedId(items[selectedIndex + 1].id);
          }
        }}
        hasPrevious={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < items.length - 1}
        currentIndex={selectedIndex}
        totalCount={items.length}
        onStatusChange={() => {}}
        onDelete={() => {}}
        onGeneratePDF={async () => {}}
        readOnly
        officeLabel={
          selectedBudget && 'businessName' in selectedBudget
            ? (selectedBudget as AdminBudgetListItem).businessName
            : undefined
        }
      />
    </div>
  );
}

function formatDate(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
}

/** "Proposta aguardando aceite" contém "aceit", mas é pendência: tom de atenção. */
function statusTone(status: string) {
  return status.toLowerCase().includes('aguard') ? 'warning' : budgetStatusTone(status);
}
