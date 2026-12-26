import { useMemo, useState, useEffect } from 'react';
import { api } from '../api';
import { usePolling } from '../hooks';
import { DataTable, PageHeader, FilterSelect, StatusBadge, TipoBadge, FormInput } from '../components/UI';
import Auditoria from './Auditoria';

const prioridades = [
  { value: '', label: 'Todas' },
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' },
  { value: 'critica', label: 'Crítica' },
];

const tipos = [
  { value: '', label: 'Todos' },
  { value: 'troca_endereco', label: 'Troca de Endereço' },
  { value: 'troca_turno', label: 'Troca de Turno' },
  { value: 'inclusao', label: 'Inclusão' },
  { value: 'exclusao', label: 'Exclusão' },
];

const tipoLabels = {
  troca_endereco: 'Troca de Endereço',
  troca_turno: 'Troca de Turno',
  inclusao: 'Inclusão',
  exclusao: 'Exclusão',
  desligado: 'Desligado',
  cancelamento_fretado: 'Cancelamento Fretado',
};

export default function RelatoriosGestor() {
  const [aba, setAba] = useState('operacional');
  const isAdmin = JSON.parse(localStorage.getItem('auth_user') || '{}').role === 'admin';
  const [filtros, setFiltros] = useState({
    tipo: '',
    prioridade: '',
    status: '',
    departamento_id: '',
    matricula: '',
    data_inicio: '',
    data_fim: '',
  });

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const params = useMemo(() => {
    const p = {};
    if (filtros.tipo) p.tipo = filtros.tipo;
    if (filtros.prioridade) p.prioridade = filtros.prioridade;
    if (filtros.departamento_id) p.departamento_id = filtros.departamento_id;
    if (filtros.matricula) p.matricula = filtros.matricula;
    if (filtros.data_inicio) p.data_inicio = filtros.data_inicio;
    if (filtros.data_fim) p.data_fim = filtros.data_fim;
    return p;
  }, [filtros]);

  const fetchFn = useMemo(() => {
    return () => api.getRelatorioGestor(params);
  }, [params]);

  const { data, loading, error } = usePolling(fetchFn, 15000);

  const setFiltro = (k, v) => setFiltros((prev) => ({ ...prev, [k]: v }));

  const itensFiltrados = useMemo(() => {
    const itens = data?.itens || [];
    return filtros.status ? itens.filter((item) => item.status === filtros.status) : itens;
  }, [data?.itens, filtros.status]);

  // reset page when filters/data changes
  useEffect(() => setPage(1), [itensFiltrados.length, filtros.tipo, filtros.status, filtros.matricula, filtros.data_inicio, filtros.data_fim]);

  const paginated = useMemo(() => {
    const total = itensFiltrados.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = Math.min(Math.max(1, page), totalPages);
    const start = (currentPage - 1) * pageSize;
    const end = Math.min(start + pageSize, total);
    const rows = itensFiltrados.slice(start, end);
    return { total, totalPages, currentPage, start, end, rows };
  }, [itensFiltrados, page, pageSize]);

  const columns = [
    { key: 'tipo', label: 'Tipo', render: (row) => <TipoBadge tipo={row.tipo} /> },
    { key: 'matricula', label: 'Matrícula' },
    { key: 'colaborador_nome', label: 'Nome' },
    { key: 'departamento', label: 'Departamento' },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'data_referencia', label: 'Prazo', render: (row) => row.data_referencia || '-' },
  ];

  if (aba === 'historico' && isAdmin) return <div className="space-y-4"><ReportTabs aba={aba} setAba={setAba} isAdmin={isAdmin} /><Auditoria /></div>;

  return (
    <div className="space-y-6">
      <ReportTabs aba={aba} setAba={setAba} isAdmin={isAdmin} />
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Relatórios - Gestão</h1>
        <p className="text-sm text-gray-500 mt-1">Visão consolidada dos fluxos operacionais com filtros inteligentes.</p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 px-4 py-3">{error}</div>}

      <div className="grid gap-3 md:grid-cols-7">
        <FilterSelect label="Tipo" value={filtros.tipo} onChange={(value) => setFiltro('tipo', value)} options={tipos} />
        <FilterSelect label="Status" value={filtros.status} onChange={(value) => setFiltro('status', value)} options={[{ value: '', label: 'Todos' }, { value: 'pendente', label: 'Pendente' }, { value: 'processado', label: 'Processado' }, { value: 'cancelado', label: 'Cancelado' }]} />
        <FilterSelect label="Prioridade" value={filtros.prioridade} onChange={(value) => setFiltro('prioridade', value)} options={prioridades} />
        <FormInput label="Departamento ID" value={filtros.departamento_id} onChange={(value) => setFiltro('departamento_id', value)} placeholder="ID" />
        <FormInput label="Matrícula" value={filtros.matricula} onChange={(value) => setFiltro('matricula', value)} placeholder="Matrícula" />
        <FormInput label="Data início" type="date" value={filtros.data_inicio} onChange={(value) => setFiltro('data_inicio', value)} />
        <FormInput label="Data fim" type="date" value={filtros.data_fim} onChange={(value) => setFiltro('data_fim', value)} />
      </div>

      <div className="bg-white border rounded-lg p-4">
        <PageHeader title="Chamados" subtitle="Detalhes dos registros filtrados" />

        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white mt-4">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {columns.map((col, colIdx) => (
                  <th key={`h-${col.key || colIdx}`} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {itensFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-500">{loading ? 'Carregando...' : 'Nenhum registro encontrado.'}</td>
                </tr>
              ) : (
                paginated.rows.map((row, idx) => {
                  const globalIdx = paginated.start + idx;
                  const key = row.id ?? `${row.tipo || 'row'}-${globalIdx}`;
                  return (
                    <tr key={key} className="hover:bg-gray-50 transition-colors">
                      {columns.map((col, colIdx) => (
                        <td key={`${key}-${col.key || colIdx}`} className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                          {col.render ? col.render(row) : row[col.key]}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        <div className="flex items-center justify-between mt-3">
          <div className="text-sm text-gray-600">
            Mostrando {paginated.start + 1}-{paginated.end} de {paginated.total}
          </div>
          <div className="flex items-center gap-2">
            <button
              className="px-3 py-1 bg-gray-100 rounded disabled:opacity-50"
              onClick={() => setPage(Math.max(1, paginated.currentPage - 1))}
              disabled={paginated.currentPage <= 1}
            >Anterior</button>
            <div className="text-sm text-gray-700">Página {paginated.currentPage} / {paginated.totalPages}</div>
            <button
              className="px-3 py-1 bg-gray-100 rounded disabled:opacity-50"
              onClick={() => setPage(Math.min(paginated.totalPages, paginated.currentPage + 1))}
              disabled={paginated.currentPage >= paginated.totalPages}
            >Próxima</button>
            <select
              className="ml-2 border rounded px-2 py-1 text-sm"
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

function ReportTabs({ aba, setAba, isAdmin }) {
  const tabs = [
    { value: 'operacional', label: 'Relatório operacional' },
    ...(isAdmin ? [{ value: 'historico', label: 'Histórico' }] : []),
  ];
  return <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
    {tabs.map((tab) => <button key={tab.value} onClick={() => setAba(tab.value)} className={`px-4 py-2 rounded-md text-sm font-medium ${aba === tab.value ? 'bg-blue-600 text-white' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'}`}>{tab.label}</button>)}
  </div>;
}
