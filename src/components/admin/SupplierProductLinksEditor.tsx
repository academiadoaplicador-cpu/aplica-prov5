import { useMemo } from 'react';
import { Plus, Star, Trash2 } from 'lucide-react';
import { Material, SupplierProductLink } from '../../types';
import { getMaterialBrands, getMaterialLinesForBrand } from '../../utils/materialSelection';
import { cn } from '../../lib/utils';
import { Button, Field, Select } from '../ui';

interface SupplierProductLinksEditorProps {
  materials: Material[];
  links: SupplierProductLink[];
  onChange: (links: SupplierProductLink[]) => void;
  hideHeader?: boolean;
  layout?: 'stack' | 'grid';
  /** Mostra a estrela de fornecedor principal (só o admin decide isso). */
  allowPrimary?: boolean;
}

function linkKey(brand: string, line: string): string {
  return `${brand}::${line}`;
}

function findNextAvailablePair(
  materials: Material[],
  brands: string[],
  existingLinks: SupplierProductLink[],
): { brand: string; line: string } | null {
  const used = new Set(existingLinks.map((l) => linkKey(l.brand, l.line)));

  for (const brand of brands) {
    const lines = getMaterialLinesForBrand(materials, brand);
    for (const line of lines) {
      if (!used.has(linkKey(brand, line))) {
        return { brand, line };
      }
    }
  }

  return null;
}

export default function SupplierProductLinksEditor({
  materials,
  links,
  onChange,
  hideHeader = false,
  layout = 'stack',
  allowPrimary = true,
}: SupplierProductLinksEditorProps) {
  const brands = useMemo(() => getMaterialBrands(materials), [materials]);
  const canAddMore = useMemo(
    () => findNextAvailablePair(materials, brands, links) !== null,
    [materials, brands, links],
  );

  const addLink = () => {
    const next = findNextAvailablePair(materials, brands, links);
    if (!next) return;
    onChange([
      ...links,
      { brand: next.brand, line: next.line, isPrimary: allowPrimary && links.length === 0 },
    ]);
  };

  const updateLink = (index: number, patch: Partial<SupplierProductLink>) => {
    const next = links.map((link, i) => {
      if (i !== index) {
        if (patch.isPrimary && link.brand === links[index].brand && link.line === links[index].line) {
          return { ...link, isPrimary: false };
        }
        return link;
      }
      const updated = { ...link, ...patch };
      if (patch.brand && patch.brand !== link.brand) {
        const lines = getMaterialLinesForBrand(materials, patch.brand);
        updated.line = lines[0] || '';
      }
      return updated;
    });

    if (patch.isPrimary) {
      const target = next[index];
      for (let i = 0; i < next.length; i++) {
        if (i === index) continue;
        if (next[i].brand === target.brand && next[i].line === target.line) {
          next[i] = { ...next[i], isPrimary: false };
        }
      }
    }

    onChange(next);
  };

  const removeLink = (index: number) => {
    onChange(links.filter((_, i) => i !== index));
  };

  const setPrimary = (index: number) => {
    const target = links[index];
    onChange(
      links.map((link, i) => {
        if (link.brand === target.brand && link.line === target.line) {
          return { ...link, isPrimary: i === index };
        }
        return link;
      }),
    );
  };

  if (brands.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950/40 px-4 py-6 text-center">
        <p className="text-sm font-medium text-slate-200">Catálogo de materiais vazio</p>
        <p className="mt-1 text-sm text-slate-400">Cadastre materiais no catálogo antes de vincular fornecedores.</p>
      </div>
    );
  }

  const addButton = (
    <Button variant="secondary" size="sm" icon={<Plus />} onClick={addLink} disabled={!canAddMore}>
      Adicionar vínculo
    </Button>
  );

  const isGrid = layout === 'grid';

  return (
    <div className="space-y-4">
      {!hideHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-slate-200">Marcas e linhas atendidas</h4>
            {allowPrimary && (
              <p className="mt-0.5 text-xs text-slate-500">
                O fornecedor principal aparece no botão WhatsApp durante o orçamento.
              </p>
            )}
          </div>
          {addButton}
        </div>
      ) : (
        <div className={cn('flex flex-wrap items-center gap-3', allowPrimary ? 'justify-between' : 'justify-end')}>
          {allowPrimary && (
            <p className="text-xs text-slate-500">
              O fornecedor principal (estrela) aparece no botão WhatsApp durante o orçamento.
            </p>
          )}
          {addButton}
        </div>
      )}

      {links.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950/40 px-4 py-6 text-center">
          <p className="text-sm font-medium text-slate-200">Nenhuma marca/linha vinculada</p>
          <p className="mt-1 text-sm text-slate-400">Opcional. Use “Adicionar vínculo” para escolher do catálogo.</p>
        </div>
      ) : (
        <div className={cn(isGrid ? 'grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3' : 'space-y-2')}>
          {links.map((link, index) => {
            const lines = getMaterialLinesForBrand(materials, link.brand);
            return (
              <div
                key={`${link.brand}-${link.line}-${index}`}
                className={cn(
                  'rounded-lg border bg-slate-950/40 p-3 transition-colors',
                  allowPrimary && link.isPrimary ? 'border-brand-500/40' : 'border-slate-800',
                  isGrid
                    ? 'flex flex-col gap-3'
                    : 'grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 sm:items-end',
                )}
              >
                <div className={cn('grid gap-3', isGrid ? 'grid-cols-2' : 'contents')}>
                  <Field label="Marca" className={cn(!isGrid && '[&>label]:sm:sr-only')}>
                    <Select value={link.brand} onChange={(e) => updateLink(index, { brand: e.target.value })}>
                      {brands.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Linha" className={cn(!isGrid && '[&>label]:sm:sr-only')}>
                    <Select value={link.line} onChange={(e) => updateLink(index, { line: e.target.value })}>
                      {lines.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div
                  className={cn(
                    'flex items-center gap-1 shrink-0',
                    isGrid ? 'justify-between border-t border-slate-800/80 pt-3' : 'justify-end',
                  )}
                >
                  {allowPrimary ? (
                    <button
                      type="button"
                      title={link.isPrimary ? 'Fornecedor principal desta marca/linha' : 'Marcar como principal'}
                      aria-pressed={link.isPrimary}
                      onClick={() => setPrimary(index)}
                      className={cn(
                        'inline-flex items-center gap-1.5 h-8 rounded-lg px-2.5 text-xs font-medium transition-colors [&_svg]:size-4',
                        link.isPrimary
                          ? 'bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/25'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/70',
                      )}
                    >
                      <Star className={link.isPrimary ? 'fill-current' : ''} />
                      <span className={cn(!isGrid && 'sr-only')}>{link.isPrimary ? 'Principal' : 'Tornar principal'}</span>
                    </button>
                  ) : (
                    isGrid && <span />
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeLink(index)}
                    aria-label="Remover vínculo"
                    title="Remover vínculo"
                    className="hover:text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!canAddMore && links.length > 0 && (
        <p className="text-xs text-slate-500">Todos os pares marca/linha do catálogo já foram vinculados.</p>
      )}
    </div>
  );
}
