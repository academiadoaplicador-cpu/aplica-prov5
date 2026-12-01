import type { ReactNode } from 'react';
import { Material } from '../../types';
import { formatCurrency } from '../../lib/utils';
import Badge from '../ui/Badge';
import DataTable, { RowActions, type DataTableColumn, type DataTableFilterProps } from './DataTable';

/** Busca da lista de materiais (termo já em minúsculas). A página usa para as contagens dos filtros. */
export function materialMatchesSearch(m: Material, q: string): boolean {
  return [m.name, m.brand, m.line, m.type, m.colorTexture, m.recommendedFor.join(' ')]
    .join(' ')
    .toLowerCase()
    .includes(q);
}

interface MaterialCatalogTableProps extends DataTableFilterProps {
  materials: Material[];
  /** Material recém-salvo, destacado na lista. */
  highlightId: string | null;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  /** Seleção para a edição de preços em massa. */
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  /** Ações de seleção à direita do contador. */
  actions?: ReactNode;
}

export default function MaterialCatalogTable({
  materials,
  highlightId,
  onEdit,
  onRemove,
  selectedIds,
  onToggleSelect,
  actions,
  ...filterProps
}: MaterialCatalogTableProps) {
  const columns: DataTableColumn<Material>[] = [
    {
      id: 'select',
      header: '',
      className: 'w-10 pr-0',
      mobile: 'leading',
      cell: (m) => (
        <input
          type="checkbox"
          aria-label={`Selecionar ${m.name}`}
          checked={selectedIds.has(m.id)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => onToggleSelect(m.id)}
          className="size-4 rounded accent-brand-500 cursor-pointer align-middle max-md:size-5"
        />
      ),
    },
    {
      id: 'name',
      header: 'Material',
      sortable: true,
      sortValue: (m) => m.name,
      mobile: 'title',
      cell: (m) => <span className="font-medium text-white">{m.name}</span>,
    },
    {
      id: 'brand',
      header: 'Marca',
      sortable: true,
      sortValue: (m) => m.brand,
      mobile: 'subtitle',
      className: 'whitespace-nowrap',
      cell: (m) => <span className="text-slate-300">{m.brand}</span>,
    },
    {
      id: 'line',
      header: 'Linha',
      sortable: true,
      sortValue: (m) => m.line,
      className: 'hidden xl:table-cell',
      mobile: 'hidden',
      cell: (m) => <span className="text-slate-400">{m.line}</span>,
    },
    {
      id: 'type',
      header: 'Tipo',
      sortable: true,
      sortValue: (m) => m.type,
      mobile: 'badge',
      cell: (m) => <Badge>{m.type}</Badge>,
    },
    {
      id: 'color',
      header: 'Cor',
      sortable: true,
      sortValue: (m) => m.colorTexture,
      className: 'hidden lg:table-cell',
      cell: (m) => (
        <span className="text-slate-400 truncate max-w-[160px] block" title={m.colorTexture}>
          {m.colorTexture || '—'}
        </span>
      ),
      mobileCell: (m) => <span className="break-words">{m.colorTexture || '—'}</span>,
    },
    {
      id: 'price',
      header: 'R$/m²',
      sortable: true,
      sortValue: (m) => m.pricePerM2,
      align: 'right',
      mobile: 'value',
      className: 'whitespace-nowrap',
      cell: (m) => <span className="font-medium text-slate-100 tabular-nums">{formatCurrency(m.pricePerM2)}</span>,
      mobileCell: (m) => (
        <>
          <span className="block font-semibold text-white tabular-nums">{formatCurrency(m.pricePerM2)}</span>
          <span className="block text-xs text-slate-500">por m²</span>
        </>
      ),
    },
    {
      id: 'rec',
      header: 'Uso',
      className: 'hidden 2xl:table-cell',
      mobile: 'hidden',
      cell: (m) =>
        m.recommendedFor.length === 0 ? (
          <span className="text-slate-600">—</span>
        ) : (
          <span className="inline-flex items-center gap-1" title={m.recommendedFor.join(', ')}>
            <Badge>{m.recommendedFor[0]}</Badge>
            {m.recommendedFor.length > 1 && (
              <span className="text-xs text-slate-500 tabular-nums">+{m.recommendedFor.length - 1}</span>
            )}
          </span>
        ),
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      className: 'w-20',
      mobile: 'actions',
      cell: (m) => <RowActions label={m.name} onEdit={() => onEdit(m.id)} onRemove={() => onRemove(m.id)} />,
    },
  ];

  return (
    <DataTable
      rows={materials}
      getRowId={(m) => m.id}
      columns={columns}
      onSelectRow={(id) => id && onEdit(id)}
      highlightId={highlightId}
      defaultSort={{ columnId: 'name', direction: 'asc' }}
      searchPlaceholder="Buscar material, marca, linha ou cor…"
      filterRow={materialMatchesSearch}
      emptyMessage="Nenhum material com esses filtros."
      itemLabel="materiais"
      actions={actions}
      {...filterProps}
    />
  );
}
