import { Appliance } from '../../types';
import Badge from '../ui/Badge';
import DataTable, { RowActions, type DataTableColumn, type DataTableFilterProps } from './DataTable';

/** Busca da lista de eletros (termo já em minúsculas). A página usa para as contagens dos filtros. */
export function applianceMatchesSearch(a: Appliance, q: string): boolean {
  return `${a.make} ${a.type} ${a.model}`.toLowerCase().includes(q);
}

interface ApplianceCatalogTableProps extends DataTableFilterProps {
  appliances: Appliance[];
  /** Eletro recém-salvo, destacado na lista. */
  highlightId: string | null;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
}

function meters(value: number) {
  return value.toFixed(2).replace('.', ',');
}

export default function ApplianceCatalogTable({
  appliances,
  highlightId,
  onEdit,
  onRemove,
  ...filterProps
}: ApplianceCatalogTableProps) {
  const dimension = (field: 'width' | 'height' | 'depth') => (a: Appliance) => (
    <span className="text-slate-300 tabular-nums">{meters(a[field])}</span>
  );

  const columns: DataTableColumn<Appliance>[] = [
    {
      id: 'make',
      header: 'Marca',
      sortable: true,
      sortValue: (a) => a.make,
      mobile: 'subtitle',
      cell: (a) => <span className="font-medium text-white">{a.make || '—'}</span>,
      mobileCell: (a) => <span>{a.make || '—'}</span>,
    },
    {
      id: 'type',
      header: 'Tipo',
      sortable: true,
      sortValue: (a) => a.type,
      mobile: 'badge',
      cell: (a) => <Badge>{a.type}</Badge>,
    },
    {
      id: 'model',
      header: 'Modelo',
      sortable: true,
      sortValue: (a) => a.model,
      mobile: 'title',
      cell: (a) => <span className="text-slate-200">{a.model}</span>,
      mobileCell: (a) => <span className="font-medium text-white">{a.model}</span>,
    },
    {
      id: 'width',
      header: 'Largura (m)',
      sortable: true,
      sortValue: (a) => a.width,
      align: 'right',
      mobile: 'hidden',
      cell: dimension('width'),
    },
    {
      id: 'height',
      header: 'Altura (m)',
      sortable: true,
      sortValue: (a) => a.height,
      align: 'right',
      mobile: 'hidden',
      cell: dimension('height'),
    },
    {
      id: 'depth',
      header: 'Profund. (m)',
      sortable: true,
      sortValue: (a) => a.depth,
      align: 'right',
      mobile: 'detail',
      mobileLabel: 'L × A × P',
      cell: dimension('depth'),
      mobileCell: (a) => (
        <span className="tabular-nums">
          {meters(a.width)} × {meters(a.height)} × {meters(a.depth)} m
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      className: 'w-20',
      mobile: 'actions',
      cell: (a) => (
        <RowActions
          label={`${a.make} ${a.model}`.trim()}
          onEdit={() => onEdit(a.id)}
          onRemove={() => onRemove(a.id)}
        />
      ),
    },
  ];

  return (
    <DataTable
      rows={appliances}
      getRowId={(a) => a.id}
      columns={columns}
      onSelectRow={(id) => id && onEdit(id)}
      highlightId={highlightId}
      defaultSort={{ columnId: 'make', direction: 'asc' }}
      searchPlaceholder="Buscar marca, tipo ou modelo…"
      filterRow={applianceMatchesSearch}
      emptyMessage="Nenhum eletro na lista."
      itemLabel="eletrodomésticos"
      {...filterProps}
    />
  );
}
