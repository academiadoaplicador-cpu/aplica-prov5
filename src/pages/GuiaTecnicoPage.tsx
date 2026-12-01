import { useState } from 'react';
import { BookOpen, Check, ChevronRight } from 'lucide-react';
import { PageHeader, Card, Button } from '../components/ui';
import GuiaTecnicoModal from '../components/GuiaTecnicoModal';
import { TECH_GUIDES, type GuideId } from '../data/guiaTecnico';

export default function GuiaTecnicoPage() {
  const [selectedId, setSelectedId] = useState<GuideId | null>(null);
  const selectedGuide = TECH_GUIDES.find((guide) => guide.id === selectedId) ?? null;

  return (
    <div className="space-y-6 w-full">
      <PageHeader title="Guia técnico de aplicação" />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {TECH_GUIDES.map((guide) => {
          const Icon = guide.icon;
          return (
            <Card key={guide.id} className="flex flex-col p-5 transition-colors hover:border-slate-700">
              <span className="grid place-items-center size-10 rounded-lg bg-brand-500/10 text-brand-400 ring-1 ring-brand-500/20">
                <Icon size={20} />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold text-white">{guide.cardTitle}</h3>
              <ul className="mt-3 mb-5 flex-1 space-y-2 text-sm text-slate-300">
                {guide.cardItems.map((item) => (
                  <li key={item} className="flex gap-2">
                    <Check size={16} className="shrink-0 mt-0.5 text-slate-500" />
                    {item}
                  </li>
                ))}
              </ul>
              <Button
                fullWidth
                icon={<BookOpen />}
                iconRight={<ChevronRight className="ml-auto" />}
                onClick={() => setSelectedId(guide.id)}
                aria-label={`Abrir guia: ${guide.cardTitle}`}
              >
                Abrir guia
              </Button>
            </Card>
          );
        })}
      </div>

      <GuiaTecnicoModal guide={selectedGuide} onClose={() => setSelectedId(null)} />
    </div>
  );
}
