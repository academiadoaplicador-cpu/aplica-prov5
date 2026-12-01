import type { ReactNode } from 'react';
import { Box, CheckCircle2, Droplets, Eye, Wrench } from 'lucide-react';
import type { TechGuide } from '../data/guiaTecnico';
import { Dialog } from './ui';

interface GuiaTecnicoModalProps {
  guide: TechGuide | null;
  onClose: () => void;
}

function ChecklistColumn({ icon, label, items }: { icon: ReactNode; label: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-4">
      <h4 className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
        <span className="text-slate-400 [&_svg]:size-4" aria-hidden>
          {icon}
        </span>
        {label}
      </h4>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-sm text-slate-300 leading-snug">
            <span className="mt-[7px] size-1 shrink-0 rounded-full bg-slate-500" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SectionTitle({ step, children }: { step: number; children: ReactNode }) {
  return (
    <h3 className="flex items-center gap-2.5 text-[15px] font-semibold text-white mb-3">
      <span className="grid place-items-center size-6 rounded-md bg-brand-500/15 text-brand-300 text-xs font-semibold tabular-nums">
        {step}
      </span>
      {children}
    </h3>
  );
}

/** Os títulos dos passos já vêm numerados ("1. Lavagem"); a numeração aparece no marcador. */
function stripStepNumber(title: string): string {
  return title.replace(/^\s*\d+\.\s*/, '');
}

export default function GuiaTecnicoModal({ guide, onClose }: GuiaTecnicoModalProps) {
  if (!guide) return null;

  const Icon = guide.icon;

  return (
    <Dialog
      open
      onClose={onClose}
      size="xl"
      title={
        <span className="flex items-center gap-2.5">
          <span className="grid place-items-center size-8 shrink-0 rounded-lg bg-brand-500/10 text-brand-400">
            <Icon size={18} />
          </span>
          {guide.title}
        </span>
      }
    >
      <div className="space-y-8 py-2">
        <section>
          <SectionTitle step={1}>Checklist pré-instalação</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <ChecklistColumn icon={<Wrench />} label="Ferramentas" items={guide.checklist.tools} />
            <ChecklistColumn icon={<Droplets />} label="Higiene" items={guide.checklist.hygiene} />
            <ChecklistColumn icon={<Eye />} label="Inspeção" items={guide.checklist.inspection} />
            <ChecklistColumn icon={<Box />} label="Material" items={guide.checklist.material} />
          </div>
        </section>

        <section>
          <SectionTitle step={2}>Execução do serviço</SectionTitle>
          <ol className="space-y-0">
            {guide.process.map((step, idx) => {
              const last = idx === guide.process.length - 1;
              return (
                <li key={step.title} className="flex gap-4">
                  <div className="flex flex-col items-center shrink-0">
                    <span className="grid place-items-center size-8 rounded-full border border-slate-700 bg-slate-900 text-sm font-semibold text-slate-200 tabular-nums">
                      {idx + 1}
                    </span>
                    {!last && <span className="w-px flex-1 bg-slate-800 my-1" />}
                  </div>
                  <div className={last ? 'pt-1' : 'pt-1 pb-5'}>
                    <h4 className="text-sm font-semibold text-white">{stripStepNumber(step.title)}</h4>
                    <p className="mt-1 text-sm text-slate-400 leading-relaxed">{step.description}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section>
          <SectionTitle step={3}>Checklist final de entrega</SectionTitle>
          <ul className="rounded-lg border border-slate-800 divide-y divide-slate-800/80">
            {guide.final.map((item) => (
              <li key={item} className="flex items-start gap-3 px-4 py-3">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" />
                <span className="text-sm text-slate-300">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
  );
}
