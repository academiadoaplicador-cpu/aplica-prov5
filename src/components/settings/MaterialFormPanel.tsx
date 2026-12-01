import { useEffect, useState, type ReactNode } from 'react';
import { Check, Save } from 'lucide-react';
import { Material, MaterialType } from '../../types';
import { cn } from '../../lib/utils';
import { getMaterialRollOptions, parseLengthValues, parseWidthValues } from '../../utils/materialRoll';
import SidePanel from '../SidePanel';
import Button from '../ui/Button';
import { Alert } from '../ui/Feedback';
import { Field, Select, Textarea, inputClass } from '../ui/Field';

const MATERIAL_TYPES: MaterialType[] = ['Cast', 'Calandrado', 'PPF', 'Poliéster'];
const RECOMMENDATIONS = ['Automotivo', 'Eletrodomésticos', 'Móveis', 'Parede', 'Sinalização'];

/** Campos digitados como texto, para aceitar vírgula e listas com ";". */
interface MaterialDraft {
  material: Material;
  price: string;
  difficulty: string;
  rollWidths: string;
  rollLengths: string;
}

function formatList(values: number[]): string {
  return values.map((n) => String(n).replace('.', ',')).join('; ');
}

function toDraft(material: Material): MaterialDraft {
  const roll = getMaterialRollOptions(material);
  return {
    material,
    price: String(material.pricePerM2).replace('.', ','),
    difficulty:
      material.applicationDifficulty != null
        ? String(material.applicationDifficulty).replace('.', ',')
        : '',
    rollWidths: formatList(roll.widths),
    rollLengths: formatList(roll.lengths),
  };
}

function parseDecimal(raw: string): number {
  return parseFloat(raw.trim().replace(',', '.'));
}

/** Formulário de cadastro e edição de material, no painel lateral. */
export default function MaterialFormPanel({
  material,
  isNew,
  onClose,
  onSave,
}: {
  /** Material a editar, ou o rascunho de um novo; null fecha o painel. */
  material: Material | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (material: Material) => Promise<void>;
}) {
  const [draft, setDraft] = useState<MaterialDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(material ? toDraft(material) : null);
    setError(null);
  }, [material]);

  const m = draft?.material;
  const update = (updates: Partial<Material>) =>
    setDraft((prev) => (prev ? { ...prev, material: { ...prev.material, ...updates } } : prev));
  const setText = (field: Exclude<keyof MaterialDraft, 'material'>, value: string) =>
    setDraft((prev) => (prev ? { ...prev, [field]: value } : prev));

  const toggleRecommendation = (rec: string) => {
    if (!m) return;
    const current = m.recommendedFor;
    update({
      recommendedFor: current.includes(rec) ? current.filter((r) => r !== rec) : [...current, rec],
    });
  };

  const handleSave = async () => {
    if (!draft || !m) return;
    const name = m.name.trim();
    const brand = m.brand.trim();
    const price = parseDecimal(draft.price);
    if (!name) return setError('Informe o nome do produto.');
    if (!brand) return setError('Informe a marca.');
    if (!Number.isFinite(price) || price < 0) return setError('Informe um preço por m² válido.');

    const difficulty = parseDecimal(draft.difficulty);
    const widths = parseWidthValues(draft.rollWidths);
    const lengths = parseLengthValues(draft.rollLengths);

    setSaving(true);
    setError(null);
    try {
      await onSave({
        ...m,
        name,
        brand,
        line: m.line.trim(),
        colorTexture: m.colorTexture.trim(),
        pricePerM2: price,
        applicationDifficulty: Number.isFinite(difficulty) ? difficulty : undefined,
        rollWidthsM: widths.length > 0 ? widths : undefined,
        rollLengthsM: lengths.length > 0 ? lengths : undefined,
        rollWidthM: widths.length > 0 ? Math.max(...widths) : undefined,
        rollLengthM: lengths.length > 0 ? Math.max(...lengths) : undefined,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar o material.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SidePanel
      open={Boolean(material)}
      onClose={onClose}
      eyebrow={isNew ? 'Novo material' : 'Editar material'}
      title={isNew ? 'Cadastrar material' : m?.name || 'Material'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            icon={<Save />}
            loading={saving}
            onClick={() => void handleSave()}
          >
            {isNew ? 'Cadastrar material' : 'Salvar alterações'}
          </Button>
        </>
      }
    >
      {draft && m && (
        <div className="space-y-7">
          {error && <Alert tone="danger">{error}</Alert>}

          <FormSection title="Identificação">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                id="material-name"
                label="Nome / produto"
                required
                value={m.name}
                onChange={(v) => update({ name: v })}
                className="sm:col-span-2"
              />
              <TextField id="material-brand" label="Marca" required value={m.brand} onChange={(v) => update({ brand: v })} />
              <TextField id="material-line" label="Linha" value={m.line} onChange={(v) => update({ line: v })} />
              <Field label="Tipo" htmlFor="material-type">
                <Select
                  id="material-type"
                  value={m.type}
                  onChange={(e) => update({ type: e.target.value as MaterialType })}
                >
                  {MATERIAL_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              </Field>
              <TextField
                id="material-color"
                label="Cor / textura"
                value={m.colorTexture}
                onChange={(v) => update({ colorTexture: v })}
              />
            </div>
          </FormSection>

          <FormSection title="Preço e aplicação">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                id="material-price"
                label="Preço por m²"
                required
                value={draft.price}
                onChange={(v) => setText('price', v)}
                inputMode="decimal"
                prefix="R$"
                suffix="/m²"
              />
              <TextField
                id="material-durability"
                label="Durabilidade"
                value={m.durability}
                onChange={(v) => update({ durability: v })}
                placeholder="Ex.: 5 anos"
              />
              <TextField
                id="material-difficulty"
                label="Dificuldade de aplicação"
                value={draft.difficulty}
                onChange={(v) => setText('difficulty', v)}
                inputMode="decimal"
                hint="Grau de 1 a 3 (ex.: 1,3)"
              />
            </div>
          </FormSection>

          <FormSection title="Rolo" description="Usado no plano de corte dos orçamentos.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                id="material-roll-widths"
                label="Larguras (m)"
                value={draft.rollWidths}
                onChange={(v) => setText('rollWidths', v)}
                placeholder="1,52; 1,22"
                hint="Separe por ponto e vírgula"
              />
              <TextField
                id="material-roll-lengths"
                label="Comprimentos (m)"
                value={draft.rollLengths}
                onChange={(v) => setText('rollLengths', v)}
                placeholder="25; 50"
                hint="Separe por ponto e vírgula"
              />
            </div>
          </FormSection>

          <FormSection title="Recomendado para">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Recomendado para">
              {RECOMMENDATIONS.map((rec) => {
                const active = m.recommendedFor.includes(rec);
                return (
                  <button
                    key={rec}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleRecommendation(rec)}
                    className={cn(
                      'inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-sm font-medium transition-colors',
                      active
                        ? 'border-brand-500/50 bg-brand-500/10 text-brand-200'
                        : 'border-slate-700/80 bg-slate-950/60 text-slate-400 hover:text-white hover:border-slate-600',
                    )}
                  >
                    {active && <Check size={14} className="text-brand-400" />}
                    {rec}
                  </button>
                );
              })}
            </div>
          </FormSection>

          <Field label="Detalhes" htmlFor="material-details" hint="Observações internas sobre o produto.">
            <Textarea
              id="material-details"
              rows={4}
              value={m.details ?? ''}
              onChange={(e) => update({ details: e.target.value })}
            />
          </Field>
        </div>
      )}
    </SidePanel>
  );
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
        {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  required,
  placeholder,
  inputMode,
  prefix,
  suffix,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  required?: boolean;
  placeholder?: string;
  inputMode?: 'decimal' | 'text';
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint} required={required} className={className}>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
            {prefix}
          </span>
        )}
        <input
          id={id}
          value={value}
          inputMode={inputMode}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClass, prefix && 'pl-10', suffix && 'pr-12', inputMode === 'decimal' && 'tabular-nums')}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
            {suffix}
          </span>
        )}
      </div>
    </Field>
  );
}
