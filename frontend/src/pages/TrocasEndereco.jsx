import { useState, useCallback } from 'react';
import { api } from '../api';
import { usePolling, formatDate, formatTime } from '../hooks';
import { DataTable, PageHeader, StatusBadge, FilterSelect, Modal, FormInput, FormSelect, FormSelectColaborador, AddButton, ActionButtons } from '../components/UI';

const emptyForm = { colaborador_id: '', endereco_novo: '', local_embarque_novo: '', referencia_nova: '', horario_novo: '', linha_nova: '', turno_atual: '', a_partir_de: '', status: 'pendente' };

export default function TrocasEndereco() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('pendente');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [colaboradores, setColaboradores] = useState([]);
  const [loadingColabs, setLoadingColabs] = useState(false);
  const [profileRow, setProfileRow] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const fetchData = useCallback(() => api.getTrocasEndereco(statusFilter || undefined, search), [statusFilter, search]);
  const { data, loading, reload } = usePolling(fetchData, 30000);

  const handleStatus = async (id, newStatus) => {
    if (newStatus === 'processado' && !confirm('Ao processar, o endereço/embarque/horário do colaborador será atualizado automaticamente.\n\nDeseja continuar?')) return;
    await api.updateTrocaEnderecoStatus(id, newStatus); reload();
  };

  const loadColaboradores = async (searchTerm = '') => {
    setLoadingColabs(true);
    try {
      const params = { limit: 50 };
      if (searchTerm) params.search = searchTerm;
      const colabs = await api.getColaboradores(params);
      setColaboradores(colabs);
    } finally {
      setLoadingColabs(false);
    }
  };

  const openNew = async () => {
    setForm({ ...emptyForm, status: 'pendente' });
    setEditing(null);
    setColaboradores([]);
    setModalOpen(true);
  };

  const openEdit = async (r) => {
    setForm({
      colaborador_id: r.colaborador_id || '', endereco_novo: r.endereco_novo || '',
      local_embarque_novo: r.local_embarque_novo || '', referencia_nova: r.referencia_nova || '',
      horario_novo: r.horario_novo ? r.horario_novo.slice(0, 5) : '', linha_nova: r.linha_nova || '',
      turno_atual: r.turno_atual || '', a_partir_de: r.a_partir_de || '', status: r.status,
    });
    if (r.colaborador) {
      setColaboradores([r.colaborador]);
    } else if (r.colaborador_id) {
      setLoadingColabs(true);
      try {
        const colab = await api.getColaborador(r.colaborador_id);
        setColaboradores([colab]);
      } catch {
        setColaboradores([]);
      } finally {
        setLoadingColabs(false);
      }
    } else {
      setColaboradores([]);
    }
    setEditing(r.id);
    setModalOpen(true);
  };

  const handleSave = async () => {
    const payload = {
      ...form,
      colaborador_id: form.colaborador_id ? Number(form.colaborador_id) : null,
      linha_nova: form.linha_nova ? Number(form.linha_nova) : null,
      a_partir_de: form.a_partir_de || null,
    };
    if (editing) { await api.updateTrocaEndereco(editing, payload); } else { await api.createTrocaEndereco(payload); }
    setModalOpen(false); reload();
  };

  const handleDelete = async (id) => { if (!confirm('Deseja excluir este registro?')) return; await api.deleteTrocaEndereco(id); reload(); };
  const openProfile = async (row) => {
    const candidateId = row?.colaborador_id || row?.colaborador?.id;
    if (candidateId) {
      setProfileLoading(true);
      try {
        const data = await api.getColaborador(candidateId);
        setProfileRow(data);
      } catch (e) {
        alert(`Não foi possível abrir o perfil: ${e.message}`);
      } finally {
        setProfileLoading(false);
      }
      return;
    }
    if (row?.matricula_raw) {
      try {
        const list = await api.getColaboradores({ search: row.matricula_raw, limit: 50 });
        const match = list.find((c) => c.matricula === row.matricula_raw);
        if (match) {
          setProfileRow(match);
          return;
        }
      } catch {}
    }
    if (row?.colaborador) {
      setProfileRow(row.colaborador);
    }
  };
  const set = (key) => (val) => setForm((f) => ({ ...f, [key]: val }));

  const handleSelectColaborador = (colaboradorId) => {
    const selected = colaboradores.find((c) => c.id === Number(colaboradorId));
    setForm((f) => ({
      ...f,
      colaborador_id: selected ? Number(colaboradorId) : null,
      turno_atual: selected?.turno?.codigo || f.turno_atual,
      local_embarque_novo: selected?.itinerario?.local_embarque || f.local_embarque_novo,
      referencia_nova: selected?.itinerario?.referencia || f.referencia_nova,
      horario_novo: selected?.itinerario?.horario ? selected.itinerario.horario.slice(0, 5) : f.horario_novo,
      linha_nova: selected?.itinerario?.linha?.codigo || f.linha_nova,
    }));
  };

  const selectedColaborador = colaboradores.find((c) => c.id === Number(form.colaborador_id));

  const columns = [
    { key: 'matricula', label: 'Matrícula', sortValue: (r) => r.colaborador?.matricula || r.matricula_raw || '', render: (r) => r.colaborador?.matricula || r.matricula_raw || '—' },
    { key: 'nome', label: 'Nome', sortValue: (r) => r.colaborador?.nome || r.nome || '', render: (r) => (
      <button onClick={() => openProfile(r)} className="text-blue-600 hover:text-blue-800 hover:underline font-medium text-left">
        {r.colaborador?.nome || r.nome || '—'}
      </button>
    ) },
    { key: 'endereco_novo', label: 'Novo Endereço', render: (r) => <span className="max-w-xs truncate block">{r.endereco_novo || '—'}</span> },
    { key: 'local_embarque_novo', label: 'Novo Embarque', render: (r) => <span className="max-w-xs truncate block">{r.local_embarque_novo || '—'}</span> },
    { key: 'horario_novo', label: 'Horário', render: (r) => formatTime(r.horario_novo) },
    { key: 'linha_nova', label: 'Linha', render: (r) => r.linha_nova || '—' },
    { key: 'turno_atual', label: 'Turno' },
    { key: 'a_partir_de', label: 'A partir de', render: (r) => formatDate(r.a_partir_de) },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'acoes', label: 'Ações', render: (r) => (
      <div className="flex gap-1">
        {r.status === 'pendente' && (
          <>
            <button onClick={() => handleStatus(r.id, 'processado')} className="px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700">Processar</button>
            <button onClick={() => handleStatus(r.id, 'cancelado')} className="px-2 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700">Cancelar</button>
          </>
        )}
        <ActionButtons onEdit={() => openEdit(r)} onDelete={() => handleDelete(r.id)} />
      </div>
    )},
  ];

  return (
    <div>
      <PageHeader title="Trocas de Endereço" subtitle={`${data?.length || 0} registros — solicitações de troca de endereço no fretado`}>
        <input
          type="text"
          placeholder="Buscar por nome ou matrícula..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-sm border border-gray-300 rounded-md px-3 py-1.5 w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <span className="text-sm text-slate-500">Fluxo operacional — processados são exibidos em Relatórios/Auditoria.</span>
        <FilterSelect label="Status" value={statusFilter} onChange={setStatusFilter}
          options={[{ value: 'pendente', label: 'Pendentes' }, { value: 'cancelado', label: 'Cancelados' }]} />
        <AddButton onClick={openNew} label="Nova Troca" />
      </PageHeader>
      {loading ? <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div> : (
        <DataTable
          columns={columns}
          data={data || []}
          emptyState={{
            title: search ? 'Nenhuma solicitação encontrada' : statusFilter === 'pendente' ? 'Nenhuma solicitação pendente' : 'Nenhuma solicitação cancelada',
            description: search
              ? 'Tente buscar por outro nome ou matrícula.'
              : 'Quando uma solicitação de troca de endereço for registrada, ela aparecerá aqui.',
            action: search ? (
              <button type="button" onClick={() => setSearch('')} className="text-sm font-medium text-blue-700 hover:underline">
                Limpar busca
              </button>
            ) : (
              <button type="button" onClick={openNew} className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700">
                Registrar troca de endereço
              </button>
            ),
          }}
        />
      )}
      <Modal open={Boolean(profileLoading || profileRow)} onClose={() => { setProfileRow(null); setProfileLoading(false); }} title={profileRow?.nome || 'Perfil do Colaborador'} size="md">
        {profileLoading ? (
          <div className="flex justify-center py-6"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div>
        ) : profileRow ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><p className="text-xs text-gray-400">Matrícula</p><p className="text-sm font-medium text-gray-800">{profileRow.matricula || '—'}</p></div>
              <div><p className="text-xs text-gray-400">Departamento</p><p className="text-sm font-medium text-gray-800">{profileRow.departamento?.nome || '—'}</p></div>
              <div><p className="text-xs text-gray-400">Turno</p><p className="text-sm font-medium text-gray-800">{profileRow.turno?.codigo || '—'}</p></div>
              <div><p className="text-xs text-gray-400">Centro de Custo</p><p className="text-sm font-medium text-gray-800">{profileRow.centro_custo_rel?.codigo || '—'}</p></div>
              <div className="col-span-2"><p className="text-xs text-gray-400">Endereço</p><p className="text-sm font-medium text-gray-800">{profileRow.endereco || '—'}</p></div>
              <div className="col-span-2"><p className="text-xs text-gray-400">Embarque</p><p className="text-sm font-medium text-gray-800">{profileRow.itinerario?.local_embarque || '—'}</p></div>
            </div>
          </div>
        ) : null}
      </Modal>
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Troca de Endereço' : 'Nova Troca de Endereço'}>
        <FormSelectColaborador label="Colaborador" value={form.colaborador_id} onChange={handleSelectColaborador} colaboradores={colaboradores} isLoading={loadingColabs} loadOptions={loadColaboradores} />
        {selectedColaborador ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 mb-3">
            <div className="text-sm font-semibold text-slate-700 mb-2">Dados atuais do colaborador</div>
            <div className="grid grid-cols-1 gap-2 text-sm text-slate-700 sm:grid-cols-2">
              <div><span className="font-medium">Endereço atual:</span> {selectedColaborador.endereco || '—'}</div>
              <div><span className="font-medium">Embarque atual:</span> {selectedColaborador.itinerario?.local_embarque || '—'}</div>
              <div><span className="font-medium">Referência atual:</span> {selectedColaborador.itinerario?.referencia || '—'}</div>
              <div><span className="font-medium">Horário atual:</span> {selectedColaborador.itinerario?.horario ? selectedColaborador.itinerario.horario.slice(0, 5) : '—'}</div>
              <div><span className="font-medium">Linha atual:</span> {selectedColaborador.itinerario?.linha?.codigo || '—'}</div>
              <div><span className="font-medium">Turno atual:</span> {selectedColaborador.turno?.codigo || '—'}</div>
            </div>
            <p className="text-xs text-slate-500 mt-3">Digite os novos valores abaixo para atualizar o fretado deste colaborador.</p>
          </div>
        ) : null}
        <FormInput label="Novo Endereço" value={form.endereco_novo} onChange={set('endereco_novo')} />
        <FormInput label="Novo Local de Embarque" value={form.local_embarque_novo} onChange={set('local_embarque_novo')} />
        <FormInput label="Nova Referência" value={form.referencia_nova} onChange={set('referencia_nova')} />
        <FormInput label="Horário" value={form.horario_novo} onChange={set('horario_novo')} placeholder="HH:MM" />
        <FormInput label="Linha" value={form.linha_nova} onChange={set('linha_nova')} type="number" />
        <FormInput label="A partir de" value={form.a_partir_de} onChange={set('a_partir_de')} type="date" />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50">Cancelar</button>
          <button onClick={handleSave} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700">Salvar</button>
        </div>
      </Modal>
    </div>
  );
}
