import { ServiceRequest } from '../../types';
import { formatCurrency } from '../../lib/utils';

/**
 * Itens de um pedido com mais de um item. Com proposta, mostra o material e o
 * valor que o aplicador definiu para cada item.
 */
export default function RequestItemsList({
  request,
  showProposal = false,
}: {
  request: ServiceRequest;
  showProposal?: boolean;
}) {
  if (request.requestItems.length <= 1) return null;
  const laborOnly = request.supplyMode === 'mao_de_obra';

  return (
    <ol className="rounded-lg border border-slate-800 bg-slate-950/40 divide-y divide-slate-800/70">
      {request.requestItems.map((item, index) => {
        const proposed = showProposal
          ? request.proposal?.items.find((p) => p.requestItemId === item.id)
          : undefined;
        const price = proposed ? (
          <span className="font-medium text-white">{formatCurrency(proposed.price)}</span>
        ) : (
          <>
            {formatCurrency(item.priceMin)}
            <span className="text-slate-500"> – </span>
            {formatCurrency(item.priceMax)}
          </>
        );
        return (
          <li key={item.id} className="flex items-start gap-3 px-3.5 py-3">
            <span
              className="mt-px grid place-items-center size-5 shrink-0 rounded-md bg-slate-800 text-[11px] font-medium text-slate-300 tabular-nums"
              aria-hidden
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-100 break-words leading-snug">{item.scopeLabel}</p>
              <p className="mt-0.5 text-xs text-slate-400 break-words">
                {proposed
                  ? `${proposed.product} · ${proposed.color}`
                  : laborOnly && item.clientMaterial
                    ? `Material do cliente: ${item.clientMaterial.product} · ${item.clientMaterial.color}`
                    : item.materialType}{' '}
                · {item.estimatedM2} m²
              </p>
              <p className="mt-1 text-sm text-slate-200 tabular-nums sm:hidden">{price}</p>
            </div>
            <span className="shrink-0 text-right text-sm text-slate-200 tabular-nums whitespace-nowrap max-sm:hidden">
              {price}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
