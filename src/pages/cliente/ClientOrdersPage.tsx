import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Check,
  ClipboardList,
  Clock,
  Handshake,
  Hourglass,
  Loader2,
  MessageSquareText,
  Phone,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import { ServiceRequest, ServiceRequestProposal } from '../../types';
import { clientService } from '../../services/clientService';
import { ROUTES } from '../../routes/paths';
import { formatCurrency } from '../../lib/utils';
import RequestItemsList from '../../components/marketplace/RequestItemsList';
import { Badge, Card, EmptyState, Tabs, type Tone } from '../../components/ui';

/** Abas pela ótica do cliente: primeiro o que depende dele. */
type OrdersTab = 'responder' | 'andamento' | 'fechados' | 'encerrados';
const TABS: OrdersTab[] = ['responder', 'andamento', 'fechados', 'encerrados'];

/** Em que pé está o pedido, em palavras de quem pediu o orçamento. */
type Situation =
  | 'responder'
  | 'preparando'
  | 'procurando'
  | 'nova-proposta'
  | 'fechado'
  | 'expirado'
  | 'cancelado';
type SituationFilter = Situation | 'todos';

/** Ordem na lista: o que pede ação ou está mais perto de virar serviço vem antes. */
const SITUATION_ORDER: Situation[] = [
  'responder',
  'preparando',
  'procurando',
  'nova-proposta',
  'fechado',
  'expirado',
  'cancelado',
];

const SITUATION: Record<Situation, { tab: OrdersTab; badge: string; filter: string; tone: Tone }> = {
  responder: { tab: 'responder', badge: 'Responda a proposta', filter: 'Para responder', tone: 'warning' },
  preparando: { tab: 'andamento', badge: 'Aplicador preparando o valor', filter: 'Preparando o valor', tone: 'brand' },
  procurando: { tab: 'andamento', badge: 'Procurando aplicador', filter: 'Procurando aplicador', tone: 'info' },
  'nova-proposta': {
    tab: 'andamento',
    badge: 'Aguardando nova proposta',
    filter: 'Aguardando nova proposta',
    tone: 'neutral',
  },
  fechado: { tab: 'fechados', badge: 'Serviço fechado', filter: 'Fechados', tone: 'success' },
  expirado: { tab: 'encerrados', badge: 'Ninguém aceitou no prazo', filter: 'Sem resposta', tone: 'neutral' },
  cancelado: { tab: 'encerrados', badge: 'Cancelado por você', filter: 'Cancelados', tone: 'danger' },
};

function situationOf(request: ServiceRequest): Situation {
  if (request.status === 'Cancelado') return 'cancelado';
  if (request.status === 'Expirado') return 'expirado';
  if (request.status === 'Aguardando aceite') return 'procurando';
  // Aceito: depende da proposta do aplicador.
  if (request.proposal?.status === 'Aceita') return 'fechado';
  if (request.proposal?.status === 'Enviada') return 'responder';
  // Recusada: o pedido segue com o mesmo aplicador, que pode mandar outra proposta.
  if (request.proposal?.status === 'Recusada') return 'nova-proposta';
  return 'preparando';
}

const TAB_EMPTY: Record<OrdersTab, { icon: ReactNode; title: string; description: string }> = {
  responder: {
    icon: <MessageSquareText />,
    title: 'Nenhuma proposta esperando sua resposta',
    description: 'Quando um aplicador enviar o valor do serviço, a proposta aparece aqui para você aceitar ou recusar.',
  },
  andamento: {
    icon: <Hourglass />,
    title: 'Nenhum pedido em andamento',
    description: 'Peça um orçamento e aplicadores verificados da sua cidade são avisados na hora.',
  },
  fechados: {
    icon: <Handshake />,
    title: 'Nenhum serviço fechado ainda',
    description: 'Quando você aceitar uma proposta, o serviço aparece aqui com o contato do aplicador.',
  },
  encerrados: {
    icon: <Archive />,
    title: 'Nenhum pedido encerrado',
    description: 'Pedidos que você cancelou ou que nenhum aplicador aceitou a tempo ficam guardados aqui.',
  },
};

/** Ícone das abas só a partir do tablet: no celular as quatro abas precisam caber. */
function TabIcon({ children }: { children: ReactNode }) {
  return <span className="hidden sm:inline-flex">{children}</span>;
}

function ProposalCard({
  proposal,
  laborOnly,
  itemCount,
  responding,
  onRespond,
}: {
  proposal: ServiceRequestProposal;
  laborOnly: boolean;
  itemCount: number;
  responding: boolean;
  onRespond: (accept: boolean, reason: string) => void;
}) {
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState('');

  return (
    <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-mono uppercase tracking-widest text-indigo-300">
          Proposta do aplicador
        </p>
        {proposal.status === 'Aceita' && (
          <span className="text-[10px] font-mono font-bold uppercase text-emerald-400">
            Você aceitou
          </span>
        )}
        {proposal.status === 'Recusada' && (
          <span className="text-[10px] font-mono font-bold uppercase text-red-400">
            Você recusou
          </span>
        )}
      </div>

      {itemCount > 1 ? (
        <p className="text-xs text-slate-400">
          Produto, cor e valor de cada item estão na lista acima.
        </p>
      ) : (
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500 shrink-0">Produto</dt>
            <dd className="text-slate-200 text-right">{proposal.product}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500 shrink-0">Cor / textura</dt>
            <dd className="text-slate-200 text-right">{proposal.color}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500 shrink-0">Tipo</dt>
            <dd className="text-slate-200 text-right">{proposal.materialType}</dd>
          </div>
        </dl>
      )}

      <p className="text-2xl font-bold text-white tracking-tight">
        {formatCurrency(proposal.price)}
        <span className="ml-2 text-[11px] font-normal text-slate-500">
          {itemCount > 1 ? 'total · ' : ''}
          {laborOnly ? 'só a aplicação — material por sua conta' : 'valor final'}
        </span>
      </p>

      {proposal.note && (
        <p className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-2.5 whitespace-pre-line">
          {proposal.note}
        </p>
      )}

      {proposal.status === 'Recusada' && (
        <p className="text-xs text-slate-500">
          O aplicador pode enviar uma nova proposta.
        </p>
      )}

      {proposal.status === 'Enviada' &&
        (refusing ? (
          <div className="space-y-2">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Conte o motivo (opcional) — ajuda o aplicador a ajustar a proposta"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:ring-2 focus:ring-red-500 focus:border-transparent placeholder:text-slate-600"
            />
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefusing(false)}
                disabled={responding}
                className="h-10 px-4 rounded-xl border border-slate-800 text-sm text-slate-400 hover:text-white disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => onRespond(false, reason)}
                disabled={responding}
                className="flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-bold"
              >
                {responding ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />}
                Confirmar recusa
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setRefusing(true)}
              disabled={responding}
              className="flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-slate-800 text-sm text-slate-400 hover:text-red-300 hover:border-red-500/30 disabled:opacity-50"
            >
              <X size={14} />
              Recusar
            </button>
            <button
              type="button"
              onClick={() => onRespond(true, '')}
              disabled={responding}
              className="flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold"
            >
              {responding ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              Aceitar proposta
            </button>
          </div>
        ))}
    </div>
  );
}

function hoursLeft(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return 'expirando';
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 1) return `${hours}h restantes`;
  return `${Math.max(1, Math.round(ms / 60_000))} min restantes`;
}

export default function ClientOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('aba');
  const [situationFilter, setSituationFilter] = useState<SituationFilter>('todos');
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [responding, setResponding] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRequests(await clientService.getRequests());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar seus pedidos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const situationCounts = useMemo(() => {
    const counts = Object.fromEntries(SITUATION_ORDER.map((s) => [s, 0])) as Record<Situation, number>;
    requests.forEach((r) => {
      counts[situationOf(r)] += 1;
    });
    return counts;
  }, [requests]);

  const tabCounts = useMemo(() => {
    const counts: Record<OrdersTab, number> = { responder: 0, andamento: 0, fechados: 0, encerrados: 0 };
    SITUATION_ORDER.forEach((s) => {
      counts[SITUATION[s].tab] += situationCounts[s];
    });
    return counts;
  }, [situationCounts]);

  // Sem aba na URL: abre onde há algo para fazer (proposta para responder) ou acompanhar.
  const tab: OrdersTab =
    tabParam && (TABS as string[]).includes(tabParam)
      ? (tabParam as OrdersTab)
      : (TABS.find((t) => tabCounts[t] > 0) ?? 'andamento');

  const setTab = (next: OrdersTab) => {
    setSituationFilter('todos');
    setSearchParams({ aba: next }, { replace: true });
  };

  const tabSituations = SITUATION_ORDER.filter((s) => SITUATION[s].tab === tab && situationCounts[s] > 0);

  const visibleRequests = useMemo(
    () =>
      requests
        .filter((r) => SITUATION[situationOf(r)].tab === tab)
        .filter((r) => situationFilter === 'todos' || situationOf(r) === situationFilter)
        .sort(
          (a, b) =>
            SITUATION_ORDER.indexOf(situationOf(a)) - SITUATION_ORDER.indexOf(situationOf(b)) ||
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
    [requests, tab, situationFilter],
  );

  // Filtro que ficou vazio (ex.: a última proposta foi respondida) volta para "Todos".
  useEffect(() => {
    if (situationFilter !== 'todos' && situationCounts[situationFilter] === 0) setSituationFilter('todos');
  }, [situationFilter, situationCounts]);

  const handleCancel = async (id: string) => {
    setCancelling(id);
    try {
      await clientService.cancelRequest(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao cancelar');
    } finally {
      setCancelling(null);
    }
  };

  const handleRespond = async (id: string, accept: boolean, reason: string) => {
    setResponding(id);
    setError('');
    try {
      await clientService.respondProposal(id, accept, reason);
      await load();
      // Leva o pedido junto: aceito vira serviço fechado; recusado segue em andamento.
      setTab(accept ? 'fechados' : 'andamento');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao responder a proposta');
      await load();
    } finally {
      setResponding(null);
    }
  };

  const tabTotal = tabCounts[tab];
  const filtered = situationFilter !== 'todos';
  const empty = TAB_EMPTY[tab];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-[10px] text-emerald-400 font-mono tracking-widest uppercase">
            Área do Cliente
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">Meus pedidos</h1>
        </div>
        <Link
          to={ROUTES.client.newRequest}
          className="shrink-0 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors"
        >
          <Plus size={16} />
          Pedir orçamento
        </Link>
      </header>

      {error && (
        <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <Loader2 size={20} className="animate-spin" />
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-6 py-14 text-center">
          <span className="mx-auto grid place-items-center w-12 h-12 rounded-xl bg-slate-800 text-slate-500">
            <ClipboardList size={22} />
          </span>
          <h2 className="mt-4 text-base font-bold text-white">Nenhum pedido ainda</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            Peça um orçamento e aplicadores verificados da sua cidade são avisados na hora.
          </p>
          <Link
            to={ROUTES.client.newRequest}
            className="mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors"
          >
            <Plus size={16} />
            Pedir orçamento
          </Link>
        </div>
      ) : (
        <>
          <Tabs<OrdersTab>
            aria-label="Filtrar pedidos"
            value={tab}
            onChange={setTab}
            // No celular as quatro abas não cabem numa linha: viram uma grade 2 × 2.
            className="max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-1 max-sm:border-b-0 max-sm:[&>button]:justify-center max-sm:[&>button]:border-b max-sm:[&>button]:border-slate-800"
            items={[
              {
                value: 'responder',
                label: 'Para responder',
                icon: <TabIcon><MessageSquareText /></TabIcon>,
                count: tabCounts.responder,
              },
              {
                value: 'andamento',
                label: 'Em andamento',
                icon: <TabIcon><Hourglass /></TabIcon>,
                count: tabCounts.andamento,
              },
              {
                value: 'fechados',
                label: 'Fechados',
                icon: <TabIcon><Handshake /></TabIcon>,
                count: tabCounts.fechados,
              },
              {
                value: 'encerrados',
                label: 'Encerrados',
                icon: <TabIcon><Archive /></TabIcon>,
                count: tabCounts.encerrados,
              },
            ]}
          />

          {tabTotal === 0 ? (
            <Card>
              <EmptyState
                icon={empty.icon}
                title={empty.title}
                description={empty.description}
                action={
                  tab === 'andamento' ? (
                    <Link
                      to={ROUTES.client.newRequest}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors"
                    >
                      <Plus size={16} />
                      Pedir orçamento
                    </Link>
                  ) : tab === 'responder' && tabCounts.andamento > 0 ? (
                    <button
                      type="button"
                      onClick={() => setTab('andamento')}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-700 text-sm font-medium text-slate-200 hover:text-white hover:border-slate-600"
                    >
                      Ver {tabCounts.andamento}{' '}
                      {tabCounts.andamento === 1 ? 'pedido em andamento' : 'pedidos em andamento'}
                    </button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <section aria-label="Lista de pedidos" className="space-y-4">
              {tabSituations.length > 1 && (
                <Tabs<SituationFilter>
                  variant="segmented"
                  aria-label="Filtrar por situação"
                  className="max-sm:flex max-sm:flex-wrap"
                  value={situationFilter}
                  onChange={setSituationFilter}
                  items={[
                    { value: 'todos', label: 'Todos', count: tabTotal },
                    ...tabSituations.map((s) => ({
                      value: s,
                      label: SITUATION[s].filter,
                      count: situationCounts[s],
                    })),
                  ]}
                />
              )}

              <ul className="space-y-3">
                {visibleRequests.map((request) => {
                  const situation = SITUATION[situationOf(request)];
                  return (
                    <li
                      key={request.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4"
                    >
                      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white">
                            {request.requestItems.length > 1
                              ? `${request.requestItems.length} ${request.type === 'Automotivo' ? 'veículos' : 'itens'} no pedido`
                              : request.scopeLabel}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {request.requestItems.length === 1 && `${request.materialType} · `}
                            {request.estimatedM2} m² ·{' '}
                            {new Date(request.createdAt).toLocaleDateString('pt-BR')}
                          </p>
                          {request.supplyMode === 'mao_de_obra' && (
                            <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1">
                              <Wrench size={12} />
                              Só a aplicação · você fornece
                              {request.requestItems.length === 1 && request.clientMaterial
                                ? `: ${request.clientMaterial.product} · ${request.clientMaterial.color}`
                                : ' o material'}
                            </p>
                          )}
                        </div>
                        <Badge tone={situation.tone} dot size="md" className="self-start shrink-0">
                          {situation.badge}
                        </Badge>
                      </div>

                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-bold text-white tracking-tight">
                          {formatCurrency(request.priceMin)}
                        </span>
                        <span className="text-slate-600 text-sm">a</span>
                        <span className="text-lg font-bold text-white tracking-tight">
                          {formatCurrency(request.priceMax)}
                        </span>
                        <span className="text-[11px] text-slate-600">estimativa prévia</span>
                      </div>

                      <RequestItemsList request={request} showProposal />

                      {request.status === 'Aguardando aceite' && request.reopenedReason && (
                        <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2.5">
                          {request.reopenedReason === 'prazo_resposta_expirado'
                            ? 'Validade da resposta expirada: o aplicador anterior não enviou o valor em 1 hora. Seu pedido voltou para outros aplicadores da região.'
                            : 'O aplicador anterior desistiu do pedido. Ele voltou para outros aplicadores da região.'}
                        </p>
                      )}

                      {request.status === 'Aguardando aceite' && (
                        <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-800">
                          <p className="flex items-center gap-1.5 text-xs text-amber-400/80 pt-3">
                            <Clock size={13} />
                            {hoursLeft(request.expiresAt)}
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleCancel(request.id)}
                            disabled={cancelling === request.id}
                            className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-400 disabled:opacity-50"
                          >
                            {cancelling === request.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <X size={13} />
                            )}
                            Cancelar
                          </button>
                        </div>
                      )}

                      {request.status === 'Aceito' && request.applicator && (
                        <div className="pt-3 border-t border-slate-800">
                          <p className="text-[10px] font-mono uppercase tracking-widest text-slate-600">
                            Aplicador responsável
                          </p>
                          <p className="mt-1.5 text-sm font-medium text-white">
                            {request.applicator.businessName || request.applicator.name}
                          </p>
                          {request.applicator.phone && (
                            <a
                              href={`tel:${request.applicator.phone}`}
                              className="mt-1 inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300"
                            >
                              <Phone size={13} />
                              {request.applicator.phone}
                            </a>
                          )}
                        </div>
                      )}

                      {request.status === 'Aceito' &&
                        (request.proposal ? (
                          <ProposalCard
                            proposal={request.proposal}
                            laborOnly={request.supplyMode === 'mao_de_obra'}
                            itemCount={request.requestItems.length}
                            responding={responding === request.id}
                            onRespond={(accept, reason) => void handleRespond(request.id, accept, reason)}
                          />
                        ) : (
                          <p className="text-xs text-slate-500">
                            O aplicador está preparando a proposta com o material e o valor final.
                            {request.responseDeadline && (
                              <>
                                {' '}
                                Ele tem até{' '}
                                <strong className="text-slate-300">
                                  {new Date(request.responseDeadline).toLocaleTimeString('pt-BR', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </strong>{' '}
                                para enviar. Se não enviar, seu pedido volta para outros aplicadores.
                              </>
                            )}
                          </p>
                        ))}

                      {request.status === 'Expirado' && (
                        <p className="pt-3 border-t border-slate-800 text-xs text-slate-500">
                          Nenhum aplicador aceitou no prazo.{' '}
                          <Link
                            to={ROUTES.client.newRequest}
                            className="text-emerald-400 hover:text-emerald-300 font-medium"
                          >
                            Reenviar pedido
                          </Link>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>

              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span>
                  {filtered ? `${visibleRequests.length} de ${tabTotal}` : tabTotal}{' '}
                  {tabTotal === 1 ? 'pedido nesta aba' : 'pedidos nesta aba'} · {requests.length} no total
                </span>
                {filtered && (
                  <button
                    type="button"
                    onClick={() => setSituationFilter('todos')}
                    className="inline-flex items-center gap-1 font-medium text-slate-300 hover:text-white"
                  >
                    <X size={12} />
                    Limpar filtro
                  </button>
                )}
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
