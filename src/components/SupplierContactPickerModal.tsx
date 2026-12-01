import { ChevronRight, MapPin, X } from 'lucide-react';
import { Supplier, SupplierContact } from '../types';
import { formatContactLocation } from '../constants/brazilianStates';
import { cn } from '../lib/utils';
import { dialogPanelClass, overlayClass } from './ui';

interface SupplierContactPickerModalProps {
  supplier: Supplier;
  onSelect: (contact: SupplierContact) => void;
  onClose: () => void;
}

function groupContacts(contacts: SupplierContact[]) {
  const groups = new Map<string, SupplierContact[]>();

  for (const contact of contacts) {
    const state = contact.state.trim().toUpperCase() || '—';
    const list = groups.get(state) ?? [];
    list.push(contact);
    groups.set(state, list);
  }

  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
}

export default function SupplierContactPickerModal({
  supplier,
  onSelect,
  onClose,
}: SupplierContactPickerModalProps) {
  const groups = groupContacts(supplier.contacts);

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <button type="button" aria-label="Fechar" className={cn(overlayClass, 'z-auto absolute')} onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="supplier-picker-title"
        className={cn(dialogPanelClass, 'sm:max-w-md max-h-[min(85dvh,560px)] flex flex-col')}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-4 border-b border-slate-800">
          <div className="min-w-0">
            <h2 id="supplier-picker-title" className="text-base font-semibold text-white truncate">
              {supplier.legalName}
            </h2>
            <p className="mt-1 text-sm text-slate-400">Escolha o contato da sua região para abrir o WhatsApp.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mr-1.5 -mt-1 grid place-items-center size-10 sm:size-8 shrink-0 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {groups.map(([state, contacts]) => (
            <div key={state}>
              <h3 className="text-sm font-semibold text-slate-200 mb-2">
                {state === 'NA' || state === '—' ? 'Região não informada' : state}
              </h3>
              <ul className="space-y-2">
                {contacts.map((contact) => (
                  <li key={contact.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(contact)}
                      className="group w-full flex items-center gap-3 px-3 py-3 rounded-lg border border-slate-800 bg-slate-950/60 text-left transition-colors hover:border-slate-700 hover:bg-slate-800/50 focus-visible:outline-2 focus-visible:outline-brand-500"
                    >
                      <span className="grid place-items-center size-9 shrink-0 rounded-lg bg-slate-800/80 text-slate-300">
                        <MapPin size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-white truncate">
                          {formatContactLocation(contact.city, contact.state)}
                        </span>
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-slate-600 group-hover:text-slate-300" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
