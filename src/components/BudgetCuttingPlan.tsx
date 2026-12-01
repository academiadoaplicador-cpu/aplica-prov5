import { useMemo } from 'react';
import { Layers } from 'lucide-react';
import { Alert } from './ui/Feedback';
import { BudgetLineItem, Material, Vehicle } from '../types';
import { buildBudgetCuttingPlan } from '../utils/budgetCuttingPlan';
import RollNestingPreview from './RollNestingPreview';

/**
 * Plano de corte do orçamento inteiro, um rolo por material. Só aparece com
 * mais de um item: com um item, o plano do próprio item já é o do orçamento.
 */
export default function BudgetCuttingPlan({
  lineItems,
  materials,
  vehicles,
  accent,
}: {
  lineItems: BudgetLineItem[];
  materials: Material[];
  vehicles?: Vehicle[];
  accent: 'indigo' | 'emerald';
}) {
  const plan = useMemo(
    () => buildBudgetCuttingPlan(lineItems, materials, vehicles),
    [lineItems, materials, vehicles],
  );

  if (lineItems.length < 2 || plan.groups.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-slate-800/80 text-slate-300">
          <Layers size={16} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-6 text-white">
            Plano de corte do orçamento
            <span className="font-normal text-slate-400">
              {' '}· {plan.groups.length} {plan.groups.length === 1 ? 'material' : 'materiais'}
            </span>
          </h3>
          <p className="mt-0.5 text-sm text-slate-400 leading-relaxed">
            Cortes do mesmo material dividem o rolo; materiais diferentes ficam em rolos separados.
            Os números (#1, #2…) indicam o item do orçamento.
          </p>
        </div>
      </div>

      {plan.groups.map((group) => (
        <RollNestingPreview
          key={group.key}
          accent={accent}
          rollWidth={group.rollWidth}
          rollLength={group.rollLength}
          parts={group.parts}
          materialLabel={
            group.material
              ? `${group.material.brand} · ${group.material.line} · ${group.material.colorTexture}`
              : 'Material não encontrado no catálogo'
          }
          caption={`Itens: ${group.itemLabels.join(' · ')}`}
        />
      ))}

      {plan.itemsWithoutRoll.length > 0 && (
        <Alert tone="warning">
          Sem medida de rolo cadastrada, fora do plano: {plan.itemsWithoutRoll.join(' · ')}
        </Alert>
      )}
    </section>
  );
}
