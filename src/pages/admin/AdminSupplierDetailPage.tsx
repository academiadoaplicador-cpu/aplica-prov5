import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Ban,
  Building2,
  CheckCircle2,
  KeySquare,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import { supplierService } from '../../services/supplierService';
import { Material, Supplier, SupplierProductLink } from '../../types';
import { ROUTES } from '../../routes/paths';
import { databaseService } from '../../services/databaseService';
import SupplierFormFields, {
  supplierFormValuesFromSupplier,
  validateSupplierForm,
  type SupplierFormValues,
} from '../../components/admin/SupplierFormFields';
import SupplierProductLinksEditor from '../../components/admin/SupplierProductLinksEditor';
import SupplierContactsEditor, {
  contactsToDrafts,
  draftsToContacts,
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
  Card,
  CardBody,
  CardHeader,
  PageHeader,
  Skeleton,
  Tabs,
  type TabItem,
  useConfirm,
} from '../../components/ui';
import { isValidWhatsAppPhone } from '../../utils/phone';
import SupplierAccessPanel from '../../components/admin/SupplierAccessPanel';
import { digitsOnlyCnpj, formatCnpj } from '../../utils/cnpj';
import { getMaterialLinesForBrand } from '../../utils/materialSelection';
import { cn } from '../../lib/utils';

type SupplierTab = 'empresa' | 'contatos' | 'vinculos' | 'acesso';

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

export default function AdminSupplierDetailPage() {
  const { supplierId } = useParams<{ supplierId: string }>();
  const navigate = useNavigate();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [tab, setTab] = useState<SupplierTab>('empresa');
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
  const [contactDrafts, setContactDrafts] = useState<SupplierContactDraft[]>([]);
  const [productLinks, setProductLinks] = useState<SupplierProductLink[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hasPendingChange, setHasPendingChange] = useState(false);
  const { confirm, dialog } = useConfirm();

  const load = () => {
    if (!supplierId) return;
    supplierService
      .getSupplier(supplierId)
      .then((s) => {
        setSupplier(s);
        setValues(supplierFormValuesFromSupplier(s));
        setContactDrafts(contactsToDrafts(s.contacts));
        setProductLinks(s.productLinks || []);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar'));
  };

  useEffect(() => {
    load();
    databaseService.getMaterials().then(setMaterials);
    if (supplierId) {
      supplierService
        .getChangeRequests(supplierId)
        .then((list) => setHasPendingChange(list.some((r) => r.status === 'pending')))
        .catch(() => setHasPendingChange(false));
    }
  }, [supplierId]);

  useEffect(() => {
    if (materials.length === 0) return;
    setProductLinks((prev) =>
      prev.filter((link) => getMaterialLinesForBrand(materials, link.brand).includes(link.line)),
    );
  }, [materials]);

  const handleSave = async () => {
    if (!supplierId) return;
    setError(null);
    setSaveMsg(null);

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

    setSaving(true);
    try {
      const updated = await supplierService.updateSupplier(supplierId, {
        ...supplierPayloadFromValues(values),
        contacts: draftsToContacts(contactDrafts),
        productLinks,
      });
      setSupplier(updated);
      setValues({
        ...supplierFormValuesFromSupplier(updated),
        cnpj: formatCnpj(updated.cnpj),
      });
      setSaveMsg('Fornecedor atualizado com sucesso');
      setTimeout(() => setSaveMsg(null), 4000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!supplier) return;
    try {
      await supplierService.setSupplierActive(supplier.id, !supplier.isActive);
      setValues((v) => ({ ...v, isActive: !supplier.isActive }));
      setSupplier((s) => (s ? { ...s, isActive: !s.isActive } : s));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao alterar status');
    }
  };

  const handleDelete = async () => {
    if (!supplierId || !supplier) return;
    const confirmed = await confirm({
      title: 'Excluir fornecedor?',
      description: (
        <>
          O fornecedor <strong className="text-slate-200">{supplier.legalName}</strong> será excluído
          permanentemente, com seus contatos e vínculos. Essa ação não pode ser desfeita.
        </>
      ),
      confirmLabel: 'Excluir fornecedor',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      await supplierService.deleteSupplier(supplierId);
      navigate(ROUTES.admin.suppliers);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao excluir');
    }
  };

  if (error && !supplier) {
    return (
      <div className="w-full space-y-6">
        <SupplierAdminBackLink />
        <Alert tone="danger" title="Não foi possível abrir o fornecedor">
          {error}
        </Alert>
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="w-full space-y-6">
        <SupplierAdminBackLink />
        <div className="space-y-3">
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  const displayName = values.legalName.trim() || supplier.legalName;
  const displayTrade = values.tradeName.trim() || supplier.tradeName;
  const contactCount = contactDrafts.filter(
    (c) => c.city.trim() && c.state.trim() && isValidWhatsAppPhone(c.phone.countryCode, c.phone.national),
  ).length;

  const tabItems: TabItem<SupplierTab>[] = [
    { value: 'empresa', label: 'Empresa', icon: <Building2 /> },
    { value: 'contatos', label: 'WhatsApp', icon: <MessageCircle />, count: contactCount },
    { value: 'vinculos', label: 'Marcas e linhas', icon: <Link2 />, count: productLinks.length },
    {
      value: 'acesso',
      icon: <KeySquare />,
      label: (
        <>
          Acesso
          {hasPendingChange && (
            <span className="size-2 rounded-full bg-amber-400" aria-label="alteração pendente" />
          )}
        </>
      ),
    },
  ];

  const saveButton = (
    <Button variant="primary" icon={<Save />} loading={saving} onClick={() => void handleSave()}>
      {saving ? 'Salvando…' : 'Salvar alterações'}
    </Button>
  );

  return (
    <div className="w-full space-y-6">
      <PageHeader
        eyebrow={<SupplierAdminBackLink />}
        title={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="break-words">{displayName}</span>
            {values.isActive ? (
              <Badge tone="success" dot size="md">
                Ativo
              </Badge>
            ) : (
              <Badge tone="neutral" dot size="md">
                Inativo
              </Badge>
            )}
          </span>
        }
        description={displayTrade || undefined}
        actions={
          <>
            <Button
              variant="secondary"
              icon={values.isActive ? <Ban /> : <CheckCircle2 />}
              onClick={() => void handleToggleActive()}
            >
              {values.isActive ? 'Inativar' : 'Reativar'}
            </Button>
            <Button variant="danger" icon={<Trash2 />} onClick={() => void handleDelete()}>
              Excluir
            </Button>
            {/* A aba Acesso tem ações próprias; o "Salvar" do cadastro não vale lá. */}
            {tab !== 'acesso' && saveButton}
          </>
        }
        footer={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400">
            <span className="tabular-nums text-slate-300">{formatCnpj(values.cnpj)}</span>
            {values.registrationStatus.trim() && (
              <Badge tone={registrationStatusTone(values.registrationStatus)} dot>
                Receita: {values.registrationStatus}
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
        }
      />

      <Tabs<SupplierTab> items={tabItems} value={tab} onChange={setTab} aria-label="Seções do fornecedor" />

      {hasPendingChange && tab !== 'acesso' && (
        <Alert
          tone="warning"
          title="Alteração pendente de aprovação"
          action={
            <Button variant="secondary" size="sm" onClick={() => setTab('acesso')}>
              Analisar
            </Button>
          }
        >
          O fornecedor pediu para mudar dados da empresa ou marcas/linhas.
        </Alert>
      )}

      {/* Feedback */}
      {error && <Alert tone="danger">{error}</Alert>}
      {saveMsg && <Alert tone="success">{saveMsg}</Alert>}

      {/* Conteúdo por aba */}
      {tab === 'empresa' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
          <Card className={cn(values.partners.length > 0 ? 'xl:col-span-7' : 'xl:col-span-12')}>
            <CardHeader icon={<Building2 />} title="Dados da empresa" />
            <CardBody>
              <SupplierFormFields values={values} onChange={setValues} variant="detail" />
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

      {tab === 'acesso' && (
        <SupplierAccessPanel supplier={supplier} onApproved={load} onPendingChange={setHasPendingChange} />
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

      {tab !== 'acesso' && (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-400">
            Empresa, WhatsApp e marcas/linhas são salvos juntos.
          </p>
          {saveButton}
        </div>
      )}

      {dialog}
    </div>
  );
}
