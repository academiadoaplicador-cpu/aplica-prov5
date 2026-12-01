import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Vehicle, VehicleSize } from '../../types';
import SidePanel from '../SidePanel';
import Button from '../ui/Button';
import { Alert } from '../ui/Feedback';
import { Field, Input, Select } from '../ui/Field';
import { VehiclePartsEditor } from './VehicleCatalogTable';

/** Formulário de cadastro e edição de veículo, no painel lateral. */
export default function VehicleFormPanel({
  vehicle,
  isNew,
  onClose,
  onSave,
}: {
  /** Veículo a editar, ou o rascunho de um novo; null fecha o painel. */
  vehicle: Vehicle | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (vehicle: Vehicle) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Vehicle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(vehicle);
    setError(null);
  }, [vehicle]);

  const update = (updates: Partial<Vehicle>) =>
    setDraft((prev) => (prev ? { ...prev, ...updates } : prev));

  const handleSave = async () => {
    if (!draft) return;
    const make = draft.make.trim();
    const model = draft.model.trim();
    const year = draft.year.trim();
    if (!make) return setError('Informe o fabricante.');
    if (!model) return setError('Informe o modelo.');
    if (!year) return setError('Informe o ano.');

    setSaving(true);
    setError(null);
    try {
      await onSave({ ...draft, make, model, year });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar o veículo.');
    } finally {
      setSaving(false);
    }
  };

  const title = draft && !isNew ? `${draft.make} ${draft.model}`.trim() || 'Veículo' : 'Cadastrar veículo';

  return (
    <SidePanel
      open={Boolean(vehicle)}
      onClose={onClose}
      size="lg"
      eyebrow={isNew ? 'Novo veículo' : 'Editar veículo'}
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
            {isNew ? 'Cadastrar veículo' : 'Salvar alterações'}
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
              <Field label="Fabricante" htmlFor="vehicle-make" required>
                <Input id="vehicle-make" value={draft.make} onChange={(e) => update({ make: e.target.value })} placeholder="Ex.: Volkswagen" />
              </Field>
              <Field label="Modelo" htmlFor="vehicle-model" required>
                <Input id="vehicle-model" value={draft.model} onChange={(e) => update({ model: e.target.value })} placeholder="Ex.: Gol" />
              </Field>
              <Field label="Ano" htmlFor="vehicle-year" required>
                <Input
                  id="vehicle-year"
                  value={draft.year}
                  inputMode="numeric"
                  className="tabular-nums"
                  onChange={(e) => update({ year: e.target.value })}
                />
              </Field>
              <Field label="Porte" htmlFor="vehicle-size">
                <Select
                  id="vehicle-size"
                  value={draft.size}
                  onChange={(e) => update({ size: e.target.value as VehicleSize })}
                >
                  {Object.values(VehicleSize).map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </section>
          <div className="h-px bg-slate-800" />
          <VehiclePartsEditor vehicle={draft} onUpdate={(_id, updates) => update(updates)} />
        </div>
      )}
    </SidePanel>
  );
}
