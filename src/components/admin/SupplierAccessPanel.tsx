import { useEffect, useState } from 'react';
import { Check, ClipboardCheck, Copy, KeyRound, KeySquare, Trash2, UserPlus, X } from 'lucide-react';
import { Supplier, SupplierAccount, SupplierChangeRequest } from '../../types';
import { supplierService } from '../../services/supplierService';
import { formatCnpj } from '../../utils/cnpj';
import { ROUTES } from '../../routes/paths';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Field,
  Input,
  Skeleton,
  Textarea,
  useConfirm,
} from '../ui';

/** Senha provisória que atende à política (letra, número e caractere especial). */
function generatePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const special = '@#$%&*!';
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  const chars = [pick(special), pick(digits), pick(digits)];
  while (chars.length < 12) chars.push(pick(letters));
  return chars.sort(() => (crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? 1 : -1)).join('');
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

const STATUS_LABEL: Record<SupplierChangeRequest['status'], string> = {
  pending: 'Pendente',
  approved: 'Aprovada',
  rejected: 'Recusada',
  cancelled: 'Cancelada pelo fornecedor',
};

function linkLabel(l: { brand: string; line: string }) {
  return `${l.brand} · ${l.line}`;
}

/** Uma linha "campo | atual | pedido" para a análise do admin. */
function DiffRow({ label, current, requested }: { label: string; current: string; requested: string }) {
  return (
    <tr className="align-top">
      <td className="px-4 py-3 text-sm text-slate-400 whitespace-nowrap">{label}</td>
      <td className="px-4 py-3 text-sm text-slate-500 line-through decoration-slate-600">{current || '—'}</td>
      <td className="px-4 py-3 text-sm text-white font-medium">{requested || '—'}</td>
    </tr>
  );
}

function LinksDiff({ current, requested }: { current: Supplier['productLinks']; requested: { brand: string; line: string }[] }) {
  const key = (l: { brand: string; line: string }) => `${l.brand}::${l.line}`.toLowerCase();
  const currentKeys = new Set(current.map(key));
  const requestedKeys = new Set(requested.map(key));
  const added = requested.filter((l) => !currentKeys.has(key(l)));
  const removed = current.filter((l) => !requestedKeys.has(key(l)));
  const kept = requested.filter((l) => currentKeys.has(key(l)));
  return (
    <tr className="align-top">
      <td className="px-4 py-3 text-sm text-slate-400 whitespace-nowrap">Marcas / linhas</td>
      <td colSpan={2} className="px-4 py-3">
        <ul className="space-y-1.5 text-sm">
          {added.map((l) => (
            <li key={`+${key(l)}`} className="flex items-center gap-2 text-slate-200">
              <Badge tone="success">Incluir</Badge>
              {linkLabel(l)}
            </li>
          ))}
          {removed.map((l) => (
            <li key={`-${key(l)}`} className="flex items-center gap-2 text-slate-400">
              <Badge tone="danger">Remover</Badge>
              <span className="line-through decoration-slate-600">{linkLabel(l)}</span>
              {l.isPrimary && <span className="text-xs text-slate-500">(era principal)</span>}
            </li>
          ))}
          {kept.map((l) => (
            <li key={`=${key(l)}`} className="flex items-center gap-2 text-slate-500">
              <Badge tone="neutral">Mantém</Badge>
              {linkLabel(l)}
            </li>
          ))}
        </ul>
      </td>
    </tr>
  );
}

export default function SupplierAccessPanel({
  supplier,
  onApproved,
  onPendingChange,
}: {
  supplier: Supplier;
  /** Recarrega o cadastro na tela depois de aplicar uma solicitação. */
  onApproved: () => void;
  onPendingChange?: (hasPending: boolean) => void;
}) {
  const [account, setAccount] = useState<SupplierAccount | null | undefined>(undefined);
  const [requests, setRequests] = useState<SupplierChangeRequest[]>([]);
  const [email, setEmail] = useState(supplier.email ?? '');
  const [password, setPassword] = useState(generatePassword);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { confirm, dialog } = useConfirm();

  const loadRequests = () =>
    supplierService.getChangeRequests(supplier.id).then((list) => {
      setRequests(list);
      onPendingChange?.(list.some((r) => r.status === 'pending'));
    });

  useEffect(() => {
    supplierService
      .getSupplierAccount(supplier.id)
      .then((r) => setAccount(r.account))
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar o acesso'));
    void loadRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplier.id]);

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro na operação');
    } finally {
      setBusy(false);
    }
  };

  const loginUrl = `${window.location.origin}${ROUTES.login}`;
  const credentialsText = credentials
    ? `Acesso de fornecedor — Aplica PRO\nEndereço: ${loginUrl}\nE-mail: ${credentials.email}\nSenha provisória: ${credentials.password}`
    : '';

  const copyCredentials = async () => {
    try {
      await navigator.clipboard.writeText(credentialsText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* sem permissão de área de transferência: o texto continua visível para copiar à mão */
    }
  };

  const pending = requests.find((r) => r.status === 'pending');
  const history = requests.filter((r) => r.status !== 'pending');

  return (
    <div className="space-y-6">
      {error && <Alert tone="danger">{error}</Alert>}

      {/* Solicitações do fornecedor */}
      <Card>
        <CardHeader
          icon={<ClipboardCheck />}
          title="Alterações pedidas pelo fornecedor"
          description="Razão social, CNPJ e marcas/linhas só mudam no cadastro depois de aprovadas aqui."
          actions={
            pending ? (
              <Badge tone="warning" dot>
                Aguardando análise
              </Badge>
            ) : undefined
          }
        />
        <CardBody className="space-y-5">
          {!pending ? (
            <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm text-slate-400">
              <Check size={16} className="shrink-0 text-slate-500" />
              Nenhuma alteração aguardando aprovação.
            </div>
          ) : (
            <div className="rounded-lg border border-amber-500/25 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-amber-500/5 border-b border-amber-500/20">
                <p className="text-sm font-medium text-amber-200">Solicitação pendente</p>
                <p className="text-xs text-slate-400">Pedida em {formatDateTime(pending.createdAt)}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px]">
                  <thead className="bg-slate-900/80 border-b border-slate-800">
                    <tr className="text-left">
                      <th className="h-9 px-4 text-xs font-medium text-slate-400 w-40">Campo</th>
                      <th className="h-9 px-4 text-xs font-medium text-slate-400">Atual</th>
                      <th className="h-9 px-4 text-xs font-medium text-slate-400">Pedido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {pending.changes.legalName !== undefined && (
                      <DiffRow label="Razão social" current={supplier.legalName} requested={pending.changes.legalName} />
                    )}
                    {pending.changes.cnpj !== undefined && (
                      <DiffRow
                        label="CNPJ"
                        current={formatCnpj(supplier.cnpj)}
                        requested={formatCnpj(pending.changes.cnpj)}
                      />
                    )}
                    {pending.changes.productLinks !== undefined && (
                      <LinksDiff current={supplier.productLinks} requested={pending.changes.productLinks} />
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-4 border-t border-slate-800 bg-slate-950/30 space-y-3">
                {rejecting && (
                  <Field label="Motivo da recusa" hint="O fornecedor vê esta mensagem na área dele.">
                    <Textarea
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      maxLength={500}
                      rows={2}
                      placeholder="Ex.: o CNPJ informado não corresponde à razão social."
                    />
                  </Field>
                )}
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                  {rejecting ? (
                    <>
                      <Button variant="ghost" onClick={() => setRejecting(false)}>
                        Voltar
                      </Button>
                      <Button
                        variant="danger"
                        icon={<X />}
                        loading={busy}
                        onClick={() =>
                          void run(async () => {
                            await supplierService.rejectChangeRequest(supplier.id, pending.id, rejectNote.trim());
                            setRejecting(false);
                            setRejectNote('');
                            await loadRequests();
                          })
                        }
                      >
                        Confirmar recusa
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="danger" icon={<X />} onClick={() => setRejecting(true)}>
                        Recusar
                      </Button>
                      <Button
                        variant="success"
                        icon={<Check />}
                        loading={busy}
                        onClick={() =>
                          void run(async () => {
                            await supplierService.approveChangeRequest(supplier.id, pending.id);
                            await loadRequests();
                            onApproved();
                          })
                        }
                      >
                        Aprovar e aplicar
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {history.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold text-slate-200">Histórico</h4>
              <ul className="divide-y divide-slate-800/70 rounded-lg border border-slate-800">
                {history.map((r) => (
                  <li key={r.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
                    <Badge
                      tone={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'neutral'}
                      dot
                      className="w-fit"
                    >
                      {STATUS_LABEL[r.status]}
                    </Badge>
                    <span className="text-sm text-slate-300">
                      {[
                        r.changes.legalName !== undefined && 'Razão social',
                        r.changes.cnpj !== undefined && 'CNPJ',
                        r.changes.productLinks !== undefined && 'marcas/linhas',
                      ]
                        .filter(Boolean)
                        .join(', ')}
                      {r.adminNote && <span className="text-slate-500"> — {r.adminNote}</span>}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums sm:ml-auto whitespace-nowrap">
                      {formatDateTime(r.reviewedAt ?? r.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Login do fornecedor */}
      <Card>
        <CardHeader
          icon={<KeySquare />}
          title="Acesso do fornecedor"
          description="Login para o fornecedor manter os próprios dados. Ele só vê e altera este cadastro."
          actions={
            account ? (
              <Badge tone="success" dot>
                Acesso criado
              </Badge>
            ) : account === null ? (
              <Badge tone="neutral" dot>
                Sem acesso
              </Badge>
            ) : undefined
          }
        />
        <CardBody className="space-y-5">
          {credentials && (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <Check size={16} className="mt-0.5 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-sm font-medium text-white">Envie estes dados ao fornecedor</p>
                  <p className="text-sm text-emerald-200/80">A senha provisória não aparece de novo.</p>
                </div>
              </div>
              <pre className="whitespace-pre-wrap break-all text-xs text-slate-200 bg-slate-950/70 border border-slate-800 rounded-lg p-3 font-mono leading-relaxed">
                {credentialsText}
              </pre>
              <Button
                variant="secondary"
                size="sm"
                icon={copied ? <Check /> : <Copy />}
                onClick={() => void copyCredentials()}
              >
                {copied ? 'Copiado' : 'Copiar dados de acesso'}
              </Button>
            </div>
          )}

          {account === undefined ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : account === null ? (
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-4 items-end">
              <Field label="E-mail de login" htmlFor="supplier-access-email">
                <Input
                  id="supplier-access-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contato@fornecedor.com"
                />
              </Field>
              <Field label="Senha provisória" htmlFor="supplier-access-password">
                <div className="flex gap-2">
                  <Input
                    id="supplier-access-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="font-mono"
                  />
                  <Button
                    variant="secondary"
                    size="icon"
                    title="Gerar outra senha"
                    aria-label="Gerar outra senha"
                    onClick={() => setPassword(generatePassword())}
                  >
                    <KeyRound />
                  </Button>
                </div>
              </Field>
              <Button
                variant="primary"
                icon={<UserPlus />}
                loading={busy}
                onClick={() =>
                  void run(async () => {
                    const result = await supplierService.createSupplierAccount(supplier.id, {
                      email: email.trim(),
                      password,
                    });
                    setAccount(result.account);
                    setCredentials({ email: result.account.email, password });
                    setPassword(generatePassword());
                  })
                }
              >
                Criar acesso
              </Button>
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 text-sm">
                <div className="min-w-0">
                  <dt className="text-slate-400">E-mail de login</dt>
                  <dd className="mt-0.5 text-white break-all">{account.email}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Criado em</dt>
                  <dd className="mt-0.5 text-slate-200 tabular-nums">{formatDateTime(account.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Último acesso</dt>
                  <dd className="mt-0.5 text-slate-200 tabular-nums">
                    {account.lastLoginAt ? formatDateTime(account.lastLoginAt) : 'Nunca entrou'}
                  </dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<KeyRound />}
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const next = generatePassword();
                      await supplierService.resetSupplierPassword(supplier.id, next);
                      setCredentials({ email: account.email, password: next });
                    })
                  }
                >
                  Gerar nova senha
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 />}
                  disabled={busy}
                  onClick={async () => {
                    const confirmed = await confirm({
                      title: 'Remover acesso do fornecedor?',
                      description: (
                        <>
                          O login <strong className="text-slate-200 break-all">{account.email}</strong> deixa de
                          funcionar. O cadastro do fornecedor continua.
                        </>
                      ),
                      confirmLabel: 'Remover acesso',
                      tone: 'danger',
                    });
                    if (!confirmed) return;
                    void run(async () => {
                      await supplierService.removeSupplierAccount(supplier.id);
                      setAccount(null);
                      setCredentials(null);
                    });
                  }}
                >
                  Remover acesso
                </Button>
              </div>
            </div>
          )}
        </CardBody>
        <CardFooter className="justify-start">
          <p className="text-xs text-slate-500 leading-relaxed">
            O fornecedor entra em <span className="font-mono text-slate-400 break-all">{loginUrl}</span>, o mesmo
            “Entrar” das oficinas, e cai direto na área dele.
          </p>
        </CardFooter>
      </Card>

      {dialog}
    </div>
  );
}
