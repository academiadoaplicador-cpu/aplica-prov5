import { ListPlus, Pencil, Trash2 } from 'lucide-react';
import { BudgetLineItem, Material } from '../types';
import { formatCurrency } from '../lib/utils';
import Button from './ui/Button';
import Badge from './ui/Badge';

type Accent = 'indigo' | 'emerald';

/**
 * Itens já adicionados ao orçamento + o item em edição. Cada item mantém o
 * próprio cálculo; o total do orçamento é a soma.
 */
export default function BudgetLineItemsPanel({
  lineItems,
  currentItem,
  materials,
  itemNoun,
  onAdd,
  onEdit,
  onRemove,
}: {
  lineItems: BudgetLineItem[];
  /** Item em edição, quando completo; entra no total e no orçamento salvo. */
  currentItem: BudgetLineItem | null;
  materials: Material[];
  accent: Accent;
  /** Ex.: "veículo", "item". */
  itemNoun: string;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const all = currentItem ? [...lineItems, currentItem] : lineItems;
  const total = all.reduce((acc, item) => acc + item.totalPrice, 0);
  const materialName = (id: string) => materials.find((m) => m.id === id)?.name || 'Material';
  const fmtNumber = (value: number, digits: number) => value.toFixed(digits).replace('.', ',');

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/40">
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5">
        <p className="text-sm font-semibold text-slate-200">Itens do orçamento</p>
        <Badge tone="neutral" className="tabular-nums">
          {all.length}
        </Badge>
      </div>

      {all.length > 0 ? (
        <ul className="divide-y divide-slate-800/80 border-t border-slate-800/80">
          {all.map((item, index) => {
            const editing = item === currentItem;
            return (
              <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                <span className="mt-0.5 w-4 shrink-0 text-xs text-slate-500 tabular-nums">{index + 1}.</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-sm font-medium text-white leading-snug break-words">
                      {item.label}
                      {editing && lineItems.length > 0 && (
                        <Badge tone="brand" className="ml-2 align-middle">
                          Em edição
                        </Badge>
                      )}
                    </p>
                    <span className="shrink-0 text-sm font-medium text-white tabular-nums">
                      {formatCurrency(item.totalPrice)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 leading-snug break-words tabular-nums">
                    {item.materialId
                      ? `${materialName(item.materialId)} · ${fmtNumber(item.totalMaterialM2, 2)} m² · `
                      : 'Só serviço · '}
                    {fmtNumber(item.totalHours, 1)} h
                  </p>
                </div>
                {!editing && (
                  <div className="-my-1 -mr-1.5 flex shrink-0 items-center">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onEdit(item.id)}
                      aria-label={`Editar ${item.label}`}
                      title="Editar item"
                      className="size-9"
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Remover ${item.label}`}
                      title="Remover item"
                      className="size-9 hover:text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-t border-slate-800/80 px-4 py-3 text-sm text-slate-500">
          Complete o {itemNoun} acima para ele entrar no orçamento.
        </p>
      )}

      {all.length > 1 && (
        <div className="flex items-baseline justify-between gap-3 border-t border-slate-800 px-4 py-3">
          <span className="text-sm font-medium text-slate-300">Total do orçamento</span>
          <span className="text-lg font-semibold text-white tabular-nums">{formatCurrency(total)}</span>
        </div>
      )}

      <div className="border-t border-slate-800/80 p-3 space-y-2">
        <Button
          variant="secondary"
          fullWidth
          icon={<ListPlus />}
          onClick={onAdd}
          className="border-dashed bg-transparent"
        >
          Adicionar outro {itemNoun}
        </Button>
        {all.length <= 1 && (
          <p className="text-xs text-slate-500 leading-snug text-center">
            Cada {itemNoun} mantém o próprio material e cálculo; o orçamento soma todos.
          </p>
        )}
      </div>
    </div>
  );
}
