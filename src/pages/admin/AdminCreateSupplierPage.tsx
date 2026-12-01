import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Link2, Mail, MapPin, MessageCircle, Plus, Users } from 'lucide-react';
import { supplierService } from '../../services/supplierService';
import { Material, SupplierProductLink } from '../../types';
import { ROUTES } from '../../routes/paths';
import { databaseService } from '../../services/databaseService';
import { isValidWhatsAppPhone } from '../../utils/phone';
import SupplierFormFields, {
  validateSupplierForm,
  type SupplierFormValues,
} from '../../components/admin/SupplierFormFields';
import SupplierProductLinksEditor from '../../components/admin/SupplierProductLinksEditor';
import SupplierContactsEditor, {
  draftsToContacts,
  emptyContactDraft,
  validateContactDrafts,
  type SupplierContactDraft,
} from '../../components/admin/SupplierContactsEditor';
import {
  registrationStatusTone,
  SupplierAdminBackLink,
  SupplierPartnersTable,
} from '../../components/admin/supplierAdminUi';
import {
  Alert,
  Badge,
  Button,
  buttonClass,
  Card,
  CardBody,
  CardHeader,
  PageHeader,
  Tabs,
  type TabItem,
} from '../../components/ui';
import { digitsOnlyCnpj, formatCnpj } from '../../utils/cnpj';
import { cn } from '../../lib/utils';
import type { CnpjLookupResult } from '../../types';

type CreateTab = 'empresa' | 'contatos' | 'vinculos';

function supplierPayloadFromValues(values: SupplierFormValues) {
  return {
    legalName: values.legalName.trim(),
    tradeName: values.tradeName.trim() || undefined,
    cnpj: digitsOnlyCnpj(values.cnpj),
    address: values.address.trim() || undefined,
    registrationStatus: values.registrationStatus.trim() || undefined,
    partners: values.partners.length > 0 ? values.partners : undefined,
    email: values.email.trim() || undefined,
    isActive: values.isActive,
  };
}

export default function AdminCreateSupplierPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<CreateTab>('empresa');
  const [materials, setMaterials] = useState<Material[]>([]);
  const [productLinks, setProductLinks] = useState<SupplierProductLink[]>([]);
  const [contactDrafts, setContactDrafts] = useState<SupplierContactDraft[]>([emptyContactDraft()]);
  const [values, setValues] = useState<SupplierFormValues>({
    legalName: '',
    tradeName: '',
    cnpj: '',
    address: '',
    registrationStatus: '',
    partners: [],
    email: '',
    isActive: true,
  });

  const handleCnpjLoaded = (result: CnpjLookupResult) => {
    if (!result.city || !result.state) return;
    setContactDrafts((drafts) => {
      if (drafts.length !== 1) return drafts;
      const first = drafts[0];
      if (first.city.trim() || first.whatsapp.trim()) return drafts;
      return [{ ...first, city: result.city!, state: result.state! }];
    });
  };

  useEffect(() => {
    databaseService.getMaterials().then(setMaterials);
  }, []);

  const contactCount = contactDrafts.filter(
    (c) => c.city.trim() && c.state.trim() && isValidWhatsAppPhone(c.phone.countryCode, c.phone.national),
  ).length;

  const hasPreview = Boolean(values.legalName.trim() || values.cnpj.replace(/\D/g, '').length === 14);

  const handleSubmit = async () => {
    setError(null);

    const validationError = validateSupplierForm(values);
    if (validationError) {
      setError(validationError);
      setTab('empresa');
      return;
    }

    const contactsError = validateContactDrafts(contactDrafts);
    if (contactsError) {
      setError(contactsError);
      setTab('contatos');
      return;
    }

    setLoading(true);
    try {
      const created = await supplierService.createSupplier({
        ...supplierPayloadFromValues(values),
        contacts: draftsToContacts(contactDrafts),
        productLinks,
      });
      navigate(ROUTES.admin.supplier(created.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar fornecedor');
    } finally {
      setLoading(false);
    }
  };

  const tabItems: TabItem<CreateTab>[] = [
    { value: 'empresa', label: 'Empresa', icon: <Building2 /> },
    { value: 'contatos', label: 'WhatsApp', icon: <MessageCircle />, count: contactCount },
    { value: 'vinculos', label: 'Marcas e linhas', icon: <Link2 />, count: productLinks.length },
  ];

  const submitButton = (
    <Button variant="primary" icon={<Plus />} loading={loading} onClick={() => void handleSubmit()}>
      {loading ? 'Cadastrando…' : 'Cadastrar fornecedor'}
    </Button>
  );

  return (
    <div className="w-full space-y-6">
      <PageHeader
        eyebrow={<SupplierAdminBackLink />}
        title={values.legalName.trim() || 'Novo fornecedor'}
        description={values.tradeName.trim() || undefined}
        actions={submitButton}
        footer={
          hasPreview || values.address.trim() || values.email.trim() ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400">
              {values.cnpj.replace(/\D/g, '').length === 14 && (
                <span className="tabular-nums text-slate-300">{formatCnpj(values.cnpj)}</span>
              )}
              {values.registrationStatus.trim() && (
                <Badge tone={registrationStatusTone(values.registrationStatus)} dot>
                  {values.registrationStatus}
                </Badge>
              )}
              {values.address.trim() && (
                <span className="inline-flex items-start gap-1.5 min-w-0">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-slate-500" />
                  <span className="leading-snug">{values.address}</span>
                </span>
              )}
              {values.email.trim() && (
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Mail size={14} className="shrink-0 text-slate-500" />
                  <span className="break-all">{values.email}</span>
                </span>
              )}
            </div>
          ) : undefined
        }
      />

      <Tabs<CreateTab> items={tabItems} value={tab} onChange={setTab} aria-label="Seções do cadastro" />

      {error && <Alert tone="danger">{error}</Alert>}

      {tab === 'empresa' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
          <Card className={cn(values.partners.length > 0 ? 'xl:col-span-7' : 'xl:col-span-12')}>
            <CardHeader icon={<Building2 />} title="Dados da empresa" />
            <CardBody>
              <SupplierFormFields
                values={values}
                onChange={setValues}
                onCnpjLoaded={handleCnpjLoaded}
                variant="detail"
              />
            </CardBody>
          </Card>

          {values.partners.length > 0 && (
            <Card className="xl:col-span-5 self-start overflow-hidden">
              <CardHeader icon={<Users />} title="Quadro societário" />
              <SupplierPartnersTable partners={values.partners} />
            </Card>
          )}
        </div>
      )}

      {tab === 'contatos' && (
        <Card>
          <CardHeader icon={<MessageCircle />} title="Contatos WhatsApp" />
          <CardBody>
            <SupplierContactsEditor contacts={contactDrafts} onChange={setContactDrafts} hideHeader layout="grid" />
          </CardBody>
        </Card>
      )}

      {tab === 'vinculos' && (
        <Card>
          <CardHeader icon={<Link2 />} title="Marcas e linhas" />
          <CardBody>
            <SupplierProductLinksEditor
              materials={materials}
              links={productLinks}
              onChange={setProductLinks}
              hideHeader
              layout="grid"
            />
          </CardBody>
        </Card>
      )}

      {/* Barra de ações */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-400">
          <span className="text-slate-200 font-medium">Obrigatórios:</span> CNPJ, razão social e ao menos um WhatsApp.
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Link to={ROUTES.admin.suppliers} className={buttonClass('ghost')}>
            Cancelar
          </Link>
          {submitButton}
        </div>
      </div>
    </div>
  );
}
