import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  MapPin,
  Star,
  ShieldCheck,
  FileText,
  Save,
  Settings,
  Trash2,
  Ban,
  CheckCircle2,
  UserRound,
  Wallet,
  Calendar,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { getPasswordValidationMessage } from '../../lib/password';
import { adminService } from '../../services/adminService';
import { AdminUserDetail } from '../../types';
import { ROUTES } from '../../routes/paths';
import { formatCurrency } from '../../lib/utils';
import {
  Alert,
  Badge,
  Button,
  budgetStatusTone,
  buttonClass,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatCard,
  Tabs,
  useConfirm,
} from '../../components/ui';

type Tab = 'conta' | 'perfil' | 'financeiro' | 'orcamentos';

/** Mensagem de retorno de uma área da página, com o tom do Alert. */
type FeedbackMsg = { tone: 'success' | 'warning' | 'danger'; text: string };

export default function AdminUserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<AdminUserDetail | null>(null);
  const [tab, setTab] = useState<Tab>('conta');
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [verified, setVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  // Uma mensagem por área: a de uma aba não aparece na outra.
  const [accountMsg, setAccountMsg] = useState<FeedbackMsg | null>(null);
  const [deleteMsg, setDeleteMsg] = useState<FeedbackMsg | null>(null);
  const [moderationMsg, setModerationMsg] = useState<FeedbackMsg | null>(null);
  const { confirm, dialog } = useConfirm();

  const changeTab = (next: Tab) => {
    setAccountMsg(null);
    setDeleteMsg(null);
    setModerationMsg(null);
    setTab(next);
  };

  /** Mensagem de sucesso some sozinha, sem apagar uma mensagem mais nova. */
  const flashSuccess = (set: typeof setAccountMsg, text: string) => {
    const msg: FeedbackMsg = { tone: 'success', text };
    set(msg);
    setTimeout(() => set((current) => (current === msg ? null : current)), 3000);
  };

  const [editBusinessName, setEditBusinessName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');

  const loadUser = () => {
    if (!userId) return;
    adminService
      .getUser(userId)
      .then((d) => {
        setData(d);
        setEditBusinessName(d.user.businessName);
        setEditEmail(d.user.email);
        if (d.profile) {
          setRating(d.profile.rating);
          setVerified(d.profile.verifiedDocuments);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro'));
  };

  useEffect(() => {
    loadUser();
  }, [userId]);

  const handleSaveAccount = async () => {
    if (!userId) return;
    setSaving(true);
    setAccountMsg(null);
    try {
      const payload: { businessName?: string; email?: string; newPassword?: string } = {
        businessName: editBusinessName.trim(),
        email: editEmail.trim(),
      };
      if (newPassword) {
        const err = getPasswordValidationMessage(newPassword);
        if (err) {
          setAccountMsg({ tone: 'danger', text: err });
          setSaving(false);
          return;
        }
        payload.newPassword = newPassword;
      }
      const updated = await adminService.updateUser(userId, payload);
      setData((prev) =>
        prev
          ? {
              ...prev,
              user: {
                ...prev.user,
                businessName: updated.businessName,
                email: updated.email,
                isActive: updated.isActive,
                lastLoginAt: updated.lastLoginAt,
              },
            }
          : prev,
      );
      setNewPassword('');
      flashSuccess(setAccountMsg, 'Conta atualizada');
    } catch (e) {
      setAccountMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!userId || !data) return;
    const next = !data.user.isActive;
    if (!next) {
      const confirmed = await confirm({
        title: 'Desativar conta?',
        description: (
          <>
            <strong className="text-slate-200">{data.user.businessName}</strong> não poderá entrar no sistema
            até a conta ser reativada. Os dados continuam guardados.
          </>
        ),
        confirmLabel: 'Desativar conta',
        tone: 'danger',
      });
      if (!confirmed) return;
    }
    setAccountMsg(null);
    setSaving(true);
    try {
      const updated = await adminService.setUserActive(userId, next);
      setData((prev) =>
        prev ? { ...prev, user: { ...prev.user, isActive: updated.isActive } } : prev,
      );
    } catch (e) {
      setAccountMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Erro ao alterar o status da conta' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!userId || !data) return;
    setDeleteMsg(null);
    if (deleteConfirm.trim() !== data.user.businessName) {
      setDeleteMsg({ tone: 'warning', text: 'Digite o nome exato da oficina para confirmar' });
      return;
    }
    const confirmed = await confirm({
      title: 'Excluir conta permanentemente?',
      description: (
        <>
          A conta de <strong className="text-slate-200">{data.user.businessName}</strong> será excluída com o
          perfil, os orçamentos e as configurações. Essa ação não pode ser desfeita.
        </>
      ),
      confirmLabel: 'Excluir conta',
      tone: 'danger',
    });
    if (!confirmed) return;
    setSaving(true);
    try {
      await adminService.deleteUser(userId, deleteConfirm.trim());
      navigate(ROUTES.admin.users, { replace: true });
    } catch (e) {
      setDeleteMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Erro ao excluir' });
      setSaving(false);
    }
  };

  const handleSaveModeration = async () => {
    if (!userId) return;
    setSaving(true);
    setModerationMsg(null);
    try {
      const profile = await adminService.patchProfileVerify(userId, {
        rating,
        verifiedDocuments: verified,
      });
      setData((prev) =>
        prev && prev.profile
          ? { ...prev, profile: { ...prev.profile, ...profile } }
          : prev,
      );
      flashSuccess(setModerationMsg, 'Alterações salvas');
    } catch (e) {
      setModerationMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      setSaving(false);
    }
  };


  if (error) {
    return (
      <div className="space-y-6">
        <BackLink />
        <Alert tone="danger" title="Não foi possível carregar o aplicador">
          {error}
        </Alert>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <BackLink />
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-11 w-full max-w-md" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const { user: rawUser, profile, financialSettings, budgetSummary, recentBudgets } = data;
  const user = { ...rawUser, isActive: rawUser.isActive !== false };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <BackLink />
        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 break-words">{user.businessName}</span>
              <Badge tone={user.isActive ? 'success' : 'danger'} dot size="md">
                {user.isActive ? 'Conta ativa' : 'Conta desativada'}
              </Badge>
            </span>
          }
          description={
            <span className="flex flex-col gap-1">
              <span className="text-slate-300 break-all">{user.email}</span>
              <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={13} />
                  Cadastro em {new Date(user.createdAt).toLocaleDateString('pt-BR')}
                </span>
                {user.lastLoginAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={13} />
                    Último acesso em {new Date(user.lastLoginAt).toLocaleString('pt-BR')}
                  </span>
                )}
              </span>
            </span>
          }
        />
      </div>

      <Tabs<Tab>
        aria-label="Seções do aplicador"
        value={tab}
        onChange={changeTab}
        items={[
          { value: 'conta', label: 'Conta', icon: <Settings className="max-sm:hidden" /> },
          { value: 'perfil', label: 'Perfil', icon: <UserRound className="max-sm:hidden" /> },
          { value: 'financeiro', label: 'Financeiro', icon: <Wallet className="max-sm:hidden" /> },
          { value: 'orcamentos', label: 'Orçamentos', icon: <FileText className="max-sm:hidden" />, count: budgetSummary.total },
        ]}
      />

      {tab === 'conta' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
          <Card>
            <CardHeader icon={<Settings />} title="Dados da conta" />
            <CardBody className="space-y-4">
              <Field label="Nome da oficina" htmlFor="adm-user-business">
                <Input
                  id="adm-user-business"
                  value={editBusinessName}
                  onChange={(e) => setEditBusinessName(e.target.value)}
                />
              </Field>
              <Field label="E-mail" htmlFor="adm-user-email">
                <Input
                  id="adm-user-email"
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
              </Field>
              <Field
                label="Nova senha"
                htmlFor="adm-user-password"
                hint="Opcional. Deixe em branco para manter a senha atual."
              >
                <Input
                  id="adm-user-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </Field>
              {accountMsg && <Alert tone={accountMsg.tone}>{accountMsg.text}</Alert>}
            </CardBody>
            <CardFooter className="flex-col-reverse sm:flex-row sm:justify-between">
              <Button
                variant="secondary"
                disabled={saving}
                onClick={() => void handleToggleActive()}
                icon={user.isActive ? <Ban /> : <CheckCircle2 />}
                className="max-sm:w-full"
              >
                {user.isActive ? 'Desativar conta' : 'Reativar conta'}
              </Button>
              <Button
                variant="primary"
                loading={saving}
                onClick={() => void handleSaveAccount()}
                icon={<Save />}
                className="max-sm:w-full"
              >
                Salvar alterações
              </Button>
            </CardFooter>
          </Card>

          <Card className="border-red-500/25">
            <CardHeader
              icon={<Trash2 className="text-red-400" />}
              title="Excluir conta"
              description="Remove a conta, o perfil, os orçamentos e as configurações. Não pode ser desfeito."
            />
            <CardBody className="space-y-4">
              <Field
                label={
                  <>
                    Digite <span className="text-white font-semibold">{user.businessName}</span> para confirmar
                  </>
                }
                htmlFor="adm-user-delete"
              >
                <Input
                  id="adm-user-delete"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder={user.businessName}
                  autoComplete="off"
                />
              </Field>
              {deleteMsg && <Alert tone={deleteMsg.tone}>{deleteMsg.text}</Alert>}
              <Button
                variant="danger"
                fullWidth
                disabled={saving}
                onClick={() => void handleDelete()}
                icon={<Trash2 />}
              >
                Excluir conta permanentemente
              </Button>
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'perfil' && (
        <>
          {profile ? (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
              <Card>
                <CardHeader
                  icon={<UserRound />}
                  title="Dados do aplicador"
                  description="Informações preenchidas pelo próprio aplicador."
                />
                <CardBody className="space-y-5">
                  <div>
                    <p className="text-base font-medium text-white">{profile.fullName}</p>
                    <p className="mt-0.5 text-sm text-slate-400">
                      {profile.experienceYears} ano(s) de experiência · Nota {profile.rating}
                    </p>
                  </div>
                  {profile.areasOfExpertise.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {profile.areasOfExpertise.map((a) => (
                        <Badge key={a} tone="neutral">
                          {a}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                      <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Phone size={13} /> Telefone
                      </dt>
                      <dd className="mt-1 text-sm text-slate-200">{profile.phone || '—'}</dd>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                      <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin size={13} /> Endereço
                      </dt>
                      <dd className="mt-1 text-sm text-slate-200">{profile.address || '—'}</dd>
                    </div>
                  </dl>
                  {profile.documentsUrls.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-slate-300 mb-2">
                        Documentos enviados ({profile.documentsUrls.length})
                      </p>
                      <ul className="flex flex-wrap gap-2">
                        {profile.documentsUrls.map((url, i) => (
                          <li key={i}>
                            <a href={url} target="_blank" rel="noreferrer" className={buttonClass('secondary', 'sm')}>
                              <FileText />
                              Documento {i + 1}
                              <ExternalLink className="text-slate-500" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardBody>
              </Card>

              <Card>
                <CardHeader icon={<ShieldCheck />} title="Moderação" />
                <CardBody className="space-y-4">
                  <label className="flex items-start gap-3 cursor-pointer rounded-lg border border-slate-800 bg-slate-950/60 p-3 hover:border-slate-700 transition-colors">
                    <input
                      type="checkbox"
                      checked={verified}
                      onChange={(e) => setVerified(e.target.checked)}
                      className="mt-0.5 size-4 shrink-0 accent-brand-500 cursor-pointer"
                    />
                    <span className="block text-sm font-medium text-white">Documentos verificados</span>
                  </label>
                  <Field label="Nota (1 a 5)" htmlFor="adm-user-rating">
                    <Select id="adm-user-rating" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'estrela' : 'estrelas'}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <div className="flex items-center gap-1 text-amber-400" aria-hidden>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={16} className={n <= rating ? 'fill-current' : 'text-slate-700'} />
                    ))}
                  </div>
                  {moderationMsg && <Alert tone={moderationMsg.tone}>{moderationMsg.text}</Alert>}
                </CardBody>
                <CardFooter>
                  <Button
                    variant="primary"
                    loading={saving}
                    onClick={() => void handleSaveModeration()}
                    icon={<Save />}
                    className="max-sm:w-full"
                  >
                    {saving ? 'Salvando…' : 'Salvar moderação'}
                  </Button>
                </CardFooter>
              </Card>
            </div>
          ) : (
            <Card>
              <EmptyState
                icon={<UserRound />}
                title="Perfil não preenchido"
                description="Este aplicador ainda não completou o perfil profissional."
              />
            </Card>
          )}
        </>
      )}

      {tab === 'financeiro' && (
        <Card>
          <CardHeader icon={<Wallet />} title="Configuração financeira" />
          {financialSettings ? (
            <CardBody>
              <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <FinanceItem label="Hora técnica" value={`${formatCurrency(financialSettings.hourlyRate)}/h`} />
                <FinanceItem label="Margem de lucro" value={`${financialSettings.profitMarginPercentage}%`} />
                <FinanceItem label="Impostos" value={`${financialSettings.taxPercentage}%`} />
                <FinanceItem label="Custos fixos" value={`${formatCurrency(financialSettings.fixedCosts)}/mês`} />
              </dl>
            </CardBody>
          ) : (
            <EmptyState
              icon={<Wallet />}
              title="Sem configuração financeira"
              description="O aplicador ainda não cadastrou hora técnica, margem e custos."
            />
          )}
        </Card>
      )}

      {tab === 'orcamentos' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard label="Total" value={String(budgetSummary.total)} />
            <StatCard label="Pendentes" value={String(budgetSummary.pending)} />
            <StatCard label="Finalizados" value={String(budgetSummary.finalized)} />
            <StatCard label="Ticket médio" value={formatCurrency(budgetSummary.avgTicket)} />
          </div>
          <Card>
            <CardHeader
              icon={<FileText />}
              title="Orçamentos recentes"
              actions={
                <Link
                  to={`${ROUTES.admin.budgets}?userId=${user.id}`}
                  className={buttonClass('ghost', 'sm', 'text-brand-400 hover:text-brand-300')}
                >
                  Ver todos
                </Link>
              }
            />
            {recentBudgets.length === 0 ? (
              <EmptyState
                icon={<FileText />}
                title="Nenhum orçamento"
                description="Esta oficina ainda não gerou orçamentos."
              />
            ) : (
              <ul className="divide-y divide-slate-800/70">
                {recentBudgets.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{b.customerName}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <Badge tone={statusTone(b.status)} dot>
                          {b.status}
                        </Badge>
                        <span className="text-xs text-slate-500">{b.type}</span>
                      </div>
                    </div>
                    <p className="text-sm font-medium text-white tabular-nums shrink-0">
                      {formatCurrency(b.totalPrice)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {dialog}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to={ROUTES.admin.users}
      className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors rounded-sm"
    >
      <ArrowLeft size={16} />
      Voltar para usuários
    </Link>
  );
}

function FinanceItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <dt className="text-sm text-slate-400">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-white tabular-nums">{value}</dd>
    </div>
  );
}

/** "Proposta aguardando aceite" contém "aceit", mas é pendência: tom de atenção. */
function statusTone(status: string) {
  return status.toLowerCase().includes('aguard') ? 'warning' : budgetStatusTone(status);
}
