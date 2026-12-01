import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  UserRound,
  UserCheck,
  UserX,
  Users,
  Phone,
  MapPin,
  X,
} from 'lucide-react';
import { adminClientService } from '../../services/clientService';
import { AdminClientListItem } from '../../types';
import { formatCepInput } from '../../types/address';
import { cn } from '../../lib/utils';
import {
  Alert,
  Badge,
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
import { formatStoredPhone, parseStoredPhone, formatNationalPhone } from '../../utils/phone';
import { COUNTRY_PHONE_LIST } from '../../constants/countries';

function displayPhone(stored: string): string {
  if (!stored) return '—';
  const parsed = parseStoredPhone(stored, '+55');
  const country =
    COUNTRY_PHONE_LIST.find((c) => c.dial === parsed.countryCode) || COUNTRY_PHONE_LIST[0];
  const national = formatNationalPhone(parsed.national, country);
  return national ? `${country.dial} ${national}` : formatStoredPhone(country.dial, parsed.national);
}

export default function AdminClientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<AdminClientListItem[]>([]);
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
      const res = await adminClientService.list({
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

  const location = (c: AdminClientListItem) => (c.city && c.stateCode ? `${c.city}/${c.stateCode}` : '—');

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
            placeholder="Nome, e-mail ou cidade"
            aria-label="Buscar cliente"
            className={cn(inputClass, 'pl-9')}
          />
        </div>
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
      </form>

      {error && (
        <Alert tone="danger" title="Não foi possível carregar os clientes">
          {error}
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400" aria-live="polite">
        <p>
          {loading ? (
            'Carregando…'
          ) : (
            <>
              <span className="font-medium text-slate-200 tabular-nums">{total}</span> cliente
              {total !== 1 ? 's' : ''}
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
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3 w-36" />
                </div>
                <Skeleton className="hidden sm:block h-4 w-28" />
                <Skeleton className="hidden sm:block h-4 w-20" />
              </div>
            ))}
          </div>
        </TableWrap>
      ) : items.length === 0 ? (
        <TableWrap>
          <EmptyState
            icon={<UserRound />}
            title="Nenhum cliente encontrado"
            description={
              q
                ? 'Nenhum resultado para essa busca. Tente outro termo ou mude o filtro de situação.'
                : hasFilters
                  ? 'Não há clientes nesta situação.'
                  : 'Os clientes aparecem aqui quando criam conta no marketplace.'
            }
            action={
              hasFilters ? (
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
            <Table className="min-w-[680px]">
              <THead>
                <tr>
                  <Th>Cliente</Th>
                  <Th>Telefone</Th>
                  <Th>Local</Th>
                  <Th>Cadastro</Th>
                  <Th>Último acesso</Th>
                </tr>
              </THead>
              <TBody>
                {items.map((c) => (
                  <Tr key={c.id}>
                    <Td>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-white truncate">{c.fullName}</span>
                        {!c.isActive && (
                          <Badge tone="danger" dot>
                            Desativado
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate max-w-[260px]">{c.email}</p>
                    </Td>
                    <Td className="text-slate-400 tabular-nums whitespace-nowrap">{displayPhone(c.phone)}</Td>
                    <Td className="text-slate-400">{location(c)}</Td>
                    <Td className="text-slate-400 tabular-nums">{new Date(c.createdAt).toLocaleDateString('pt-BR')}</Td>
                    <Td className="text-slate-400 tabular-nums">
                      {c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleDateString('pt-BR') : '—'}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>

          {/* Mobile: lista de cards */}
          <ul className="sm:hidden space-y-2">
            {items.map((c) => (
              <li key={c.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate">{c.fullName}</p>
                    <p className="text-xs text-slate-500 truncate">{c.email}</p>
                  </div>
                  {!c.isActive && (
                    <Badge tone="danger" dot>
                      Desativado
                    </Badge>
                  )}
                </div>
                <div className="mt-3 space-y-1.5 text-sm text-slate-300">
                  <p className="flex items-center gap-2 tabular-nums">
                    <Phone size={14} className="text-slate-500 shrink-0" />
                    {displayPhone(c.phone)}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin size={14} className="text-slate-500 shrink-0" />
                    {location(c)}
                  </p>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Cadastro</dt>
                    <dd className="text-slate-300 tabular-nums">{new Date(c.createdAt).toLocaleDateString('pt-BR')}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Último acesso</dt>
                    <dd className="text-slate-300 tabular-nums">
                      {c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleDateString('pt-BR') : '—'}
                    </dd>
                  </div>
                </dl>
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
