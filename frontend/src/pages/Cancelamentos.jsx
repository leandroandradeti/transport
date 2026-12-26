import { useState, useCallback } from 'react';
import { api } from '../api';
import { usePolling, formatDate } from '../hooks';
import { DataTable, PageHeader, StatusBadge, Modal, FormInput, FormSelectColaborador, AddButton, ActionButtons } from '../components/UI';

const TYPES = {
  exclusao: { label: 'Exclusão', get: api.getExclusoes, create: api.createExclusao, update: api.updateExclusao, remove: api.deleteExclusao, status: api.updateExclusaoStatus },
  desligado: { label: 'Desligamento', get: api.getDesligados, create: api.createDesligado, update: api.updateDesligado, remove: api.deleteDesligado, status: api.updateDesligadoStatus },
  cancelamento: { label: 'Cancelamento de Fretado', get: api.getCancelamentos, create: api.createCancelamento, update: api.updateCancelamento, remove: api.deleteCancelamento, status: api.updateCancelamentoStatus },
};
const emptyForm = { tipo: 'exclusao', colaborador_id: '', matricula_raw: '', nome: '', data_info: '', data: '' };
const normalize = (type, row) => ({ ...row, _type: type, _typeLabel: 'Exclusão', _date: row.data_exclusao || row.data_desligamento || null });

export default function Cancelamentos() {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [colaboradores, setColaboradores] = useState([]);
  const [loadingColabs, setLoadingColabs] = useState(false);
  const fetchData = useCallback(async () => {
    const types = Object.keys(TYPES);
    const lists = await Promise.all(types.map(async (type) => (await TYPES[type].get('pendente', search)).map((row) => normalize(type, row))));
    return lists.flat().sort((a, b) => String(b._date || b.created_at || '').localeCompare(String(a._date || a.created_at || '')));
  }, [search]);
  const { data, loading, reload } = usePolling(fetchData, 30000);
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));
  const loadColaboradores = async (term = '') => {
    setLoadingColabs(true);
    try { setColaboradores(await api.getColaboradores({ limit: 50, ...(term ? { search: term } : {}) })); }
    finally { setLoadingColabs(false); }
  };
  const openNew = () => { setForm(emptyForm); setEditing(null); setColaboradores([]); setModalOpen(true); };
  const openEdit = async (row) => {
    setForm({ tipo: row._type, colaborador_id: row.colaborador_id || '', matricula_raw: row.matricula_raw || '', nome: row.nome || '', data_info: row.data_info || row.data_exclusao_info || '', data: row._date || '' });
    if (row.colaborador) setColaboradores([row.colaborador]);
    else if (row.colaborador_id) { setLoadingColabs(true); try { setColaboradores([await api.getColaborador(row.colaborador_id)]); } catch { setColaboradores([]); } finally { setLoadingColabs(false); } }
    setEditing(row); setModalOpen(true);
  };
  const handleSelectColaborador = (id) => {
    const selected = colaboradores.find((item) => item.id === Number(id));
    setForm((current) => ({ ...current, colaborador_id: selected ? Number(id) : '', matricula_raw: selected?.matricula || current.matricula_raw, nome: selected?.nome || current.nome, data_info: selected && current.tipo === 'desligado' ? `Desligamento de ${selected.nome}` : current.data_info }));
  };
  const handleSave = async () => {
    const operation = editing ? editing._type : 'exclusao';
    const type = TYPES[operation];
    const payload = { ...form, colaborador_id: form.colaborador_id ? Number(form.colaborador_id) : null, status: 'pendente' };
    delete payload.tipo; delete payload.data;
    if (operation === 'desligado') payload.data_desligamento = form.data;
    else payload.data_exclusao = form.data;
    if (operation === 'exclusao') delete payload.data_info;
    if (operation === 'cancelamento') payload.data_exclusao_info = form.data_info;
    if (operation !== 'cancelamento') delete payload.data_exclusao_info;
    if (operation !== 'desligado') delete payload.data_desligamento;
    if (editing) await type.update(editing.id, payload); else await type.create(payload);
    setModalOpen(false); reload();
  };
  const handleStatus = async (row, status) => { if (status === 'processado' && !confirm(`Ao processar este ${row._typeLabel.toLowerCase()}, o colaborador poderá deixar de usar o fretado ou ser desativado.\n\nDeseja continuar?`)) return; await TYPES[row._type].status(row.id, status); reload(); };
  const handleDelete = async (row) => { if (!confirm('Deseja excluir este registro?')) return; await TYPES[row._type].remove(row.id); reload(); };
  const columns = [
    { key: '_typeLabel', label: 'Tipo', render: (row) => <span className="font-medium text-slate-700">{row._typeLabel}</span> },
    { key: 'matricula_raw', label: 'Matrícula' }, { key: 'nome', label: 'Nome', render: (row) => row.nome || '—' },
    { key: 'local_embarque', label: 'Embarque', render: (row) => row.local_embarque || '—' }, { key: '_date', label: 'Data', render: (row) => formatDate(row._date) },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'acoes', label: 'Ações', render: (row) => <div className="flex gap-1 flex-wrap">{row.status === 'pendente' && <><button onClick={() => handleStatus(row, 'processado')} className="px-2 py-1 bg-green-600 text-white rounded text-xs">Processar</button><button onClick={() => handleStatus(row, 'cancelado')} className="px-2 py-1 bg-red-600 text-white rounded text-xs">Cancelar</button></>}<ActionButtons onEdit={() => openEdit(row)} onDelete={() => handleDelete(row)} /></div> },
  ];
  const selected = colaboradores.find((item) => item.id === Number(form.colaborador_id));
  return <div>
    <PageHeader title="Cancelamentos" subtitle={`${data?.length || 0} solicitações pendentes`}>
      <input type="text" placeholder="Buscar por nome ou matrícula..." value={search} onChange={(event) => setSearch(event.target.value)} className="text-sm border border-gray-300 rounded-md px-3 py-1.5 w-64" />
      <AddButton onClick={openNew} label="Novo Cancelamento" />
    </PageHeader>
    {loading ? <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div> : (
      <DataTable
        columns={columns}
        data={data || []}
        emptyState={{
          title: search ? 'Nenhuma solicitação encontrada' : 'Nenhum cancelamento pendente',
          description: search
            ? 'Tente buscar por outro nome ou matrícula.'
            : 'Quando houver um novo cancelamento ou desligamento, ele aparecerá aqui.',
          action: search ? (
            <button type="button" onClick={() => setSearch('')} className="text-sm font-medium text-blue-700 hover:underline">
              Limpar busca
            </button>
          ) : (
            <button type="button" onClick={openNew} className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700">
              Registrar cancelamento
            </button>
          ),
        }}
      />
    )}
    <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Cancelamento' : 'Novo Cancelamento'}>
      <FormSelectColaborador label="Colaborador" value={form.colaborador_id} onChange={handleSelectColaborador} colaboradores={colaboradores} isLoading={loadingColabs} loadOptions={loadColaboradores} />
      {selected && <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 mb-3 text-sm text-slate-700"><strong>{selected.nome}</strong><br />Matrícula: {selected.matricula || '—'}<br />Turno: {selected.turno?.codigo || '—'}</div>}
      {!form.colaborador_id && <div className="grid grid-cols-2 gap-3"><FormInput label="Matrícula" value={form.matricula_raw} onChange={set('matricula_raw')} /><FormInput label="Nome" value={form.nome} onChange={set('nome')} /></div>}
      <FormInput label="Informação" value={form.data_info} onChange={set('data_info')} />
      <FormInput label="Data da Exclusão" value={form.data} onChange={set('data')} type="date" />
      <div className="flex justify-end gap-2 mt-4"><button onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md">Cancelar</button><button onClick={handleSave} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md">Salvar</button></div>
    </Modal>
  </div>;
}
