import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  UserPlus,
  Users,
  UserCheck,
  UserX,
  MapPin,
  X,
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { AdminUserListItem } from '../../types';
import { ROUTES } from '../../routes/paths';
import { formatCurrency, cn } from '../../lib/utils';
import {
  Alert,
  Badge,
  Button,
  buttonClass,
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

type StatusFilter = 'active' | 'inactive' | 'all';

const STATUS_TABS: { value: StatusFilter; label: string; icon: ReactNode }[] = [
  { value: 'active', label: 'Ativos', icon: <UserCheck /> },
  { value: 'inactive', label: 'Desativados', icon: <UserX /> },
  { value: 'all', label: 'Todos', icon: <Users /> },
];

/** Ícone das abas só a partir do tablet: no celular as abas precisam caber. */
function TabIcon({ children }: { children: ReactNode }) {
  return <span className="hidden sm:inline-flex">{children}</span>;
}

export default function AdminUsersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<AdminUserListItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');

  const page = Number(searchParams.get('page') || '1');
  const q = searchParams.get('q') || '';
  const statusParam = searchParams.get('status');
  const statusFilter: StatusFilter =
    statusParam === 'inactive' || statusParam === 'all' ? statusParam : 'active';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getUsers({
        page,
        limit: 20,
        q: q || undefined,
        status: statusFilter,
      });
      setItems(res.items);
      setTotalPages(res.totalPages);
      setTotal(res.total);
      setCounts(res.counts ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }, [page, q, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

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

  const setStatusFilter = (status: StatusFilter) => {
    const next = new URLSearchParams(searchParams);
    if (status === 'active') next.delete('status');
    else next.set('status', status);
    next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const hasFilters = q !== '' || statusFilter !== 'active';
  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const location = (u: AdminUserListItem) => (u.city && u.stateCode ? `${u.city}/${u.stateCode}` : '—');

  return (
    <div className="space-y-4">
      <Tabs<StatusFilter>
        aria-label="Filtrar por situação"
        className="gap-4 sm:gap-6"
        value={statusFilter}
        onChange={setStatusFilter}
        items={STATUS_TABS.map((t) => ({
          value: t.value,
          label: t.label,
          icon: <TabIcon>{t.icon}</TabIcon>,
          count: counts?.[t.value],
        }))}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <form
          role="search"
          className="flex gap-2 sm:w-96"
          onSubmit={(e) => {
            e.preventDefault();
            applySearch();
          }}
        >
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Oficina, e-mail ou cidade"
              aria-label="Buscar aplicador"
              className={cn(inputClass, 'pl-9')}
            />
          </div>
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
        </form>
        <Link to={ROUTES.admin.userNew} className={buttonClass('primary', 'md')}>
          <UserPlus />
          Cadastrar aplicador
        </Link>
      </div>

      {error && (
        <Alert tone="danger" title="Não foi possível carregar os aplicadores">
          {error}
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400" aria-live="polite">
        <p>
          {loading ? (
            'Carregando…'
          ) : (
            <>
              <span className="font-medium text-slate-200 tabular-nums">{total}</span> aplicador
              {total !== 1 ? 'es' : ''}
              {hasFilters ? ' com os filtros atuais' : ''}
              {q && (
                <>
                  {' '}
                  · busca “<span className="text-slate-200">{q}</span>”
                </>
              )}
            </>
          )}
        </p>
        {hasFilters && !loading && (
          <Button variant="link" size="sm" icon={<X />} onClick={clearFilters}>
            Limpar filtros
          </Button>
        )}
      </div>

      {loading ? (
        <TableWrap>
          <div className="divide-y divide-slate-800/70">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="hidden sm:block h-4 w-24" />
                <Skeleton className="hidden sm:block h-4 w-16" />
              </div>
            ))}
          </div>
        </TableWrap>
      ) : items.length === 0 ? (
        <TableWrap>
          <EmptyState
            icon={<Users />}
            title="Nenhum aplicador encontrado"
            description={
              q
                ? 'Nenhum resultado para essa busca. Tente outro termo ou mude o filtro de situação.'
                : 'Ainda não há aplicadores nesta situação.'
            }
            action={
              hasFilters ? (
                <Button icon={<X />} onClick={clearFilters}>
                  Limpar filtros
                </Button>
              ) : (
                <Link to={ROUTES.admin.userNew} className={buttonClass('secondary', 'md')}>
                  <UserPlus />
                  Cadastrar aplicador
                </Link>
              )
            }
          />
        </TableWrap>
      ) : (
        <>
          {/* Desktop: tabela */}
          <TableWrap className="hidden sm:block">
            <Table className="min-w-[720px]">
              <THead>
                <tr>
                  <Th>Oficina</Th>
                  <Th>Local</Th>
                  <Th>Cadastro</Th>
                  <Th className="text-right">Orçamentos</Th>
                  <Th>Documentos</Th>
                  <Th className="w-10" aria-label="Abrir" />
                </tr>
              </THead>
              <TBody>
                {items.map((u) => (
                  <Tr
                    key={u.id}
                    onClick={() => navigate(ROUTES.admin.user(u.id))}
                    className="cursor-pointer group"
                  >
                    <Td>
                      <div className="flex items-center gap-2 min-w-0">
                        <Link
                          to={ROUTES.admin.user(u.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium text-white hover:text-brand-300 truncate focus-visible:outline-2 focus-visible:outline-brand-500 rounded-sm"
                        >
                          {u.businessName}
                        </Link>
                        {!u.isActive && (
                          <Badge tone="danger" dot>
                            Desativado
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate max-w-[260px]">{u.email}</p>
                    </Td>
                    <Td className="text-slate-400">{location(u)}</Td>
                    <Td className="text-slate-400 tabular-nums">
                      {new Date(u.createdAt).toLocaleDateString('pt-BR')}
                    </Td>
                    <Td className="text-right">
                      <p className="text-white tabular-nums">{u.budgetCount}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatCurrency(u.totalRevenue)} finalizado
                      </p>
                    </Td>
                    <Td>
                      {u.verifiedDocuments ? (
                        <Badge tone="success" icon={<ShieldCheck />}>
                          Verificados
                        </Badge>
                      ) : (
                        <Badge tone="neutral">Não verificados</Badge>
                      )}
                    </Td>
                    <Td className="pr-3">
                      <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-300 transition-colors" />
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>

          {/* Mobile: lista de cards */}
          <ul className="sm:hidden space-y-2">
            {items.map((u) => (
              <li key={u.id}>
                <Link
                  to={ROUTES.admin.user(u.id)}
                  className="block rounded-xl border border-slate-800 bg-slate-900/50 p-4 active:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">{u.businessName}</p>
                      <p className="text-xs text-slate-500 truncate">{u.email}</p>
                    </div>
                    <ChevronRight size={16} className="mt-0.5 text-slate-600 shrink-0" />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {!u.isActive && (
                      <Badge tone="danger" dot>
                        Desativado
                      </Badge>
                    )}
                    {u.verifiedDocuments ? (
                      <Badge tone="success" icon={<ShieldCheck />}>
                        Verificados
                      </Badge>
                    ) : (
                      <Badge tone="neutral">Não verificados</Badge>
                    )}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <dt className="text-slate-500">Local</dt>
                      <dd className="text-slate-300 flex items-center gap-1 truncate">
                        <MapPin size={12} className="text-slate-500 shrink-0" />
                        {location(u)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Cadastro</dt>
                      <dd className="text-slate-300 tabular-nums">{new Date(u.createdAt).toLocaleDateString('pt-BR')}</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500">Orçamentos</dt>
                      <dd className="text-slate-300 tabular-nums">
                        {u.budgetCount} · {formatCurrency(u.totalRevenue)} finalizado
                      </dd>
                    </div>
                  </dl>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}
    </div>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  return (
    <nav className="flex items-center justify-between gap-3 pt-1" aria-label="Paginação">
      <p className="text-sm text-slate-400 tabular-nums">
        Página {page} de {totalPages}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" icon={<ChevronLeft />} disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Anterior
        </Button>
        <Button
          variant="secondary"
          size="sm"
          iconRight={<ChevronRight />}
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          Próxima
        </Button>
      </div>
    </nav>
  );
}
