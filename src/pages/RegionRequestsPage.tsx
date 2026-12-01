import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarCheck,
  Check,
  Clock,
  FileText,
  Inbox,
  Layers,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Phone,
  PowerOff,
  RefreshCw,
  Ruler,
  ShieldOff,
  Timer,
  TimerOff,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import {
  PROPOSAL_BUDGET_STATUS,
  RegionRequestsResponse,
  ServiceRequest,
  ServiceRequestProposal,
} from '../types';
import ProposalPanel from '../components/marketplace/ProposalPanel';
import RequestItemsList from '../components/marketplace/RequestItemsList';
import {
  Alert,
  Badge,
  Button,
  buttonClass,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  Tabs,
  Textarea,
  type Tone,
} from '../components/ui';
import { applicatorService } from '../services/applicatorService';
import { formatCurrency, cn } from '../lib/utils';
import { buildWhatsAppUrl, parseStoredPhone } from '../utils/phone';
import { ROUTES } from '../routes/paths';

function hoursLeft(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return 'expirando';
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 1) return `${hours}h para aceitar`;
  return `${Math.max(1, Math.round(ms / 60_000))} min para aceitar`;
}

type RequestsTab = 'aceitar' | 'aceitos' | 'expirados';
const TABS: RequestsTab[] = ['aceitar', 'aceitos', 'expirados'];

/** Em que pé está um pedido que você aceitou. */
type AcceptedStage = 'enviar' | 'aguardando' | 'fechado' | 'recusado' | 'encerrado';
type StageFilter = AcceptedStage | 'todos';

const STAGE_ORDER: AcceptedStage[] = ['enviar', 'aguardando', 'fechado', 'recusado', 'encerrado'];

const STAGE_LABEL: Record<AcceptedStage, { badge: string; filter: string; tone: Tone }> = {
  enviar: { badge: 'Enviar valor', filter: 'Enviar valor', tone: 'warning' },
  aguardando: { badge: 'Aguardando cliente', filter: 'Aguardando cliente', tone: 'info' },
  fechado: { badge: 'Fechado', filter: 'Fechados', tone: 'success' },
  recusado: { badge: 'Cliente recusou', filter: 'Recusados', tone: 'danger' },
  encerrado: { badge: 'Encerrado', filter: 'Encerrados', tone: 'neutral' },
};

function acceptedStage(request: ServiceRequest): AcceptedStage {
  if (request.proposal?.status === 'Aceita') return 'fechado';
  if (request.proposal?.status === 'Recusada') return 'recusado';
  if (request.proposal?.status === 'Enviada') return 'aguardando';
  return request.status === 'Aceito' ? 'enviar' : 'encerrado';
}

export default function RegionRequestsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('aba');
  const [stageFilter, setStageFilter] = useState<StageFilter>('todos');
  const [data, setData] = useState<RegionRequestsResponse | null>(null);
  const [accepted, setAccepted] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [accepting, setAccepting] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [available, setAvailable] = useState<boolean | null>(null);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [refuseOpenId, setRefuseOpenId] = useState<string | null>(null);
  const [refuseReason, setRefuseReason] = useState('');
  const [refusing, setRefusing] = useState(false);
  const [proposalOpenId, setProposalOpenId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Mantém a contagem do prazo de resposta atualizada na tela.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    try {
      const [region, mine, availability] = await Promise.all([
        applicatorService.getRegionRequests(),
        applicatorService.getAcceptedRequests(),
        applicatorService.getAvailability(),
      ]);
      setData(region);
      setAccepted(mine);
      setAvailable(availability.isAvailable);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * O match é assíncrono e não há push: sem isso o aplicador só descobre um
   * pedido novo se abrir a página no momento exato. Recarrega em intervalo e
   * sempre que a aba volta ao foco.
   */
  useEffect(() => {
    const interval = setInterval(() => void load(), 30_000);
    const onFocus = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [load]);

  const toggleAvailability = async () => {
    if (available === null) return;
    setTogglingAvailability(true);
    try {
      const result = await applicatorService.setAvailability(!available);
      setAvailable(result.isAvailable);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao mudar disponibilidade');
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleAccept = async (id: string) => {
    setAccepting(id);
    setError('');
    try {
      await applicatorService.acceptRequest(id);
      await load();
      setProposalOpenId(id);
      setStageFilter('todos');
      setSearchParams({ aba: 'aceitos' }, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível aceitar');
      await load();
    } finally {
      setAccepting(null);
    }
  };

  const openRefuse = (id: string) => {
    setRefuseOpenId(id);
    setRefuseReason('');
  };

  const closeRefuse = () => {
    setRefuseOpenId(null);
    setRefuseReason('');
  };

  const handleRefuse = async (id: string) => {
    setRefusing(true);
    setError('');
    try {
      await applicatorService.refuseRequest(id, refuseReason);
      setRefuseOpenId(null);
      setRefuseReason('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível recusar');
      await load();
    } finally {
      setRefusing(false);
    }
  };

  const openCount = data?.eligible ? data.items.length : 0;
  const blocked = data?.eligible ? data.blocked : [];
  const blockedCount = blocked.length;

  // Sem aba na URL: abre onde há algo para fazer.
  const tab: RequestsTab =
    tabParam && (TABS as string[]).includes(tabParam)
      ? (tabParam as RequestsTab)
      : openCount === 0 && accepted.length > 0
        ? 'aceitos'
        : 'aceitar';
  const setTab = (next: RequestsTab) => setSearchParams({ aba: next }, { replace: true });

  const stageCounts = useMemo(() => {
    const counts: Record<AcceptedStage, number> = { enviar: 0, aguardando: 0, fechado: 0, recusado: 0, encerrado: 0 };
    accepted.forEach((r) => {
      counts[acceptedStage(r)] += 1;
    });
    return counts;
  }, [accepted]);

  const visibleAccepted = useMemo(
    () =>
      accepted
        .filter((r) => stageFilter === 'todos' || acceptedStage(r) === stageFilter)
        // O que pede ação primeiro: enviar valor, depois aguardando, fechados…
        .sort((a, b) => STAGE_ORDER.indexOf(acceptedStage(a)) - STAGE_ORDER.indexOf(acceptedStage(b))),
    [accepted, stageFilter],
  );

  // Filtro que ficou vazio (ex.: o último "Enviar valor" foi enviado) volta para "Todos".
  useEffect(() => {
    if (stageFilter !== 'todos' && stageCounts[stageFilter] === 0) setStageFilter('todos');
  }, [stageFilter, stageCounts]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Carregando pedidos">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        {[0, 1].map((i) => (
          <Card key={i} className="p-5 space-y-4">
            <div className="flex justify-between gap-4">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-24" />
            </div>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-10 w-full" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Pedidos"
        description="O primeiro aplicador que aceitar fica com o serviço e tem 1 hora para enviar o valor exato."
        eyebrow={
          data?.city ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} className="text-slate-500" />
              {data.city}/{data.stateCode}
            </span>
          ) : undefined
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => {
                setRefreshing(true);
                void load();
              }}
              aria-label="Atualizar pedidos"
              title="Atualizar"
              className="max-sm:flex-none!"
            >
              <RefreshCw className={refreshing ? 'animate-spin' : undefined} />
            </Button>
            <AvailabilityToggle
              available={available}
              loading={togglingAvailability}
              onToggle={() => void toggleAvailability()}
            />
          </>
        }
      />

      {error && (
        <Alert tone="danger" title="Algo deu errado">
          {error}
        </Alert>
      )}

      <Tabs<RequestsTab>
        aria-label="Filtrar pedidos"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'aceitar', label: 'Para aceitar', icon: <TabIcon><Inbox /></TabIcon>, count: openCount },
          { value: 'aceitos', label: 'Aceitos', icon: <TabIcon><CalendarCheck /></TabIcon>, count: accepted.length },
          ...(blockedCount > 0 || tab === 'expirados'
            ? [{ value: 'expirados' as const, label: 'Expirados', icon: <TabIcon><TimerOff /></TabIcon>, count: blockedCount }]
            : []),
        ]}
      />

      {tab === 'aceitar' && data && data.eligible === false && (
        <IneligibleNotice
          reason={data.reason}
          action={
            data.reason === 'offline' ? (
              <Button
                variant="success"
                size="sm"
                loading={togglingAvailability}
                disabled={available === null}
                onClick={() => void toggleAvailability()}
              >
                Ficar disponível
              </Button>
            ) : data.reason === 'sem-perfil' || data.reason === 'sem-regiao' ? (
              <Link to={ROUTES.profile} className={buttonClass('secondary', 'sm')}>
                Abrir perfil
              </Link>
            ) : undefined
          }
        />
      )}

      {tab === 'aceitar' && data?.eligible && (
        <section aria-label="Pedidos para aceitar">
          {data.items.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Inbox />}
                title={`Nenhum pedido aberto em ${data.city} no momento`}
                description="A lista se atualiza sozinha a cada 30 segundos."
              />
            </Card>
          ) : (
            <ul className="space-y-4">
              {data.items.map((request) => {
                const msLeft = new Date(request.expiresAt).getTime() - now;
                const deadlineTone = msLeft <= 3_600_000 ? 'danger' : 'warning';
                return (
                  <li key={request.id}>
                    <Card className="overflow-hidden">
                      <div className="p-4 sm:p-5 space-y-4">
                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div className="min-w-0">
                            <h3 className="text-base font-semibold text-white leading-snug break-words">
                              {requestTitle(request)}
                            </h3>
                            <RequestMeta
                              items={[
                                request.clientName ? { icon: <UserRound />, text: request.clientName } : null,
                                request.requestItems.length === 1
                                  ? { icon: <Layers />, text: request.materialType }
                                  : null,
                                { icon: <Ruler />, text: `${request.estimatedM2} m²` },
                                { icon: <Timer />, text: `cerca de ${request.estimatedHours} h de serviço` },
                              ]}
                            />
                          </div>
                          <Badge tone={deadlineTone} icon={<Clock />} size="md" className="self-start shrink-0">
                            {hoursLeft(request.expiresAt)}
                          </Badge>
                        </div>

                        <ClientSuppliedBadge request={request} />

                        <RequestItemsList request={request} />

                        {request.notes && (
                          <figure className="rounded-lg border border-slate-800 bg-slate-950/50 px-3.5 py-3">
                            <figcaption className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                              <MessageSquareText size={14} />
                              Observação do cliente
                            </figcaption>
                            <blockquote className="mt-1 text-sm text-slate-200 leading-relaxed whitespace-pre-line break-words">
                              {request.notes}
                            </blockquote>
                          </figure>
                        )}
                      </div>

                      <div className="flex flex-col gap-4 border-t border-slate-800/80 bg-slate-950/30 px-4 py-4 sm:px-5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs text-slate-400">Faixa mostrada ao cliente</p>
                          <p className="text-lg font-semibold text-white tabular-nums">
                            {formatCurrency(request.priceMin)}
                            <span className="mx-1.5 text-sm font-normal text-slate-500">a</span>
                            {formatCurrency(request.priceMax)}
                          </p>
                        </div>
                        <div className="flex flex-col-reverse sm:flex-row gap-2 shrink-0">
                          <Button
                            variant="ghost"
                            size="lg"
                            icon={<X />}
                            onClick={() => openRefuse(request.id)}
                            disabled={accepting !== null || refuseOpenId === request.id}
                            className="hover:text-red-300 hover:bg-red-500/10"
                          >
                            Recusar
                          </Button>
                          <Button
                            variant="primary"
                            size="lg"
                            icon={<Check />}
                            loading={accepting === request.id}
                            onClick={() => void handleAccept(request.id)}
                            disabled={accepting !== null}
                            className="sm:px-6"
                          >
                            Aceitar pedido
                          </Button>
                        </div>
                      </div>

                      {refuseOpenId === request.id && (
                        <div className="border-t border-slate-800/80 px-4 pb-4 sm:px-5">
                          <RefusePanel
                            message="Este pedido some do seu mural e continua disponível para os outros aplicadores da região."
                            reason={refuseReason}
                            onReasonChange={setRefuseReason}
                            loading={refusing}
                            onCancel={closeRefuse}
                            onConfirm={() => void handleRefuse(request.id)}
                          />
                        </div>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'aceitos' && (
        <section aria-label="Pedidos aceitos" className="space-y-4">
          {accepted.length === 0 ? (
            <Card>
              <EmptyState
                icon={<CalendarCheck />}
                title="Você ainda não aceitou nenhum pedido"
                action={
                  openCount > 0 ? (
                    <Button variant="secondary" onClick={() => setTab('aceitar')}>
                      Ver {openCount} {openCount === 1 ? 'pedido para aceitar' : 'pedidos para aceitar'}
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <>
          {STAGE_ORDER.filter((st) => stageCounts[st] > 0).length > 1 && (
            <Tabs<StageFilter>
              variant="segmented"
              aria-label="Filtrar por etapa"
              value={stageFilter}
              onChange={setStageFilter}
              items={[
                { value: 'todos', label: 'Todos', count: accepted.length },
                ...STAGE_ORDER.filter((st) => stageCounts[st] > 0).map((st) => ({
                  value: st,
                  label: STAGE_LABEL[st].filter,
                  count: stageCounts[st],
                })),
              ]}
            />
          )}
          <ul className="space-y-4">
            {visibleAccepted.map((request) => (
              <li key={request.id}>
                <Card className="p-4 sm:p-5">
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-white leading-snug break-words">
                        {requestTitle(request)}
                      </h3>
                      <RequestMeta
                        items={[
                          request.client?.name ? { icon: <UserRound />, text: request.client.name } : null,
                          request.client?.neighborhood ? { icon: <MapPin />, text: request.client.neighborhood } : null,
                          request.acceptedAt
                            ? {
                                icon: <CalendarCheck />,
                                text: `aceito em ${new Date(request.acceptedAt).toLocaleDateString('pt-BR')}`,
                              }
                            : null,
                        ]}
                      />
                    </div>
                    <Badge tone={STAGE_LABEL[acceptedStage(request)].tone} dot size="md" className="self-start shrink-0">
                      {STAGE_LABEL[acceptedStage(request)].badge}
                    </Badge>
                  </div>

                  <div className="mt-3 space-y-3">
                    <ClientSuppliedBadge request={request} />
                    <ClientContact request={request} />
                  </div>

                  {request.responseDeadline && (
                    <ResponseDeadlineBanner deadline={request.responseDeadline} now={now} />
                  )}

                  {request.requestItems.length > 1 && (
                    <div className="mt-4">
                      <RequestItemsList request={request} showProposal />
                    </div>
                  )}

                  {request.proposal && (
                    <ProposalSummary
                      proposal={request.proposal}
                      itemCount={request.requestItems.length}
                    />
                  )}

                  {request.status === 'Aceito' &&
                    request.proposal?.status !== 'Aceita' &&
                    (!request.budgetStatus || request.budgetStatus === PROPOSAL_BUDGET_STATUS) &&
                    (refuseOpenId === request.id ? (
                      <RefusePanel
                        message="O pedido volta para os outros aplicadores da região e o orçamento gerado para você fica como cancelado. Você não verá mais este pedido."
                        reason={refuseReason}
                        onReasonChange={setRefuseReason}
                        loading={refusing}
                        onCancel={closeRefuse}
                        onConfirm={() => void handleRefuse(request.id)}
                      />
                    ) : proposalOpenId === request.id ? (
                      <ProposalPanel
                        request={request}
                        onCancel={() => setProposalOpenId(null)}
                        onSent={async () => {
                          setProposalOpenId(null);
                          await load();
                        }}
                      />
                    ) : (
                      <div className="mt-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-slate-800/80 pt-4">
                        <Button
                          variant="ghost"
                          icon={<X />}
                          onClick={() => openRefuse(request.id)}
                          className="hover:text-red-300 hover:bg-red-500/10"
                        >
                          Recusar orçamento
                        </Button>
                        <Button
                          variant="primary"
                          icon={<FileText />}
                          onClick={() => {
                            closeRefuse();
                            setProposalOpenId(request.id);
                          }}
                        >
                          {request.proposal ? 'Editar proposta' : 'Montar proposta'}
                        </Button>
                      </div>
                    ))}
                </Card>
              </li>
            ))}
          </ul>
            </>
          )}
        </section>
      )}

      {tab === 'expirados' && (
        <section aria-label="Pedidos com prazo de resposta expirado">
          {blockedCount === 0 ? (
            <Card>
              <EmptyState icon={<TimerOff />} title="Nenhum pedido expirado" />
            </Card>
          ) : (
          <ul className="space-y-2">
            {blocked.map((block) => (
              <li
                key={block.requestId}
                className="rounded-xl border border-slate-800 bg-slate-900/30 p-4 flex items-start gap-3"
              >
                <span className="grid place-items-center size-8 shrink-0 rounded-lg bg-red-500/10 text-red-400">
                  <TimerOff size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-200 break-words">{block.scopeLabel}</p>
                  <p className="mt-0.5 text-sm text-slate-400 leading-relaxed">
                    O valor não foi enviado em 1 hora e o pedido passou para outro aplicador. Ele volta
                    a aparecer para você em{' '}
                    <span className="text-slate-200 tabular-nums">{formatDateTime(block.blockedUntil)}</span>,
                    se ainda estiver aberto.
                  </p>
                </div>
              </li>
            ))}
          </ul>
          )}
        </section>
      )}
    </div>
  );
}

/** Ícone das abas só a partir do tablet: no celular as três abas precisam caber. */
function TabIcon({ children }: { children: ReactNode }) {
  return <span className="hidden sm:inline-flex">{children}</span>;
}

function RequestMeta({ items }: { items: ({ icon: ReactNode; text: string } | null)[] }) {
  const visible = items.filter((item): item is { icon: ReactNode; text: string } => item !== null);
  if (visible.length === 0) return null;
  return (
    <ul className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
      {visible.map((item) => (
        <li key={item.text} className="inline-flex items-center gap-1.5 [&_svg]:size-3.5 [&_svg]:text-slate-500">
          {item.icon}
          {item.text}
        </li>
      ))}
    </ul>
  );
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ResponseDeadlineBanner({ deadline, now }: { deadline: string; now: number }) {
  const minutes = Math.ceil((new Date(deadline).getTime() - now) / 60_000);
  const expired = minutes <= 0;
  const urgent = minutes <= 15;
  return (
    <Alert
      tone={urgent ? 'danger' : 'warning'}
      className="mt-4"
      title={
        expired
          ? 'Prazo de resposta expirado'
          : `Envie o valor até ${new Date(deadline).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · faltam ${minutes} min`
      }
    >
      {expired
        ? 'O pedido vai passar para outro aplicador.'
        : 'Depois disso o pedido passa para outro aplicador e fica bloqueado para você por 12 horas.'}
    </Alert>
  );
}

function requestTitle(request: ServiceRequest): string {
  const count = request.requestItems.length;
  if (count <= 1) return request.scopeLabel;
  return `${count} ${request.type === 'Automotivo' ? 'veículos' : 'itens'} no pedido`;
}

function ClientSuppliedBadge({ request }: { request: ServiceRequest }) {
  if (request.supplyMode !== 'mao_de_obra') return null;
  const single = request.requestItems.length === 1;
  return (
    <Badge tone="warning" icon={<Wrench />} size="md" className="whitespace-normal">
      Só a aplicação · cliente fornece
      {single && request.clientMaterial
        ? `: ${request.clientMaterial.product} · ${request.clientMaterial.color}`
        : ' o material'}
    </Badge>
  );
}

/**
 * Contato do cliente: só depois que ele aceita a proposta (fechamento). Antes
 * disso a API nem devolve o telefone; aqui fica só o aviso.
 */
function ClientContact({ request }: { request: ServiceRequest }) {
  const closed = request.proposal?.status === 'Aceita';
  const phone = request.client?.phone ?? '';

  if (!closed) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-slate-500">
        <Lock size={14} className="shrink-0" />
        Contato liberado quando o cliente aceitar sua proposta.
      </p>
    );
  }

  const whatsappUrl = buildWhatsAppUrl(
    phone,
    `Olá, ${request.client?.name || 'tudo bem'}! Aqui é da oficina que vai fazer o seu serviço pelo Aplica Pro (${requestTitle(request)}).`,
  );
  if (!whatsappUrl) {
    return <p className="text-sm text-slate-500">O cliente não cadastrou telefone.</p>;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass('success', 'md', 'max-sm:w-full')}
      >
        <MessageCircle />
        Conversar no WhatsApp
      </a>
      <a
        href={`tel:${phone}`}
        className="inline-flex items-center gap-1.5 text-sm text-slate-300 hover:text-white tabular-nums"
      >
        <Phone size={14} className="text-slate-500" />
        {parseStoredPhone(phone).formatted || phone}
      </a>
    </div>
  );
}

function ProposalSummary({
  proposal,
  itemCount,
}: {
  proposal: ServiceRequestProposal;
  itemCount: number;
}) {
  return (
    <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/50 px-4 py-3">
      <p className="text-xs font-medium text-slate-400">Sua proposta</p>
      <div className="mt-1.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-slate-300">
          {itemCount > 1
            ? `${itemCount} itens (detalhes acima)`
            : `${proposal.product} · ${proposal.color}`}
        </p>
        <p className="text-base font-semibold text-white tabular-nums">
          {itemCount > 1 && <span className="text-sm font-normal text-slate-400">Total: </span>}
          {formatCurrency(proposal.price)}
        </p>
      </div>
      {proposal.status === 'Recusada' && proposal.clientReason && (
        <p className="mt-2 text-sm text-red-300/90">Motivo do cliente: {proposal.clientReason}</p>
      )}
    </div>
  );
}

function RefusePanel({
  message,
  reason,
  onReasonChange,
  loading,
  onCancel,
  onConfirm,
}: {
  message: string;
  reason: string;
  onReasonChange: (value: string) => void;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="mt-4 space-y-3 rounded-lg border border-red-500/25 bg-red-500/5 p-4">
      <p className="text-sm font-medium text-white">Recusar este pedido?</p>
      <p className="-mt-2 text-sm text-slate-400 leading-relaxed">{message}</p>
      <Textarea
        value={reason}
        onChange={(e) => onReasonChange(e.target.value)}
        maxLength={500}
        rows={2}
        aria-label="Motivo da recusa (opcional)"
        placeholder="Motivo (opcional)"
      />
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Voltar
        </Button>
        <Button
          onClick={onConfirm}
          loading={loading}
          icon={<X />}
          className="bg-red-600 text-white border-transparent hover:bg-red-500 hover:border-transparent"
          variant="danger"
        >
          Confirmar recusa
        </Button>
      </div>
    </div>
  );
}

export function AvailabilityToggle({
  available,
  loading,
  onToggle,
  className,
}: {
  available: boolean | null;
  loading: boolean;
  onToggle: () => void;
  className?: string;
}) {
  const isOn = available === true;
  return (
    <button
      type="button"
      role="switch"
      onClick={onToggle}
      disabled={loading || available === null}
      aria-checked={isOn}
      aria-label={isOn ? 'Disponível para pedidos' : 'Indisponível para pedidos'}
      className={cn(
        'inline-flex items-center justify-between gap-3 h-10 pl-3.5 pr-2.5 rounded-lg border text-sm font-medium transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
        isOn
          ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-200 hover:border-emerald-500/50'
          : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-slate-600',
        className,
      )}
    >
      <span className="inline-flex items-center gap-2">
        <span className={cn('size-2 rounded-full', isOn ? 'bg-emerald-400' : 'bg-slate-500')} />
        {isOn ? 'Disponível' : 'Indisponível'}
      </span>
      <span
        aria-hidden
        className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', isOn ? 'bg-emerald-500' : 'bg-slate-700')}
      >
        {loading ? (
          <Loader2 size={12} className="absolute top-1 left-1/2 -translate-x-1/2 animate-spin text-white" />
        ) : (
          <span
            className={cn(
              'absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left]',
              isOn ? 'left-[18px]' : 'left-0.5',
            )}
          />
        )}
      </span>
    </button>
  );
}

function IneligibleNotice({
  reason,
  action,
}: {
  reason: 'sem-perfil' | 'sem-regiao' | 'nao-verificado' | 'offline';
  action?: ReactNode;
}) {
  const content = {
    'sem-perfil': {
      icon: <AlertCircle />,
      title: 'Perfil incompleto',
      body: 'Complete seu perfil de aplicador para receber pedidos.',
    },
    'sem-regiao': {
      icon: <MapPin />,
      title: 'Cidade não informada',
      body: 'Preencha cidade e UF no seu perfil — é por elas que os pedidos chegam até você.',
    },
    'nao-verificado': {
      icon: <ShieldOff />,
      title: 'Conta ainda não verificada',
      body: 'Só aplicadores verificados pela administração recebem pedidos. Fale com a administração da rede para liberar sua conta.',
    },
    offline: {
      icon: <PowerOff />,
      title: 'Você está indisponível',
      body: 'Enquanto estiver indisponível, pedidos novos não aparecem aqui. Fique disponível para voltar ao rodízio da sua cidade.',
    },
  }[reason];

  return (
    <Card className="border-amber-500/25">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <span className="grid place-items-center size-10 shrink-0 rounded-lg bg-amber-500/10 text-amber-400 [&_svg]:size-5">
          {content.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-white">{content.title}</h2>
          <p className="mt-0.5 text-sm text-slate-400 max-w-xl leading-relaxed">{content.body}</p>
        </div>
        {action && <div className="shrink-0 [&>*]:max-sm:w-full">{action}</div>}
      </div>
    </Card>
  );
}
