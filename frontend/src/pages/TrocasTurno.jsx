import { useState, useCallback } from 'react';
import { api } from '../api';
import { usePolling, formatDate } from '../hooks';

import { DataTable, PageHeader, StatusBadge, FilterSelect, Modal, FormInput, FormSelect, FormSelectColaborador, AddButton, ActionButtons } from '../components/UI';

const emptyForm = { colaborador_id: '', turno_atual: '', turno_novo: '', a_partir_de: '', status: 'pendente' };

export default function TrocasTurno() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('pendente');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [colaboradores, setColaboradores] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [loadingColabs, setLoadingColabs] = useState(false);
  const [profileRow, setProfileRow] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const fetchData = useCallback(() => api.getTrocasTurno(statusFilter || undefined, search), [statusFilter, search]);
  const { data, loading, reload } = usePolling(fetchData, 30000);

  const handleStatus = async (id, newStatus) => {
    if (newStatus === 'processado' && !confirm('Ao processar, o turno e dados de rota do colaborador serão atualizados automaticamente.\n\nDeseja continuar?')) return;
    await api.updateTrocaTurnoStatus(id, newStatus); reload();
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

  const loadTurnos = async () => {
    try {
      const tns = await api.getTurnos();
      setTurnos(tns);
    } catch {
      setTurnos([]);
    }
  };

  const openNew = async () => {
    await loadTurnos();
    setForm({ ...emptyForm, status: 'pendente' });
    setEditing(null);
    setColaboradores([]);
    setModalOpen(true);
  };

  const openEdit = async (r) => {
    setForm({
      colaborador_id: r.colaborador_id || '',
      turno_atual: r.turno_atual || '',
      turno_novo: r.turno_novo || '',
      a_partir_de: r.a_partir_de || '',
      status: r.status,
    });
    await loadTurnos();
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
      turno_novo: form.turno_novo || null,
    };
    if (editing) { await api.updateTrocaTurno(editing, payload); } else { await api.createTrocaTurno(payload); }
    setModalOpen(false); reload();
  };

  const handleDelete = async (id) => { if (!confirm('Deseja excluir este registro?')) return; await api.deleteTrocaTurno(id); reload(); };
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
      turno_novo: '',
    }));
  };

  const currentColaborador = colaboradores.find((c) => c.id === Number(form.colaborador_id));

  const columns = [
    { key: 'matricula', label: 'Matrícula', sortValue: (r) => r.colaborador?.matricula || r.matricula_raw || '', render: (r) => r.colaborador?.matricula || r.matricula_raw || '—' },
    { key: 'nome', label: 'Nome', sortValue: (r) => r.colaborador?.nome || r.nome || '', render: (r) => (
      <button onClick={() => openProfile(r)} className="text-blue-600 hover:text-blue-800 hover:underline font-medium text-left">
        {r.colaborador?.nome || r.nome || '—'}
      </button>
    ) },
    { key: 'turno_atual', label: 'Turno Atual' },
    { key: 'turno_novo', label: 'Novo Turno', render: (r) => <span className="font-semibold text-blue-700">{r.turno_novo || '—'}</span> },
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
      <PageHeader title="Trocas de Turno" subtitle="Solicitações de troca de turno no fretado">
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
              : 'Quando uma solicitação de troca de turno for registrada, ela aparecerá aqui.',
            action: search ? (
              <button type="button" onClick={() => setSearch('')} className="text-sm font-medium text-blue-700 hover:underline">
                Limpar busca
              </button>
            ) : (
              <button type="button" onClick={openNew} className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700">
                Registrar troca de turno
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
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Troca de Turno' : 'Nova Troca de Turno'}>
        <FormSelectColaborador label="Colaborador" value={form.colaborador_id} onChange={handleSelectColaborador} colaboradores={colaboradores} isLoading={loadingColabs} loadOptions={loadColaboradores} />
        {currentColaborador ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 mb-3">
            <div className="text-sm font-semibold text-slate-700 mb-2">Dados do colaborador</div>
            <div className="grid grid-cols-1 gap-2 text-sm text-slate-700 sm:grid-cols-2">
              <div><span className="font-medium">Turno atual:</span> {currentColaborador.turno?.codigo || '—'}</div>
              <div><span className="font-medium">Departamento:</span> {currentColaborador.departamento?.nome || '—'}</div>
              <div><span className="font-medium">Linha atual:</span> {currentColaborador.itinerario?.linha?.codigo || '—'}</div>
              <div><span className="font-medium">Embarque atual:</span> {currentColaborador.itinerario?.local_embarque || '—'}</div>
            </div>
            <p className="text-xs text-slate-500 mt-3">Insira o novo turno abaixo para aplicar a troca.</p>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <FormInput label="Turno Atual" value={form.turno_atual} onChange={set('turno_atual')} disabled />
          <FormSelect label="Novo Turno" value={form.turno_novo} onChange={set('turno_novo')} options={[
            { value: '', label: 'Selecione um turno...' },
            ...turnos.map((turno) => ({ value: turno.codigo, label: turno.codigo })),
          ]} />
        </div>
        <FormInput label="A partir de" value={form.a_partir_de} onChange={set('a_partir_de')} type="date" />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50">Cancelar</button>
          <button onClick={handleSave} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700">Salvar</button>
        </div>
      </Modal>
    </div>
  );
}
