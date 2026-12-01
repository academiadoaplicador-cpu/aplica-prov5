import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Appliance } from '../../types';
import { cn } from '../../lib/utils';
import SidePanel from '../SidePanel';
import Button from '../ui/Button';
import { Alert } from '../ui/Feedback';
import { Field, Input, inputClass } from '../ui/Field';

type Dimension = 'width' | 'height' | 'depth';

const DIMENSIONS: { field: Dimension; label: string }[] = [
  { field: 'width', label: 'Largura (m) *' },
  { field: 'height', label: 'Altura (m) *' },
  { field: 'depth', label: 'Profundidade (m) *' },
];

function formatDimension(value: number): string {
  return value > 0 ? String(value).replace('.', ',') : '';
}

/** Formulário de cadastro e edição de eletrodoméstico, no painel lateral. */
export default function ApplianceFormPanel({
  appliance,
  isNew,
  onClose,
  onSave,
}: {
  /** Eletro a editar, ou o rascunho de um novo; null fecha o painel. */
  appliance: Appliance | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (appliance: Appliance) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Appliance | null>(null);
  // Medidas digitadas como texto, para aceitar vírgula.
  const [dims, setDims] = useState<Record<Dimension, string>>({ width: '', height: '', depth: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(appliance);
    setDims({
      width: appliance ? formatDimension(appliance.width) : '',
      height: appliance ? formatDimension(appliance.height) : '',
      depth: appliance ? formatDimension(appliance.depth) : '',
    });
    setError(null);
  }, [appliance]);

  const update = (updates: Partial<Appliance>) =>
    setDraft((prev) => (prev ? { ...prev, ...updates } : prev));

  const handleSave = async () => {
    if (!draft) return;
    const make = draft.make.trim();
    const model = draft.model.trim();
    const type = draft.type.trim();
    if (!make) return setError('Informe a marca.');
    if (!model) return setError('Informe o modelo.');
    if (!type) return setError('Informe o tipo (ex.: Geladeira).');

    const parsed = {} as Record<Dimension, number>;
    for (const { field, label } of DIMENSIONS) {
      const value = parseFloat(dims[field].trim().replace(',', '.'));
      if (!Number.isFinite(value) || value <= 0) {
        return setError(`Informe ${label.replace(' *', '').toLowerCase()} maior que zero.`);
      }
      parsed[field] = value;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({ ...draft, make, model, type, ...parsed });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar o eletrodoméstico.');
    } finally {
      setSaving(false);
    }
  };

  const title =
    draft && !isNew ? `${draft.make} ${draft.model}`.trim() || 'Eletrodoméstico' : 'Cadastrar eletro';

  return (
    <SidePanel
      open={Boolean(appliance)}
      onClose={onClose}
      eyebrow={isNew ? 'Novo eletrodoméstico' : 'Editar eletrodoméstico'}
      title={title}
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
            {isNew ? 'Cadastrar eletro' : 'Salvar alterações'}
          </Button>
        </>
      }
    >
      {draft && (
        <div className="space-y-7">
          {error && <Alert tone="danger">{error}</Alert>}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">Identificação</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Marca" htmlFor="appliance-make" required>
                <Input id="appliance-make" value={draft.make} onChange={(e) => update({ make: e.target.value })} placeholder="Ex.: Brastemp" />
              </Field>
              <Field label="Modelo" htmlFor="appliance-model" required>
                <Input id="appliance-model" value={draft.model} onChange={(e) => update({ model: e.target.value })} />
              </Field>
              <Field
                label="Tipo"
                htmlFor="appliance-type"
                required
                hint="Ex.: Geladeira, Fogão, Lava-louças"
                className="sm:col-span-2"
              >
                <Input id="appliance-type" value={draft.type} onChange={(e) => update({ type: e.target.value })} />
              </Field>
            </div>
          </section>
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-200">Dimensões</h3>
              <p className="text-xs text-slate-500 mt-0.5">Em metros. Aceita vírgula (ex.: 0,70).</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {DIMENSIONS.map(({ field, label }) => (
                <Field key={field} label={label.replace(' (m) *', '')} htmlFor={`appliance-${field}`} required>
                  <div className="relative">
                    <input
                      id={`appliance-${field}`}
                      value={dims[field]}
                      inputMode="decimal"
                      placeholder="0,00"
                      onChange={(e) => setDims((prev) => ({ ...prev, [field]: e.target.value }))}
                      className={cn(inputClass, 'pr-8 tabular-nums')}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
                      m
                    </span>
                  </div>
                </Field>
              ))}
            </div>
          </section>
        </div>
      )}
    </SidePanel>
  );
}
