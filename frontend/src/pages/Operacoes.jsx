import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bus,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Route,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import { formatDate, isOverdue, usePolling } from '../hooks';
import { EmptyState, PageHeader, StatusBadge, TipoBadge } from '../components/UI';
import { useAuth } from '../AuthContext';

function QuickAccessCard({ title, description, metric, icon: Icon, href, color = 'blue' }) {
  const colors = {
    blue: 'border-blue-200 bg-blue-50 text-blue-700 group-hover:bg-blue-100',
    violet: 'border-violet-200 bg-violet-50 text-violet-700 group-hover:bg-violet-100',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700 group-hover:bg-emerald-100',
    amber: 'border-amber-200 bg-amber-50 text-amber-700 group-hover:bg-amber-100',
    slate: 'border-slate-200 bg-slate-50 text-slate-700 group-hover:bg-slate-100',
  };

  return (
    <Link
      to={href}
      className="group rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      <div className="flex items-start gap-3">
        <div className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg border ${colors[color]}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-semibold text-gray-900">{title}</h2>
            {metric !== null && metric !== undefined && metric !== '' && (
              <span className="whitespace-nowrap rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                {metric}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-gray-500">{description}</p>
          <span className="mt-3 inline-flex text-sm font-medium text-blue-700 group-hover:underline">Acessar</span>
        </div>
      </div>
    </Link>
  );
}

const requestActions = {
  troca_endereco: { route: '/trocas-endereco', update: api.updateTrocaEnderecoStatus },
  troca_turno: { route: '/trocas-turno', update: api.updateTrocaTurnoStatus },
  inclusao: { route: '/colaboradores', update: api.updateInclusaoStatus },
  exclusao: { route: '/exclusoes', update: api.updateExclusaoStatus },
};

export default function Operacoes() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageOperations = ['admin', 'operacao', 'administrativo', 'usuario'].includes(user?.role);
  const fetchStats = useCallback(() => api.getStats(), []);
  const fetchPendencias = useCallback(() => api.getPendencias(), []);
  const {
    data: stats,
    loading: loadingStats,
    error: statsError,
    reload: reloadStats,
  } = usePolling(fetchStats, 15000);
  const {
    data: pendencias,
    loading: loadingPendencias,
    error: pendenciasError,
    reload: reloadPendencias,
  } = usePolling(fetchPendencias, 15000);
  const [selected, setSelected] = useState(null);
  const [processing, setProcessing] = useState(false);
  const pendingItems = pendencias || [];

  async function handleAction(action) {
    if (!selected) return;
    const config = requestActions[selected.tipo];
    if (!config) return;

    setProcessing(true);
    try {
      await config.update(selected.id, action);
      setSelected(null);
      reloadPendencias();
      reloadStats();
    } catch (error) {
      window.alert(`Erro ao atualizar solicitação: ${error.message}`);
    } finally {
      setProcessing(false);
    }
  }

  const isInitialLoading = (!stats && loadingStats) || (!pendencias && loadingPendencias);

  if (isInitialLoading) {
    return (
      <div className="flex h-64 items-center justify-center" aria-label="Carregando operações">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <PageHeader
        title="Central de operações"
        subtitle="Acesse as principais áreas do fretado e acompanhe o que precisa de atenção."
      />

      {(statsError || pendenciasError) && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Não foi possível carregar todos os dados. {statsError || pendenciasError}
        </div>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">Acesso rápido</h2>
        {canManageOperations ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <QuickAccessCard
              title="Colaboradores"
              description="Consulte e atualize cadastros e locais de embarque."
              metric={stats?.total_colaboradores}
              icon={Users}
              href="/colaboradores"
              color="blue"
            />
            <QuickAccessCard
              title="Planejamento logístico"
              description="Consulte endereços e explore a simulação de rotas."
              icon={Route}
              href="/planejamento-logistico"
              color="violet"
            />
            <QuickAccessCard
              title="Trocas de endereço"
              description="Registre ou acompanhe mudanças de endereço."
              metric={stats?.trocas_endereco_pendentes ? `${stats.trocas_endereco_pendentes} pendentes` : 'Em dia'}
              icon={MapPin}
              href="/trocas-endereco"
              color="emerald"
            />
            <QuickAccessCard
              title="Trocas de turno"
              description="Consulte solicitações e atualize os turnos."
              metric={stats?.trocas_turno_pendentes ? `${stats.trocas_turno_pendentes} pendentes` : 'Em dia'}
              icon={Clock}
              href="/trocas-turno"
              color="amber"
            />
            <QuickAccessCard
              title="Cancelamentos"
              description="Consulte cancelamentos e desligamentos."
              metric={(stats?.exclusoes_total || 0) + (stats?.desligados_total || 0) + (stats?.cancelamentos_fretado || 0)}
              icon={Bus}
              href="/cancelamentos"
              color="slate"
            />
            <QuickAccessCard
              title="Relatórios"
              description="Consulte os registros e relatórios operacionais."
              icon={BarChart3}
              href="/relatorios-gestor"
              color="blue"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <QuickAccessCard
              title="Relatórios"
              description="Consulte os registros e relatórios operacionais."
              icon={BarChart3}
              href="/relatorios-gestor"
              color="blue"
            />
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center gap-2 border-b border-gray-200 bg-gray-50 px-4 py-3">
          <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <h2 className="font-semibold text-gray-900">
            Solicitações que precisam de atenção ({pendingItems.length})
          </h2>
        </div>
        {pendingItems.length === 0 ? (
          <EmptyState
            compact
            icon={CheckCircle2}
            title={pendenciasError ? 'Solicitações indisponíveis' : 'Tudo em dia!'}
            description={pendenciasError ? 'Não foi possível consultar as pendências.' : 'Não há solicitações aguardando ação.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Tipo</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Matrícula</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Nome</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Descrição</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Data limite</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {pendingItems.map((item) => (
                  <tr
                    key={`${item.tipo}-${item.id}`}
                    onClick={() => setSelected(item)}
                    className={`cursor-pointer transition-colors ${
                      isOverdue(item.data_limite) ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-blue-50'
                    }`}
                  >
                    <td className="px-4 py-3 text-sm"><TipoBadge tipo={item.tipo} /></td>
                    <td className="px-4 py-3 font-mono text-sm text-gray-700">{item.matricula || '—'}</td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.nome}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-sm text-gray-600">{item.descricao}</td>
                    <td className="px-4 py-3 text-sm">
                      <span className={isOverdue(item.data_limite) ? 'font-semibold text-red-600' : 'text-gray-700'}>
                        {formatDate(item.data_limite)}
                        {isOverdue(item.data_limite) && ' · Atrasada'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm"><StatusBadge status={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => !processing && setSelected(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pending-title"
            className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 id="pending-title" className="font-semibold text-gray-900">Solicitação pendente</h2>
                <TipoBadge tipo={selected.tipo} />
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                disabled={processing}
                className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
                aria-label="Fechar detalhes"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </header>

            <div className="space-y-3 px-6 py-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500">Matrícula</p>
                  <p className="mt-1 font-mono font-medium text-gray-900">{selected.matricula || '—'}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500">Nome</p>
                  <p className="mt-1 font-medium text-gray-900">{selected.nome}</p>
                </div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">Descrição</p>
                <p className="mt-1 text-gray-700">{selected.descricao}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500">Data limite</p>
                  <p className={`mt-1 font-medium ${isOverdue(selected.data_limite) ? 'text-red-600' : 'text-gray-900'}`}>
                    {formatDate(selected.data_limite)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500">Status</p>
                  <div className="mt-1"><StatusBadge status={selected.status} /></div>
                </div>
              </div>
            </div>

            <footer className="flex items-center gap-2 border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button
                type="button"
                onClick={() => handleAction('processado')}
                disabled={processing}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Processar
              </button>
              <button
                type="button"
                onClick={() => handleAction('cancelado')}
                disabled={processing}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  navigate(requestActions[selected.tipo]?.route || '/operacoes');
                }}
                disabled={processing}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-white disabled:opacity-50"
                aria-label="Abrir área relacionada"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
