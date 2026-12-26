import { useEffect, useMemo, useState } from 'react';
import { Shield, Search, ArrowLeft, ArrowRight, Eye } from 'lucide-react';
import { api } from '../api';
import { DataTable, FilterSelect, Modal, TipoBadge } from '../components/UI';
import { formatDateTime } from '../hooks';

const defaultLimit = 20;

const fluxoOptions = [
  { value: '', label: 'Todos os fluxos' },
  { value: 'inclusao', label: 'Inclusão' },
  { value: 'troca_endereco', label: 'Troca de Endereço' },
  { value: 'troca_turno', label: 'Troca de Turno' },
  { value: 'exclusao', label: 'Exclusão' },
  { value: 'desligado', label: 'Desligado' },
  { value: 'cancelamento_fretado', label: 'Cancelamento Fretado' },
  { value: 'colaborador', label: 'Colaborador' },
];

const fluxoMap = {
  inclusao: 'Inclusão',
  troca_endereco: 'Troca de Endereço',
  troca_turno: 'Troca de Turno',
  exclusao: 'Exclusão',
  desligado: 'Desligado',
  cancelamento_fretado: 'Cancelamento Fretado',
  colaborador: 'Colaborador',
};

const actionMap = {
  create: 'Criado',
  update: 'Atualizado',
  delete: 'Removido',
  status_processado: 'Processado',
  status_cancelado: 'Cancelado',
};

function getFluxoFromOperacao(op) {
  if (!op) return 'outro';
  if (op.includes('inclusao')) return 'inclusao';
  if (op.includes('troca_endereco')) return 'troca_endereco';
  if (op.includes('troca_turno')) return 'troca_turno';
  if (op.includes('exclusao')) return 'exclusao';
  if (op.includes('desligado')) return 'desligado';
  if (op.includes('cancelamento_fretado')) return 'cancelamento_fretado';
  if (op.includes('colaborador')) return 'colaborador';
  return 'outro';
}

function formatAction(op) {
  if (!op) return 'Ação desconhecida';
  if (op.includes('status')) {
    const suffix = op.split('_').slice(-1)[0];
    return actionMap[`status_${suffix}`] || 'Mudança de status';
  }
  const parts = op.split('_');
  const verb = parts.slice(-1)[0];
  return actionMap[verb] || op;
}

const auditFieldLabels = {
  id: 'ID',
  colaborador_id: 'Colaborador',
  endereco: 'Endereço',
  local_embarque: 'Local de Embarque',
  referencia: 'Referência',
  horario: 'Horário',
  linha: 'Linha',
  turno_atual: 'Turno Atual',
  turno_novo: 'Turno Novo',
  a_partir_de: 'A partir de',
  user: 'Usuário',
  prioridade: 'Prioridade',
  status: 'Status',
  created_at: 'Criado em',
  updated_at: 'Atualizado em',
};

function formatAuditKey(key) {
  return auditFieldLabels[key] || key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatAuditValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  return String(value);
}

function isSameAuditValue(a, b) {
  if (a === b) return true;
  if (a === null || a === undefined || a === '') return b === null || b === undefined || b === '';
  if (b === null || b === undefined || b === '') return false;
  return String(a) === String(b);
}

function AuditData({ snapshot = {} }) {
  const entries = Object.keys(snapshot || {})
    .filter((key) => key !== 'updated_at')
    .map((key) => [key, snapshot[key]])
    .filter(([, value]) => value !== undefined && value !== null && value !== '');

  if (entries.length === 0) {
    return <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">Nenhum registro disponível.</div>;
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      {entries.map(([key, value]) => (
        <div key={key} className="grid grid-cols-[160px_1fr] gap-3 px-3 py-3 border-b last:border-b-0">
          <div className="text-xs uppercase tracking-wide text-slate-500">{formatAuditKey(key)}</div>
          <div className="text-sm text-slate-700">{formatAuditValue(value)}</div>
        </div>
      ))}
    </div>
  );
}

function AuditDiff({ before = {}, after = {} }) {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  const entries = Array.from(keys)
    .filter((key) => key !== 'updated_at')
    .map((key) => {
      const beforeValue = before?.[key];
      const afterValue = after?.[key];
      const beforeHasValue = beforeValue !== undefined && beforeValue !== null && beforeValue !== '';
      const afterHasValue = afterValue !== undefined && afterValue !== null && afterValue !== '';
      return { key, beforeValue, afterValue, beforeHasValue, afterHasValue };
    })
    .filter(({ beforeHasValue, afterHasValue, key, beforeValue, afterValue }) => (beforeHasValue || afterHasValue) && !isSameAuditValue(beforeValue, afterValue));

  if (entries.length === 0) {
    return <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">Nenhuma diferença registrada.</div>;
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="grid grid-cols-[160px_1fr_1fr] gap-3 px-3 py-3 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 border-b">
        <div>Campo</div>
        <div>Antes</div>
        <div>Depois</div>
      </div>
      {entries.map(({ key, beforeValue, afterValue }) => (
        <div key={key} className="grid grid-cols-[160px_1fr_1fr] gap-3 px-3 py-3 border-b last:border-b-0 items-start">
          <div className="text-xs uppercase tracking-wide text-slate-500">{formatAuditKey(key)}</div>
          <div className="text-sm text-slate-700">{formatAuditValue(beforeValue)}</div>
          <div className="text-sm text-slate-900 font-semibold">{formatAuditValue(afterValue)}</div>
        </div>
      ))}
    </div>
  );
}

export default function Auditoria() {
  const [filters, setFilters] = useState({ termo: '', fluxo: '', usuario: '', created_after: '', created_before: '' });
  const [data, setData] = useState({ total: 0, items: [], por_fluxo: {} });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  const params = useMemo(() => {
    const p = { skip: page * defaultLimit, limit: defaultLimit };
    if (filters.termo) p.search = filters.termo;
    if (filters.fluxo) p.operacao = filters.fluxo;
    if (filters.usuario) p.usuario = filters.usuario;
    if (filters.created_after) p.created_after = filters.created_after;
    if (filters.created_before) p.created_before = filters.created_before;
    return p;
  }, [filters, page]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await api.getAuditoria(params);
        if (active) setData(result);
      } catch (err) {
        console.error(err);
        if (active) setError(err.message || 'Erro ao carregar a auditoria.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [params]);

  const setFilter = (key, value) => {
    setPage(0);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const totalPages = Math.max(0, Math.ceil((data.total || 0) / defaultLimit) - 1);
  const canPrev = page > 0;
  const canNext = page < totalPages;

  const fluxoCards = useMemo(() => Object.entries(data.por_fluxo || {}).map(([fluxo, count]) => ({ fluxo, count })), [data.por_fluxo]);

  const columns = [
    { key: 'id', label: 'ID' },
    { key: 'fluxo', label: 'Fluxo', render: (row) => <TipoBadge tipo={getFluxoFromOperacao(row.operacao)} /> },
    { key: 'operacao', label: 'Operação', render: (row) => formatAction(row.operacao) },
    { key: 'registro_afetado', label: 'Registro', render: (row) => row.registro_afetado || '—' },
    { key: 'usuario', label: 'Usuário', render: (row) => row.usuario || '—' },
    { key: 'created_at', label: 'Criado em', render: (row) => formatDateTime(row.created_at) },
    { key: 'acoes', label: 'Ações', render: (row) => (
      <button
        onClick={() => setSelected(row)}
        className="px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
      >
        Ver
      </button>
    ) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Shield className="w-7 h-7 text-blue-600" /> Logs de Auditoria
          </h1>
          <p className="text-sm text-gray-500 mt-1">Histórico completo do sistema. Use filtros para localizar fluxos e operações específicas.</p>
          <p className="text-sm text-slate-500 mt-2">Esta página exibe apenas o histórico de auditoria. As telas operacionais são usadas para processar solicitações.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm text-gray-600">
          <div>
            <span className="block text-slate-500">Total de eventos</span>
            <span className="text-xl font-semibold text-gray-900">{data.total ?? 0}</span>
          </div>
          <div>
            <span className="block text-slate-500">Página</span>
            <span className="text-xl font-semibold text-gray-900">{page + 1} de {totalPages + 1}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <FilterSelect label="Fluxo" value={filters.fluxo} onChange={(v) => setFilter('fluxo', v)} options={fluxoOptions} />
        <div className="flex flex-col gap-1">
          <label className="text-sm text-gray-600">Pesquisar</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              value={filters.termo}
              onChange={(e) => setFilter('termo', e.target.value)}
              placeholder="Fluxo, usuário ou registro"
              className="w-full border border-gray-300 rounded-md px-3 py-2 pl-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-gray-600">Usuário</label>
          <input
            type="text"
            value={filters.usuario}
            onChange={(e) => setFilter('usuario', e.target.value)}
            placeholder="Nome do usuário"
            className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Criado depois</label>
            <input type="date" value={filters.created_after} onChange={(e) => setFilter('created_after', e.target.value)} className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Criado antes</label>
            <input type="date" value={filters.created_before} onChange={(e) => setFilter('created_before', e.target.value)} className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        {fluxoCards.map((card) => (
          <div key={card.fluxo} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="text-xs uppercase tracking-wide text-slate-500">{fluxoMap[card.fluxo] || 'Outro'}</div>
            <div className="mt-3 text-3xl font-bold text-gray-900">{card.count}</div>
          </div>
        ))}
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 px-4 py-3">{error}</div>}

      <div className="bg-white border rounded-lg p-4">
        <DataTable columns={columns} data={data.items || []} emptyMessage={loading ? 'Carregando...' : 'Nenhum evento de auditoria encontrado.'} />
      </div>

      <div className="flex items-center justify-between gap-3">
        <button disabled={!canPrev} onClick={() => setPage((prev) => Math.max(prev - 1, 0))} className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">Anterior</button>
        <span className="text-sm text-gray-600">Página {page + 1} de {totalPages + 1}</span>
        <button disabled={!canNext} onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))} className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">Próxima</button>
      </div>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `Detalhes da Auditoria #${selected.id}` : ''} size="xl">
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-gray-200 bg-slate-50 p-4">
                <div className="text-xs uppercase tracking-wide text-slate-500">Fluxo</div>
                <div className="mt-2 text-sm font-semibold text-gray-900"><TipoBadge tipo={getFluxoFromOperacao(selected.operacao)} /></div>
              </div>
              <div className="rounded-lg border border-gray-200 bg-slate-50 p-4">
                <div className="text-xs uppercase tracking-wide text-slate-500">Operação</div>
                <div className="mt-2 text-sm font-semibold text-gray-900">{formatAction(selected.operacao)}</div>
              </div>
              <div className="rounded-lg border border-gray-200 bg-slate-50 p-4">
                <div className="text-xs uppercase tracking-wide text-slate-500">Registro afetado</div>
                <div className="mt-2 text-sm text-gray-900">{selected.registro_afetado || '—'}</div>
              </div>
              <div className="rounded-lg border border-gray-200 bg-slate-50 p-4">
                <div className="text-xs uppercase tracking-wide text-slate-500">Usuário</div>
                <div className="mt-2 text-sm text-gray-900">{selected.usuario || '—'}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Antes</h3>
                <AuditData snapshot={selected.anterior} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Depois</h3>
                <AuditData snapshot={selected.novo} />
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Alterações</h3>
              <AuditDiff before={selected.anterior} after={selected.novo} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
