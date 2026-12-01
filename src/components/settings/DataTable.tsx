import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  SearchX,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { inputClass } from '../ui/Field';
import Button from '../ui/Button';
import { EmptyState } from '../ui/Feedback';

/**
 * Onde a coluna aparece no cartão do celular (abaixo de `md` a tabela vira
 * lista de cartões). Sem `mobile`, a coluna entra como "rótulo: valor" no
 * rodapé do cartão; colunas sem cabeçalho ficam de fora.
 */
export type DataTableMobileSlot = 'leading' | 'title' | 'subtitle' | 'value' | 'badge' | 'detail' | 'actions' | 'hidden';

export interface DataTableColumn<T> {
  id: string;
  header: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'center' | 'right';
  className?: string;
  cell: (row: T, rowIndex: number) => ReactNode;
  mobile?: DataTableMobileSlot;
  /** Rótulo no cartão do celular (padrão: o cabeçalho). */
  mobileLabel?: string;
  /** Conteúdo alternativo para o cartão do celular. */
  mobileCell?: (row: T, rowIndex: number) => ReactNode;
}

/**
 * Filtros controlados pela página (abas, selects). Todos opcionais: sem eles a
 * tabela cuida sozinha da busca, como antes.
 */
export interface DataTableFilterProps {
  /** Filtros extras ao lado da busca (selects de família, tipo…). */
  toolbar?: ReactNode;
  /** Busca controlada pela página, para as contagens dos filtros considerarem a busca. */
  query?: string;
  onQueryChange?: (query: string) => void;
  /** Total antes dos filtros da página: o contador mostra "Exibindo X de total". */
  totalCount?: number;
  /** Há filtros da página ativos: o contador avisa e o estado vazio oferece "Limpar filtros". */
  filtersActive?: boolean;
  /** Limpa os filtros da página (a busca a tabela limpa junto). */
  onClearFilters?: () => void;
}

interface DataTableProps<T> extends DataTableFilterProps {
  rows: T[];
  getRowId: (row: T) => string;
  columns: DataTableColumn<T>[];
  selectedId?: string | null;
  onSelectRow?: (id: string | null) => void;
  renderExpanded?: (row: T) => ReactNode;
  emptyMessage?: string;
  searchPlaceholder?: string;
  filterRow?: (row: T, query: string) => boolean;
  defaultSort?: { columnId: string; direction: 'asc' | 'desc' };
  stickyHeader?: boolean;
  itemLabel?: string;
  /**
   * Registro recém-salvo: a tabela limpa a busca se ela o esconderia, rola até
   * a linha e a destaca. A ordenação escolhida continua valendo.
   */
  highlightId?: string | null;
  /** Ações da lista, à direita do contador (seleção, edição em massa…). */
  actions?: ReactNode;
  /**
   * Linhas por página (padrão 50; 0 desliga). Listas grandes (catálogo com
   * centenas de materiais) travavam ao filtrar por desenhar tudo de uma vez.
   * A seleção em massa é da página que usa a tabela e continua valendo para
   * todos os filtrados, não só para a página visível.
   */
  pageSize?: number;
}

const DEFAULT_PAGE_SIZE = 50;

/** Um collator só (o localeCompare com opções monta um a cada comparação). */
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });

/** Mesmo corte do `md:` do Tailwind: abaixo dele a lista vira cartões. */
const DESKTOP_QUERY = '(min-width: 48rem)';

function subscribeDesktop(onChange: () => void) {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

/** Desenha só a versão da tela atual (tabela ou cartões), não as duas. */
function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );
}

/** Uma remoção só (excluir a linha): a página atual é mantida em vez de voltar à primeira. */
function isSingleRemoval(previous: string[], next: string[]) {
  if (next.length !== previous.length - 1) return false;
  const kept = new Set(previous);
  return next.every((id) => kept.has(id));
}

export default function DataTable<T>({
  rows,
  getRowId,
  columns,
  selectedId,
  onSelectRow,
  renderExpanded,
  emptyMessage = 'Nenhum registro encontrado.',
  searchPlaceholder = 'Buscar na lista…',
  filterRow,
  defaultSort,
  stickyHeader = true,
  itemLabel = 'registro(s)',
  highlightId,
  toolbar,
  actions,
  query: controlledQuery,
  onQueryChange,
  totalCount,
  filtersActive = false,
  onClearFilters,
  pageSize = DEFAULT_PAGE_SIZE,
}: DataTableProps<T>) {
  const [internalQuery, setInternalQuery] = useState('');
  const query = controlledQuery ?? internalQuery;
  const setQuery = onQueryChange ?? setInternalQuery;
  const [sort, setSort] = useState(
    defaultSort ?? { columnId: columns[0]?.id ?? '', direction: 'asc' as const },
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !filterRow) return rows;
    return rows.filter((row) => filterRow(row, q));
  }, [rows, query, filterRow]);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.id === sort.columnId);
    if (!col?.sortable || !col.sortValue) return filtered;

    return [...filtered].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : collator.compare(String(av), String(bv));
      return sort.direction === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sort, columns]);

  const isDesktop = useIsDesktop();

  // --- Paginação ---------------------------------------------------------
  // getRowId fica de fora das dependências: vem como função inline.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sortedIds = useMemo(() => sorted.map(getRowId), [sorted]);
  const listKey = useMemo(() => sortedIds.join('\u0001'), [sortedIds]);
  const paginated = pageSize > 0 && sorted.length > pageSize;
  const pageCount = paginated ? Math.ceil(sorted.length / pageSize) : 1;
  const [page, setPage] = useState(0);
  const [tracked, setTracked] = useState({
    listKey,
    ids: sortedIds,
    highlightId: highlightId ?? null,
    pendingHighlight: Boolean(highlightId),
  });

  // Ajuste durante o render (sem efeito, para não desenhar a página errada antes):
  // - busca, filtro ou ordenação mudou a lista → volta à página 1;
  // - registro recém-salvo (highlightId) → vai para a página onde ele está,
  //   inclusive quando a lista só muda depois (os filtros saem numa transição).
  const currentHighlight = highlightId ?? null;
  if (tracked.listKey !== listKey || tracked.highlightId !== currentHighlight) {
    let nextPage = page;
    let pendingHighlight = tracked.pendingHighlight;
    if (tracked.highlightId !== currentHighlight) pendingHighlight = currentHighlight !== null;
    if (tracked.listKey !== listKey && !isSingleRemoval(tracked.ids, sortedIds)) nextPage = 0;
    if (pendingHighlight && currentHighlight && pageSize > 0) {
      const index = sortedIds.indexOf(currentHighlight);
      if (index >= 0) {
        nextPage = Math.floor(index / pageSize);
        pendingHighlight = false;
      }
    }
    setTracked({ listKey, ids: sortedIds, highlightId: currentHighlight, pendingHighlight });
    if (nextPage !== page) setPage(nextPage);
  }

  const currentPage = Math.min(page, pageCount - 1);
  const pageStart = paginated ? currentPage * pageSize : 0;
  const pageRows = paginated ? sorted.slice(pageStart, pageStart + pageSize) : sorted;

  const rootRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const goToPage = (next: number) => {
    setPage(Math.max(0, Math.min(next, pageCount - 1)));
    tableScrollRef.current?.scrollTo({ top: 0 });
    // Celular (a página inteira rola): volta ao topo da lista se ele saiu da tela.
    const root = rootRef.current;
    if (root && root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' });
  };

  const rowRefs = useRef(new Map<string, HTMLElement>());
  const cardRefs = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    if (!highlightId) return;
    const visible = filtered.some((row) => getRowId(row) === highlightId);
    if (!visible && query) {
      setQuery('');
      return;
    }
    // Tabela (desktop) ou cartão (celular): rola até o que estiver na tela.
    const target = [rowRefs.current.get(highlightId), cardRefs.current.get(highlightId)].find(
      (el) => el && el.offsetParent !== null,
    );
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // getRowId fica de fora: vem como função inline e mudaria a cada render.
  }, [highlightId, filtered, query, currentPage]);

  const toggleSort = (columnId: string, sortable?: boolean) => {
    if (!sortable) return;
    setSort((prev) =>
      prev.columnId === columnId
        ? { columnId, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { columnId, direction: 'asc' },
    );
  };

  const sortableColumns = columns.filter((c) => c.sortable);
  const colSpan = columns.length;
  const isFiltered = Boolean(query) && filtered.length !== rows.length;
  const canClearFilters = filtersActive && Boolean(onClearFilters);

  const emptyResult = (
    <EmptyState
      icon={<SearchX />}
      title={
        query
          ? `Nada encontrado para “${query.trim()}”${filtersActive ? ' com esses filtros' : ''}`
          : filtersActive
            ? 'Nada encontrado com esses filtros'
            : emptyMessage
      }
      description={query && !filtersActive ? 'Confira a grafia ou busque por outro termo.' : undefined}
      action={
        canClearFilters ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<X />}
            onClick={() => {
              setQuery('');
              onClearFilters?.();
            }}
          >
            Limpar filtros
          </Button>
        ) : query ? (
          <Button size="sm" variant="secondary" onClick={() => setQuery('')}>
            Limpar busca
          </Button>
        ) : undefined
      }
      className="py-14"
    />
  );

  const pagination = paginated && (
    <nav
      aria-label="Paginação da lista"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5 border-t border-slate-800"
    >
      <p className="text-sm text-slate-500 tabular-nums">
        Exibindo{' '}
        <span className="font-medium text-slate-300">
          {pageStart + 1}–{pageStart + pageRows.length}
        </span>{' '}
        de <span className="font-medium text-slate-300">{sorted.length}</span>
      </p>
      <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
        <Button
          size="sm"
          variant="secondary"
          icon={<ChevronLeft />}
          disabled={currentPage === 0}
          onClick={() => goToPage(currentPage - 1)}
          className="max-md:h-10"
        >
          Anterior
        </Button>
        <span className="px-1 text-sm text-slate-400 tabular-nums whitespace-nowrap">
          Página {currentPage + 1} de {pageCount}
        </span>
        <Button
          size="sm"
          variant="secondary"
          iconRight={<ChevronRight />}
          disabled={currentPage >= pageCount - 1}
          onClick={() => goToPage(currentPage + 1)}
          className="max-md:h-10"
        >
          Próxima
        </Button>
      </div>
    </nav>
  );

  return (
    <div ref={rootRef} className="scroll-mt-4">
      {/* Barra de ferramentas: busca, filtros, contador e ações */}
      <div className="space-y-3 px-4 py-4 sm:px-5 border-b border-slate-800">
        {(filterRow || toolbar) && (
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            {filterRow && (
              <div className="relative flex-1 min-w-0">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder.replace(/…|\.\.\.$/, '')}
                  className={cn(inputClass, 'pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden')}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 grid place-items-center size-7 rounded-md text-slate-500 hover:text-white hover:bg-slate-800"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            )}
            {toolbar && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:flex lg:shrink-0">{toolbar}</div>}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-h-8">
          <div className="flex items-center justify-between gap-3 max-md:w-full">
          {(totalCount ?? rows.length) > 0 ? (
            <p className="text-sm text-slate-500 tabular-nums min-w-0" aria-live="polite">
              {/* Com paginação, a faixa "Exibindo X–Y de N" fica no rodapé. */}
              {paginated && sorted.length === (totalCount ?? rows.length) ? (
                <>
                  <span className="font-medium text-slate-300">{sorted.length}</span> {itemLabel}
                </>
              ) : (
                <>
                  {!paginated && 'Exibindo '}
                  <span className="font-medium text-slate-300">{sorted.length}</span> de{' '}
                  <span className="font-medium text-slate-300">{totalCount ?? rows.length}</span> {itemLabel}
                </>
              )}
              {filtersActive ? (
                <span className="text-slate-500"> · com filtros</span>
              ) : (
                isFiltered && <span className="text-slate-500"> · busca ativa</span>
              )}
            </p>
          ) : (
            <span />
          )}
            {sortableColumns.length > 0 && (
              <div className="flex items-center gap-1 shrink-0 md:hidden">
                <label htmlFor="datatable-sort" className="sr-only">
                  Ordenar por
                </label>
                <select
                  id="datatable-sort"
                  value={sort.columnId}
                  onChange={(e) => setSort((prev) => ({ ...prev, columnId: e.target.value }))}
                  className="h-9 max-w-40 rounded-lg border border-slate-700/80 bg-slate-950/60 pl-2.5 pr-7 text-base sm:text-sm text-slate-200 focus:outline-none focus:border-brand-500"
                >
                  {sortableColumns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.header}
                    </option>
                  ))}
                </select>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={sort.direction === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
                  title={sort.direction === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
                  onClick={() =>
                    setSort((prev) => ({ ...prev, direction: prev.direction === 'asc' ? 'desc' : 'asc' }))
                  }
                >
                  {sort.direction === 'asc' ? <ArrowUp /> : <ArrowDown />}
                </Button>
              </div>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 max-md:w-full">{actions}</div>}
        </div>
      </div>

      {/* Celular: lista de cartões */}
      {!isDesktop && (
      <div className="md:hidden">
        {sorted.length === 0 ? (
          emptyResult
        ) : (
          <ul className="divide-y divide-slate-800/70">
            {pageRows.map((row, i) => {
              const id = getRowId(row);
              return (
                <MobileCard
                  key={id}
                  row={row}
                  index={pageStart + i}
                  columns={columns}
                  highlighted={highlightId === id}
                  selected={selectedId === id}
                  onClick={onSelectRow ? () => onSelectRow(selectedId === id ? null : id) : undefined}
                  cardRef={(el) => {
                    if (el) cardRefs.current.set(id, el);
                    else cardRefs.current.delete(id);
                  }}
                />
              );
            })}
          </ul>
        )}
      </div>
      )}

      {/* Desktop: tabela */}
      {isDesktop && (
      <div ref={tableScrollRef} className="hidden md:block overflow-auto max-h-[calc(100dvh-16rem)] min-h-64">
        <table className="w-full border-collapse text-sm">
          <thead
            className={cn(
              'bg-slate-900 shadow-[inset_0_-1px_0_var(--color-slate-800)]',
              stickyHeader && 'sticky top-0 z-10',
            )}
          >
            <tr>
              {columns.map((col) => {
                const active = sort.columnId === col.id;
                return (
                  <th
                    key={col.id}
                    scope="col"
                    aria-sort={col.sortable && active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn(
                      'h-10 px-4 first:pl-5 last:pr-5 align-middle text-xs font-medium text-slate-400 whitespace-nowrap text-left',
                      col.align === 'right' && 'text-right',
                      col.align === 'center' && 'text-center',
                      col.className,
                    )}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.id, col.sortable)}
                        className={cn(
                          'group inline-flex items-center gap-1 -mx-1 px-1 py-0.5 rounded hover:text-slate-200 transition-colors',
                          active && 'text-slate-200',
                          col.align === 'right' && 'flex-row-reverse',
                        )}
                      >
                        {col.header}
                        {!active ? (
                          <ArrowUpDown size={12} className="text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                        ) : sort.direction === 'asc' ? (
                          <ArrowUp size={12} className="text-brand-400" />
                        ) : (
                          <ArrowDown size={12} className="text-brand-400" />
                        )}
                      </button>
                    ) : (
                      col.header && <span>{col.header}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={colSpan}>{emptyResult}</td>
              </tr>
            ) : (
              pageRows.map((row, i) => {
                const index = pageStart + i;
                const id = getRowId(row);
                const isSelected = selectedId === id;
                const isHighlighted = highlightId === id;
                return (
                  <Fragment key={id}>
                    <tr
                      ref={(el) => {
                        if (el) rowRefs.current.set(id, el);
                        else rowRefs.current.delete(id);
                      }}
                      onClick={() => onSelectRow?.(isSelected ? null : id)}
                      className={cn(
                        'group/row transition-colors',
                        onSelectRow && 'cursor-pointer',
                        isSelected
                          ? 'bg-brand-500/[0.07] shadow-[inset_2px_0_0_var(--color-brand-500)]'
                          : isHighlighted
                            ? 'bg-emerald-500/[0.07] shadow-[inset_2px_0_0_var(--color-emerald-500)]'
                            : 'hover:bg-slate-800/30',
                      )}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.id}
                          className={cn(
                            'px-4 py-2.5 first:pl-5 last:pr-5 text-slate-300 align-middle',
                            col.align === 'right' && 'text-right',
                            col.align === 'center' && 'text-center',
                            col.className,
                          )}
                          onClick={(e) => {
                            if ((e.target as HTMLElement).closest('button')) {
                              e.stopPropagation();
                            }
                          }}
                        >
                          {col.cell(row, index)}
                        </td>
                      ))}
                    </tr>
                    {isSelected && renderExpanded && (
                      <tr key={`${id}-detail`} className="bg-slate-900/60">
                        <td colSpan={colSpan} className="px-5 py-5">
                          {renderExpanded(row)}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      {pagination}
    </div>
  );
}

function MobileCard<T>({
  row,
  index,
  columns,
  highlighted,
  selected,
  onClick,
  cardRef,
}: {
  row: T;
  index: number;
  columns: DataTableColumn<T>[];
  highlighted: boolean;
  selected: boolean;
  onClick?: () => void;
  cardRef: (el: HTMLLIElement | null) => void;
}) {
  const slot = (c: DataTableColumn<T>): DataTableMobileSlot => c.mobile ?? (c.header ? 'detail' : 'hidden');
  const render = (c: DataTableColumn<T>) => (c.mobileCell ?? c.cell)(row, index);
  const pick = (s: DataTableMobileSlot) => columns.filter((c) => slot(c) === s);

  const leading = pick('leading');
  const titles = pick('title');
  const subtitles = pick('subtitle');
  const values = pick('value');
  const badges = pick('badge');
  const details = pick('detail');
  const actions = pick('actions');

  return (
    <li
      ref={cardRef}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button, input, a, select, label')) return;
        onClick?.();
      }}
      className={cn(
        'flex items-start gap-3 px-4 py-3.5 transition-colors',
        onClick && 'cursor-pointer active:bg-slate-800/40',
        selected && 'bg-brand-500/[0.07] shadow-[inset_2px_0_0_var(--color-brand-500)]',
        highlighted && !selected && 'bg-emerald-500/[0.07] shadow-[inset_2px_0_0_var(--color-emerald-500)]',
      )}
    >
      {leading.length > 0 && (
        <div className="shrink-0 pt-0.5 flex items-center">
          {leading.map((c) => (
            <Fragment key={c.id}>{render(c)}</Fragment>
          ))}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {titles.map((c) => (
              <div key={c.id} className="text-[15px] leading-snug text-white break-words">
                {render(c)}
              </div>
            ))}
            {subtitles.length > 0 && (
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-slate-400">
                {subtitles.map((c, i) => (
                  <Fragment key={c.id}>
                    {i > 0 && <span className="text-slate-600" aria-hidden>·</span>}
                    {render(c)}
                  </Fragment>
                ))}
              </div>
            )}
          </div>
          {values.length > 0 && (
            <div className="shrink-0 text-right space-y-0.5">
              {values.map((c) => (
                <div key={c.id}>{render(c)}</div>
              ))}
            </div>
          )}
        </div>

        {badges.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {badges.map((c) => (
              <Fragment key={c.id}>{render(c)}</Fragment>
            ))}
          </div>
        )}

        {details.length > 0 && (
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {details.map((c) => (
              <div key={c.id} className="flex items-center gap-1.5 min-w-0">
                <dt className="text-slate-500">{c.mobileLabel ?? c.header}</dt>
                <dd className="text-slate-300 min-w-0">{render(c)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {actions.length > 0 && (
        <div className="shrink-0 -mr-1.5 -mt-1">
          {actions.map((c) => (
            <Fragment key={c.id}>{render(c)}</Fragment>
          ))}
        </div>
      )}
    </li>
  );
}

/** Ações de linha padrão (editar / excluir) das tabelas de catálogo. */
export function RowActions({
  label,
  onEdit,
  onRemove,
}: {
  /** Nome do registro, usado nos rótulos acessíveis ("Editar 3M 2080"). */
  label: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onEdit}
        title="Editar"
        aria-label={`Editar ${label}`}
        className="max-md:size-10"
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onRemove}
        title="Excluir"
        aria-label={`Excluir ${label}`}
        className="max-md:size-10 hover:text-red-400 hover:bg-red-500/10"
      >
        <Trash2 />
      </Button>
    </div>
  );
}
