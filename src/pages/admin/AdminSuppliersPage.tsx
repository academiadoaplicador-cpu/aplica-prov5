import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Truck,
  UserPlus,
  FileSpreadsheet,
  Download,
  KeyRound,
  CircleCheck,
  CircleOff,
  LayoutList,
  X,
} from 'lucide-react';
import { supplierService } from '../../services/supplierService';
import { SupplierListItem } from '../../types';
import { ROUTES } from '../../routes/paths';
import { formatCnpj } from '../../utils/cnpj';
import { cn } from '../../lib/utils';
import { useImportPreviewFlow } from '../../hooks/useImportPreviewFlow';
import { parseSuppliersSpreadsheet, type SupplierImportPreview } from '../../utils/supplierImport';
import { downloadSuppliersTemplate } from '../../utils/spreadsheetTemplates';
import SupplierImportPreviewModal from '../../components/admin/SupplierImportPreviewModal';
import {
  Alert,
  Badge,
  Button,
  buttonClass,
  Card,
  EmptyState,
  inputClass,
  Skeleton,
  Table,
  Tabs,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from '../../components/ui';

type StatusFilter = 'active' | 'inactive' | 'all';

const STATUS_TABS: { value: StatusFilter; label: string; icon: ReactNode }[] = [
  { value: 'active', label: 'Ativos', icon: <CircleCheck /> },
  { value: 'inactive', label: 'Inativos', icon: <CircleOff /> },
  { value: 'all', label: 'Todos', icon: <LayoutList /> },
];

/** Ícone das abas só a partir do tablet: no celular as abas precisam caber. */
function TabIcon({ children }: { children: ReactNode }) {
  return <span className="hidden sm:inline-flex">{children}</span>;
}

export default function AdminSuppliersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<SupplierListItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [importPreview, setImportPreview] = useState<SupplierImportPreview | null>(null);

  const importFlow = useImportPreviewFlow();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const page = Number(searchParams.get('page') || '1');
  const q = searchParams.get('q') || '';
  const statusParam = searchParams.get('status');
  const statusFilter: StatusFilter =
    statusParam === 'inactive' || statusParam === 'all' ? statusParam : 'active';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await supplierService.getSuppliers({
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

  const handleFileSelect = (file: File) => {
    void importFlow.handleFileSelect(
      file,
      parseSuppliersSpreadsheet,
      (result) => setImportPreview(result),
      (message) => setError(message),
    );
  };

  const handleConfirmImport = () => {
    if (!importPreview || importPreview.suppliers.length === 0) return;
    void importFlow.handleConfirmImport(
      async () => {
        await supplierService.importSuppliers(importPreview.suppliers);
        await load();
      },
      {
        errorFallback: 'Erro ao importar fornecedores.',
        onSuccess: () => setImportPreview(null),
      },
    );
  };

  const supplierBadges = (s: SupplierListItem) =>
    (s.pendingChangeRequest || s.hasAccount) && (
      <div className="flex flex-wrap gap-1.5">
        {s.pendingChangeRequest && (
          <Badge tone="warning" dot>
            Alteração pendente
          </Badge>
        )}
        {s.hasAccount && (
          <Badge tone="neutral" icon={<KeyRound />}>
            Com acesso
          </Badge>
        )}
      </div>
    );

  const statusBadge = (s: SupplierListItem) =>
    s.isActive ? (
      <Badge tone="success" dot>
        Ativo
      </Badge>
    ) : (
      <Badge tone="neutral" dot>
        Inativo
      </Badge>
    );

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

      {/* Busca e ações */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1 min-w-0">
          <form
            role="search"
            className="flex gap-2 flex-1 min-w-0 lg:max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              applySearch();
            }}
          >
            <div className="relative flex-1 min-w-0">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar por nome, WhatsApp ou e-mail…"
                aria-label="Buscar fornecedor"
                className={cn(inputClass, 'pl-9')}
              />
            </div>
            <Button type="submit" variant="secondary">
              Buscar
            </Button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2 [&>*]:max-sm:flex-1">
          <Button variant="ghost" icon={<Download />} onClick={downloadSuppliersTemplate} title="Baixar planilha modelo">
            Modelo
          </Button>
          <Button variant="secondary" icon={<FileSpreadsheet />} onClick={() => fileInputRef.current?.click()}>
            Importar
          </Button>
          <Link to={ROUTES.admin.supplierNew} className={buttonClass('primary', 'md', 'max-sm:basis-full')}>
            <UserPlus />
            Cadastrar fornecedor
          </Link>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect(file);
          }}
        />
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 min-h-12 py-2 border-b border-slate-800">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0" aria-live="polite">
            <p className="text-sm text-slate-400">
              {loading ? (
                'Carregando…'
              ) : (
                <>
                  <span className="font-medium text-slate-200 tabular-nums">{total}</span> fornecedor
                  {total !== 1 ? 'es' : ''}
                  {hasFilters ? ' com os filtros atuais' : ''}
                  {q && (
                    <>
                      {' '}· busca “<span className="text-slate-200">{q}</span>”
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
          {totalPages > 1 && (
            <p className="text-xs text-slate-500 tabular-nums">
              Página {page} de {totalPages}
            </p>
          )}
        </div>

        {loading ? (
          <div className="divide-y divide-slate-800/70">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 sm:px-5 py-4">
                <Skeleton className="size-9 rounded-lg shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/5" />
                </div>
                <Skeleton className="h-5 w-14 hidden sm:block" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Truck />}
            title={q ? 'Nenhum fornecedor encontrado' : 'Nenhum fornecedor por aqui'}
            description={
              q
                ? 'Confira a grafia ou busque por outro termo (nome, WhatsApp ou e-mail).'
                : statusFilter === 'inactive'
                  ? 'Não há fornecedores inativos.'
                  : 'Cadastre o primeiro fornecedor ou importe uma planilha com vários de uma vez.'
            }
            action={
              hasFilters ? (
                <Button icon={<X />} onClick={clearFilters}>
                  Limpar filtros
                </Button>
              ) : (
                <Link to={ROUTES.admin.supplierNew} className={buttonClass('primary')}>
                  <UserPlus />
                  Cadastrar fornecedor
                </Link>
              )
            }
          />
        ) : (
          <>
            {/* Desktop: tabela */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <THead className="bg-slate-900/40">
                  <tr>
                    <Th className="pl-5">Fornecedor</Th>
                    <Th>CNPJ</Th>
                    <Th className="text-right">Contatos</Th>
                    <Th className="text-right">Vínculos</Th>
                    <Th>Status</Th>
                    <Th className="w-10" aria-label="Abrir" />
                  </tr>
                </THead>
                <TBody>
                  {items.map((s) => (
                    <Tr
                      key={s.id}
                      onClick={() => navigate(ROUTES.admin.supplier(s.id))}
                      className="cursor-pointer group"
                    >
                      <Td className="pl-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="grid place-items-center size-9 shrink-0 rounded-lg bg-slate-800/80 text-slate-300">
                            <Truck size={16} />
                          </span>
                          <div className="min-w-0 space-y-1">
                            <Link
                              to={ROUTES.admin.supplier(s.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="block font-medium text-white truncate hover:text-brand-300"
                            >
                              {s.legalName}
                            </Link>
                            {supplierBadges(s)}
                          </div>
                        </div>
                      </Td>
                      <Td className="text-slate-400 tabular-nums whitespace-nowrap">{formatCnpj(s.cnpj)}</Td>
                      <Td className="text-right tabular-nums text-slate-200">{s.contactCount}</Td>
                      <Td className="text-right tabular-nums text-slate-200">{s.productLinkCount}</Td>
                      <Td>{statusBadge(s)}</Td>
                      <Td className="pr-4">
                        <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-300 transition-colors" />
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </div>

            {/* Mobile: lista */}
            <ul className="md:hidden divide-y divide-slate-800/70">
              {items.map((s) => (
                <li key={s.id}>
                  <Link
                    to={ROUTES.admin.supplier(s.id)}
                    className="flex items-start gap-3 px-4 py-4 active:bg-slate-800/40 transition-colors"
                  >
                    <span className="grid place-items-center size-9 shrink-0 rounded-lg bg-slate-800/80 text-slate-300">
                      <Truck size={16} />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-white leading-snug">{s.legalName}</p>
                        {statusBadge(s)}
                      </div>
                      <p className="text-xs text-slate-400 tabular-nums">{formatCnpj(s.cnpj)}</p>
                      <p className="text-xs text-slate-500">
                        <span className="tabular-nums text-slate-300">{s.contactCount}</span> contato
                        {s.contactCount !== 1 ? 's' : ''} ·{' '}
                        <span className="tabular-nums text-slate-300">{s.productLinkCount}</span> vínculo
                        {s.productLinkCount !== 1 ? 's' : ''}
                      </p>
                      {supplierBadges(s)}
                    </div>
                    <ChevronRight size={16} className="mt-2.5 shrink-0 text-slate-600" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-800">
            <Button
              variant="secondary"
              size="sm"
              icon={<ChevronLeft />}
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </Button>
            <span className="text-xs text-slate-500 tabular-nums">
              {page} de {totalPages}
            </span>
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
        )}
      </Card>

      <SupplierImportPreviewModal
        open={importFlow.isPreviewOpen}
        fileName={importFlow.importFileName}
        preview={importPreview}
        loading={importFlow.isConfirmingImport}
        progress={importFlow.importProgress}
        progressLabel={importFlow.importProgressLabel}
        error={importFlow.importModalError}
        onConfirm={() => void handleConfirmImport()}
        onClose={importFlow.closePreview}
      />
    </div>
  );
}
