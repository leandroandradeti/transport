import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bus,
  RefreshCw,
  Users,
} from 'lucide-react';
import { api } from '../api';
import { usePolling } from '../hooks';
import { PageHeader } from '../components/UI';

const numberFormat = new Intl.NumberFormat('pt-BR');

const requestTypes = [
  {
    label: 'Trocas de endereço',
    total: 'trocas_endereco_total',
    pending: 'trocas_endereco_pendentes',
  },
  {
    label: 'Trocas de turno',
    total: 'trocas_turno_total',
    pending: 'trocas_turno_pendentes',
  },
  {
    label: 'Inclusões',
    total: 'inclusoes_total',
    pending: 'inclusoes_pendentes',
  },
  {
    label: 'Exclusões',
    total: 'exclusoes_total',
    pending: 'exclusoes_pendentes',
  },
];

function MetricCard({ title, value, detail, icon: Icon, tone }) {
  const iconStyles = {
    blue: 'bg-blue-50 text-blue-700',
    violet: 'bg-violet-50 text-violet-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            {numberFormat.format(value || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconStyles[tone]}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </article>
  );
}

function RequestVolumeChart({ stats }) {
  const rows = requestTypes.map((type) => ({
    label: type.label,
    total: Math.max(0, stats[type.total] || 0),
    pending: Math.max(0, stats[type.pending] || 0),
  }));
  const maxTotal = Math.max(1, ...rows.map((row) => row.total));

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Fluxos de solicitação</h2>
          <p className="mt-1 text-sm text-slate-500">Volume registrado por tipo e situação atual.</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
            Pendentes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
            Demais status
          </span>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        {rows.map((row) => {
          const pending = Math.min(row.pending, row.total);
          const remaining = row.total - pending;
          const barWidth = (row.total / maxTotal) * 100;
          const pendingWidth = row.total ? (pending / row.total) * 100 : 0;
          return (
            <div key={row.label}>
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-slate-700">{row.label}</span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {numberFormat.format(row.total)}
                </span>
              </div>
              <div
                className="h-3 overflow-hidden rounded-full bg-slate-100"
                role="img"
                aria-label={`${row.label}: ${row.total} no total, ${pending} pendentes e ${remaining} em outros status`}
              >
                <div className="flex h-full overflow-hidden rounded-full" style={{ width: `${barWidth}%` }}>
                  <span className="h-full bg-amber-400" style={{ width: `${pendingWidth}%` }} />
                  <span className="h-full bg-blue-500" style={{ width: `${100 - pendingWidth}%` }} />
                </div>
              </div>
              <div className="mt-1.5 flex gap-4 text-xs text-slate-500">
                <span>{numberFormat.format(pending)} pendentes</span>
                <span>{numberFormat.format(remaining)} demais status</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function RidershipChart({ active, usingBus }) {
  const activeCount = Math.max(0, active || 0);
  const busCount = Math.min(activeCount, Math.max(0, usingBus || 0));
  const otherCount = activeCount - busCount;
  const percent = activeCount ? Math.round((busCount / activeCount) * 100) : 0;
  const chartStyle = activeCount
    ? { background: `conic-gradient(#2563eb 0 ${percent}%, #e2e8f0 ${percent}% 100%)` }
    : { background: '#e2e8f0' };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Uso do fretado</h2>
        <p className="mt-1 text-sm text-slate-500">Adesão entre colaboradores ativos.</p>
      </div>
      <div className="mt-6 flex flex-col items-center">
        <div
          className="relative flex h-44 w-44 items-center justify-center rounded-full"
          style={chartStyle}
          role="img"
          aria-label={`${percent}% dos colaboradores ativos usam o fretado`}
        >
          <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-white shadow-inner">
            <span className="text-3xl font-semibold tracking-tight text-slate-950">{percent}%</span>
            <span className="mt-1 text-xs text-slate-500">dos ativos</span>
          </div>
        </div>
        <div className="mt-6 grid w-full grid-cols-2 gap-3">
          <div className="rounded-xl bg-blue-50 px-3 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-800">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
              Usam fretado
            </div>
            <p className="mt-1.5 text-lg font-semibold text-blue-950">{numberFormat.format(busCount)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              Outros ativos
            </div>
            <p className="mt-1.5 text-lg font-semibold text-slate-900">{numberFormat.format(otherCount)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const fetchStats = useCallback(() => api.getStats(), []);
  const { data: stats, loading, error, reload } = usePolling(fetchStats, 15000);

  if (!stats && loading) {
    return (
      <div className="flex h-64 items-center justify-center" role="status" aria-live="polite" aria-label="Carregando indicadores">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!stats) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">
        <h1 className="font-semibold">Não foi possível carregar os indicadores</h1>
        <p className="mt-1 text-sm">{error || 'Tente novamente em instantes.'}</p>
        <button
          type="button"
          onClick={reload}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Painel de indicadores"
        subtitle="Indicadores gerais do transporte fretado e dos fluxos de solicitação."
      >
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Atualizar
        </button>
      </PageHeader>

      {error && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Não foi possível atualizar os dados agora. Exibindo a última leitura disponível.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Colaboradores cadastrados"
          value={stats.total_colaboradores}
          detail="Base completa"
          icon={Users}
          tone="blue"
        />
        <MetricCard
          title="Colaboradores ativos"
          value={stats.colaboradores_ativos}
          detail="Cadastros ativos"
          icon={Activity}
          tone="violet"
        />
        <MetricCard
          title="Usam fretado"
          value={stats.usando_fretado}
          detail="Entre os ativos"
          icon={Bus}
          tone="emerald"
        />
        <MetricCard
          title="Pendências abertas"
          value={stats.total_pendencias}
          detail="Aguardando tratamento"
          icon={AlertTriangle}
          tone="amber"
        />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <RequestVolumeChart stats={stats} />
        </div>
        <RidershipChart active={stats.colaboradores_ativos} usingBus={stats.usando_fretado} />
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">Acompanhe a rotina operacional</h2>
            <p className="mt-1 text-sm text-slate-600">
              Acesse solicitações pendentes e as áreas de gestão do fretado.
            </p>
          </div>
        </div>
        <Link
          to="/operacoes"
          className="inline-flex flex-shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          Abrir operações
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
