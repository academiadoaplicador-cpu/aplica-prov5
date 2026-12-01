import { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { SupplierContactInput } from '../../types';
import { BRAZILIAN_UF } from '../../constants/brazilianStates';
import { PhoneInput, phoneValueFromStored, type PhoneInputValue } from '../PhoneInput';
import { cn } from '../../lib/utils';
import { Button, Field, Input, Select, inputClass } from '../ui';
import { digitsOnly, isValidWhatsAppPhone } from '../../utils/phone';

export type SupplierContactDraft = SupplierContactInput & {
  phone: PhoneInputValue;
};

export function emptyContactDraft(): SupplierContactDraft {
  return {
    city: '',
    state: 'SP',
    whatsapp: '',
    phone: {
      countryCode: '+55',
      national: '',
      formatted: '',
      stored: '',
    },
  };
}

export function contactsToDrafts(contacts: SupplierContactInput[]): SupplierContactDraft[] {
  if (contacts.length === 0) return [emptyContactDraft()];
  return contacts.map((contact) => ({
    ...contact,
    phone: phoneValueFromStored(contact.whatsapp),
  }));
}

export function draftsToContacts(drafts: SupplierContactDraft[]): SupplierContactInput[] {
  return drafts
    .map((draft) => ({
      id: draft.id,
      city: draft.city.trim(),
      state: draft.state.trim().toUpperCase(),
      whatsapp: draft.phone.stored || digitsOnly(draft.phone.national),
    }))
    .filter((contact) => contact.city && contact.state && digitsOnly(contact.whatsapp).length >= 7);
}

export function validateContactDrafts(drafts: SupplierContactDraft[]): string | null {
  if (drafts.length === 0) return 'Cadastre ao menos um contato WhatsApp';

  for (let i = 0; i < drafts.length; i++) {
    const draft = drafts[i];
    if (!draft.city.trim()) return `Contato ${i + 1}: informe a cidade`;
    if (!draft.state.trim()) return `Contato ${i + 1}: informe o estado (UF)`;
    if (!isValidWhatsAppPhone(draft.phone.countryCode, draft.phone.national)) {
      return draft.phone.countryCode === '+55'
        ? `Contato ${i + 1}: WhatsApp inválido (DDD + 8 ou 9 dígitos)`
        : `Contato ${i + 1}: WhatsApp inválido (informe de 6 a 14 dígitos após o código do país)`;
    }
  }

  return null;
}

/** Aproxima o PhoneInput (componente compartilhado) do visual dos controles de `ui/`. */
const phoneWrapperClass =
  '[&>select]:w-[6.5rem] [&>select]:rounded-lg [&>select]:border-slate-700/80 [&>select]:bg-slate-950/60 [&>select]:text-sm ' +
  '[&>select]:focus:outline-none [&>select]:focus:border-brand-500 [&>select]:focus:ring-3 [&>select]:focus:ring-brand-500/20';
const phoneInputClass = cn(inputClass, 'flex-1 min-w-0 focus:ring-3 focus:border-brand-500 placeholder:text-slate-500');

interface SupplierContactsEditorProps {
  contacts: SupplierContactDraft[];
  onChange: (contacts: SupplierContactDraft[]) => void;
  hideHeader?: boolean;
  layout?: 'stack' | 'grid';
}

export default function SupplierContactsEditor({
  contacts,
  onChange,
  hideHeader = false,
  layout = 'stack',
}: SupplierContactsEditorProps) {
  const groupedHint = useMemo(
    () => 'Os contatos aparecem no orçamento agrupados por cidade e estado.',
    [],
  );

  const updateContact = (index: number, patch: Partial<SupplierContactDraft>) => {
    onChange(contacts.map((contact, i) => (i === index ? { ...contact, ...patch } : contact)));
  };

  const updatePhone = (index: number, phone: PhoneInputValue) => {
    updateContact(index, {
      phone,
      whatsapp: phone.stored || digitsOnly(phone.national),
    });
  };

  const addContact = () => {
    onChange([...contacts, emptyContactDraft()]);
  };

  const removeContact = (index: number) => {
    if (contacts.length <= 1) return;
    onChange(contacts.filter((_, i) => i !== index));
  };

  const addButton = (
    <Button variant="secondary" size="sm" icon={<Plus />} onClick={addContact}>
      Adicionar número
    </Button>
  );

  return (
    <div className="space-y-4">
      {!hideHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-slate-200">Contatos WhatsApp</h4>
            <p className="mt-0.5 text-xs text-slate-500">{groupedHint}</p>
          </div>
          {addButton}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">{groupedHint}</p>
          {addButton}
        </div>
      )}

      <div
        className={cn(
          layout === 'grid'
            ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'
            : 'space-y-3',
        )}
      >
        {contacts.map((contact, index) => (
          <div
            key={contact.id ?? `contact-${index}`}
            className="rounded-lg border border-slate-800 bg-slate-950/40 p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 min-h-8">
              <p className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <span className="grid place-items-center size-6 rounded-md bg-slate-800 text-xs font-semibold text-slate-300 tabular-nums">
                  {index + 1}
                </span>
                {contact.city.trim() ? `${contact.city.trim()} · ${contact.state}` : `Contato ${index + 1}`}
              </p>
              {contacts.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeContact(index)}
                  aria-label="Remover contato"
                  title="Remover contato"
                  className="hover:text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 />
                </Button>
              )}
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
              <Field label="Cidade" required>
                <Input
                  type="text"
                  value={contact.city}
                  onChange={(e) => updateContact(index, { city: e.target.value })}
                  placeholder="Ex.: São Paulo"
                />
              </Field>

              <Field label="UF" required>
                <Select
                  value={contact.state}
                  onChange={(e) => updateContact(index, { state: e.target.value })}
                  aria-label="Estado (UF)"
                >
                  {BRAZILIAN_UF.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="WhatsApp" required>
              <PhoneInput
                value={contact.phone}
                onChange={(phone) => updatePhone(index, phone)}
                className={phoneWrapperClass}
                inputClassName={phoneInputClass}
              />
            </Field>
          </div>
        ))}
      </div>
    </div>
  );
}
