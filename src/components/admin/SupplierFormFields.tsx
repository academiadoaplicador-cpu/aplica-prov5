import { useState } from 'react';
import { Search } from 'lucide-react';
import { formatCnpj, isValidCnpj, digitsOnlyCnpj } from '../../utils/cnpj';
import { Badge, Button, Field, Input } from '../ui';
import { registrationStatusTone, ToggleField } from './supplierAdminUi';
import { supplierService } from '../../services/supplierService';
import type { CnpjLookupResult, SupplierPartner } from '../../types';

export interface SupplierFormValues {
  legalName: string;
  tradeName: string;
  cnpj: string;
  address: string;
  registrationStatus: string;
  partners: SupplierPartner[];
  email: string;
  isActive: boolean;
}

interface SupplierFormFieldsProps {
  values: SupplierFormValues;
  onChange: (values: SupplierFormValues) => void;
  onCnpjLoaded?: (result: CnpjLookupResult) => void;
  /** Layout mais compacto na tela de detalhe (sócios ficam em seção separada). */
  variant?: 'default' | 'detail';
}

function TextField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  hint,
  required,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} required={required} className={className}>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </Field>
  );
}

export function supplierFormValuesFromSupplier(supplier: {
  legalName: string;
  tradeName?: string;
  cnpj: string;
  address?: string;
  registrationStatus?: string;
  partners?: SupplierPartner[];
  email?: string;
  isActive: boolean;
}): SupplierFormValues {
  return {
    legalName: supplier.legalName,
    tradeName: supplier.tradeName || '',
    cnpj: formatCnpj(supplier.cnpj),
    address: supplier.address || '',
    registrationStatus: supplier.registrationStatus || '',
    partners: supplier.partners || [],
    email: supplier.email || '',
    isActive: supplier.isActive,
  };
}

export function validateSupplierForm(values: SupplierFormValues): string | null {
  if (!values.legalName.trim()) return 'Razão social é obrigatória';
  if (!isValidCnpj(values.cnpj)) return 'CNPJ inválido';
  if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    return 'E-mail inválido';
  }
  return null;
}

function CadastralSummary({
  values,
  showPartners,
}: {
  values: SupplierFormValues;
  showPartners: boolean;
}) {
  const hasData =
    values.registrationStatus.trim() ||
    values.address.trim() ||
    (showPartners && values.partners.length > 0);

  if (!hasData) return null;

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-4 space-y-4">
      <p className="text-sm font-semibold text-slate-200">Dados da Receita Federal</p>

      <dl className="grid grid-cols-1 sm:grid-cols-[150px_minmax(0,1fr)] gap-x-4 gap-y-1 sm:gap-y-3 text-sm">
        {values.registrationStatus.trim() && (
          <>
            <dt className="text-slate-400">Situação cadastral</dt>
            <dd className="mb-2 sm:mb-0">
              <Badge tone={registrationStatusTone(values.registrationStatus)} dot>
                {values.registrationStatus}
              </Badge>
            </dd>
          </>
        )}

        {values.address.trim() && (
          <>
            <dt className="text-slate-400">Endereço</dt>
            <dd className="mb-2 sm:mb-0 text-slate-200 leading-relaxed">{values.address}</dd>
          </>
        )}

        {showPartners && values.partners.length > 0 && (
          <>
            <dt className="text-slate-400">Sócios</dt>
            <dd>
              <ul className="space-y-1">
                {values.partners.map((partner, index) => (
                  <li
                    key={`${partner.name}-${index}`}
                    className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2"
                  >
                    <span className="text-slate-200">{partner.name}</span>
                    {partner.role && <span className="text-xs text-slate-500">{partner.role}</span>}
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
      </dl>
    </div>
  );
}

export default function SupplierFormFields({
  values,
  onChange,
  onCnpjLoaded,
  variant = 'default',
}: SupplierFormFieldsProps) {
  const [cnpjTouched, setCnpjTouched] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const isDetail = variant === 'detail';

  const cnpjDigits = digitsOnlyCnpj(values.cnpj);
  const cnpjInvalid = cnpjTouched && cnpjDigits.length === 14 && !isValidCnpj(values.cnpj);
  const canLookup = cnpjDigits.length === 14 && isValidCnpj(values.cnpj) && !lookupLoading;

  const handleLookup = async () => {
    if (!canLookup) return;
    setLookupError(null);
    setLookupLoading(true);
    try {
      const result = await supplierService.lookupCnpj(values.cnpj);
      onChange({
        ...values,
        legalName: result.legalName,
        tradeName: result.tradeName,
        address: result.address,
        registrationStatus: result.registrationStatus,
        partners: result.partners,
        email: values.email.trim() || result.email || '',
      });
      onCnpjLoaded?.(result);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Erro ao consultar CNPJ');
    } finally {
      setLookupLoading(false);
    }
  };

  const hasProfile =
    values.address.trim() ||
    values.registrationStatus.trim() ||
    values.partners.length > 0 ||
    values.tradeName.trim();

  return (
    <div className="space-y-5">
      {/* CNPJ + consulta */}
      <Field
        label="CNPJ"
        htmlFor="supplier-cnpj"
        required
        error={cnpjInvalid ? 'CNPJ inválido' : lookupError}
        hint="A consulta preenche razão social, endereço e sócios (Brasil API)."
      >
        <div className="flex flex-col sm:flex-row gap-2 md:max-w-[calc(50%-0.5rem)] lg:max-w-xl">
          <Input
            id="supplier-cnpj"
            type="text"
            inputMode="numeric"
            value={values.cnpj}
            onChange={(e) => onChange({ ...values, cnpj: formatCnpj(e.target.value) })}
            onBlur={() => setCnpjTouched(true)}
            placeholder="00.000.000/0000-00"
            maxLength={18}
            aria-invalid={cnpjInvalid || undefined}
            className="min-w-0 tabular-nums sm:flex-1"
          />
          <Button
            variant="secondary"
            onClick={() => void handleLookup()}
            disabled={!canLookup}
            loading={lookupLoading}
            icon={<Search />}
            title="Consultar dados do CNPJ"
            className="shrink-0"
          >
            Consultar CNPJ
          </Button>
        </div>
      </Field>

      {/* Identificação */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField
          label="Razão social"
          required
          value={values.legalName}
          onChange={(legalName) => onChange({ ...values, legalName })}
          placeholder="Nome legal da empresa"
        />
        <TextField
          label="Nome fantasia"
          value={values.tradeName}
          onChange={(tradeName) => onChange({ ...values, tradeName })}
          placeholder="Nome comercial"
        />
        <TextField
          label="E-mail"
          type="email"
          value={values.email}
          onChange={(email) => onChange({ ...values, email })}
          placeholder="contato@fornecedor.com"
          hint="Opcional. Preenchido pela consulta quando a Receita informa."
        />
      </div>

      {hasProfile && <CadastralSummary values={values} showPartners={!isDetail} />}

      <ToggleField
        checked={values.isActive}
        onChange={(isActive) => onChange({ ...values, isActive })}
        label="Fornecedor ativo"
        description="Fornecedores inativos não aparecem para as oficinas no orçamento."
      />
    </div>
  );
}
