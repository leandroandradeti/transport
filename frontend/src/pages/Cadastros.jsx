import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { PageHeader, DataTable, ActionButtons, AddButton, Modal, FormInput } from '../components/UI';
import { FormSelect } from '../components/UI';

function useEntityCRUD(fetchFn) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await fetchFn()); } catch (e) { console.error(e); }
    setLoading(false);
  }, [fetchFn]);

  useEffect(() => { load(); }, [load]);
  return { data, loading, reload: load };
}

// ============ CENTRO DE CUSTO ============
function CentroCustoTab() {
  const { data, loading, reload } = useEntityCRUD(api.getCentrosCusto);
  const [modal, setModal] = useState(null); // null | { mode: 'add'|'edit', item? }
  const [codigo, setCodigo] = useState('');
  const [saving, setSaving] = useState(false);

  const openAdd = () => { setCodigo(''); setModal({ mode: 'add' }); };
  const openEdit = (item) => { setCodigo(item.codigo); setModal({ mode: 'edit', item }); };

  const handleSave = async () => {
    if (!codigo.trim()) return;
    setSaving(true);
    try {
      if (modal.mode === 'add') await api.createCentroCusto(codigo.trim());
      else await api.updateCentroCusto(modal.item.id, codigo.trim());
      setModal(null);
      reload();
    } catch (e) { alert('Erro ao salvar: ' + e.message); }
    setSaving(false);
  };

  const handleDelete = async (item) => {
    if (!confirm(`Excluir Centro de Custo "${item.codigo}"?`)) return;
    try { await api.deleteCentroCusto(item.id); reload(); }
    catch (e) { alert('Erro ao excluir: ' + e.message); }
  };

  const columns = [
    { key: 'id', label: 'ID' },
    { key: 'codigo', label: 'Código' },
    { key: 'acoes', label: 'Ações', render: (row) => (
      <ActionButtons onEdit={() => openEdit(row)} onDelete={() => handleDelete(row)} />
    )},
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-800">Centros de Custo</h2>
        <AddButton onClick={openAdd} label="Novo Centro de Custo" />
      </div>
      {loading ? <p className="text-gray-500">Carregando...</p> : <DataTable columns={columns} data={data} />}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === 'edit' ? 'Editar Centro de Custo' : 'Novo Centro de Custo'}>
        <FormInput label="Código" value={codigo} onChange={setCodigo} placeholder="Ex: 1234" required />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50">Cancelar</button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50">
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

// ============ DEPARTAMENTO ============
function DepartamentoTab() {
  const { data, loading, reload } = useEntityCRUD(api.getDepartamentos);
  const [modal, setModal] = useState(null);
  const [nome, setNome] = useState('');
  const [saving, setSaving] = useState(false);

  const openAdd = () => { setNome(''); setModal({ mode: 'add' }); };
  const openEdit = (item) => { setNome(item.nome); setModal({ mode: 'edit', item }); };

  const handleSave = async () => {
    if (!nome.trim()) return;
    setSaving(true);
    try {
      if (modal.mode === 'add') await api.createDepartamento(nome.trim());
      else await api.updateDepartamento(modal.item.id, nome.trim());
      setModal(null);
      reload();
    } catch (e) { alert('Erro ao salvar: ' + e.message); }
    setSaving(false);
  };

  const handleDelete = async (item) => {
    if (!confirm(`Excluir Departamento "${item.nome}"?`)) return;
    try { await api.deleteDepartamento(item.id); reload(); }
    catch (e) { alert('Erro ao excluir: ' + e.message); }
  };

  const columns = [
    { key: 'id', label: 'ID' },
    { key: 'nome', label: 'Nome' },
    { key: 'acoes', label: 'Ações', render: (row) => (
      <ActionButtons onEdit={() => openEdit(row)} onDelete={() => handleDelete(row)} />
    )},
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-800">Departamentos</h2>
        <AddButton onClick={openAdd} label="Novo Departamento" />
      </div>
      {loading ? <p className="text-gray-500">Carregando...</p> : <DataTable columns={columns} data={data} />}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === 'edit' ? 'Editar Departamento' : 'Novo Departamento'}>
        <FormInput label="Nome" value={nome} onChange={setNome} placeholder="Ex: Logística" required />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50">Cancelar</button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50">
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

// ============ TURNO ============
function TurnoTab() {
  const { data, loading, reload } = useEntityCRUD(api.getTurnos);
  const [modal, setModal] = useState(null);
  const [codigo, setCodigo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [saving, setSaving] = useState(false);

  const openAdd = () => { setCodigo(''); setDescricao(''); setModal({ mode: 'add' }); };
  const openEdit = (item) => { setCodigo(item.codigo); setDescricao(item.descricao || ''); setModal({ mode: 'edit', item }); };

  const handleSave = async () => {
    if (!codigo.trim()) return;
    setSaving(true);
    try {
      if (modal.mode === 'add') await api.createTurno(codigo.trim(), descricao || null);
      else await api.updateTurno(modal.item.id, codigo.trim(), descricao || null);
      setModal(null);
      reload();
    } catch (e) { alert('Erro ao salvar: ' + e.message); }
    setSaving(false);
  };

  const handleDelete = async (item) => {
    if (!confirm(`Excluir Turno "${item.codigo}"?`)) return;
    try { await api.deleteTurno(item.id); reload(); }
    catch (e) { alert('Erro ao excluir: ' + e.message); }
  };

  const columns = [
    { key: 'id', label: 'ID' },
    { key: 'codigo', label: 'Código' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'acoes', label: 'Ações', render: (row) => (
      <ActionButtons onEdit={() => openEdit(row)} onDelete={() => handleDelete(row)} />
    )},
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-800">Turnos</h2>
        <AddButton onClick={openAdd} label="Novo Turno" />
      </div>
      {loading ? <p className="text-gray-500">Carregando...</p> : <DataTable columns={columns} data={data} />}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === 'edit' ? 'Editar Turno' : 'Novo Turno'}>
        <FormInput label="Código" value={codigo} onChange={setCodigo} placeholder="Ex: T1" required />
        <FormInput label="Descrição" value={descricao} onChange={setDescricao} placeholder="Ex: Turno da manhã" />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50">Cancelar</button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50">
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

// ============ LINHAS ============
function LinhasTab() {
  const { data, loading, reload } = useEntityCRUD(api.getLinhas);
  const [ocupacao, setOcupacao] = useState({});
  const [colaboradoresLinha, setColaboradoresLinha] = useState([]);
  const [linhaDetailModal, setLinhaDetailModal] = useState(null);
  const [selectedColaborador, setSelectedColaborador] = useState(null);
  const [filterDepartamento, setFilterDepartamento] = useState('');
  const [filterTurno, setFilterTurno] = useState('');
  const [filterCentroCusto, setFilterCentroCusto] = useState('');
  const [modal, setModal] = useState(null);
  const [numero, setNumero] = useState('');
  const [descricao, setDescricao] = useState('');
  const [tipo, setTipo] = useState('onibus');
  const [capacidade, setCapacidade] = useState('');
  const [capacidadeTouched, setCapacidadeTouched] = useState(false);
  const [originalTipo, setOriginalTipo] = useState(null);
  const [saving, setSaving] = useState(false);

  const TIPO_OPTIONS = [
    { value: 'onibus', label: 'Ônibus' },
    { value: 'micro', label: 'Micro' },
    { value: 'van', label: 'Van' },
  ];

  const DEFAULT_CAP = { onibus: 46, micro: 25, van: 15 };

  const openAdd = () => {
    setNumero(''); setDescricao(''); setTipo('onibus'); setCapacidade(String(DEFAULT_CAP.onibus)); setCapacidadeTouched(false); setOriginalTipo('onibus');
    setModal({ mode: 'add' });
  };
  const openEdit = (item) => {
    const itemTipo = item.tipo || 'onibus';
    const itemCap = item.capacidade != null ? String(item.capacidade) : '';
    const isDefaultCap = item.capacidade != null && item.capacidade === DEFAULT_CAP[itemTipo];
    setNumero(String(item.numero));
    setDescricao(item.descricao || '');
    setTipo(itemTipo);
    setCapacidade(itemCap);
    setCapacidadeTouched(!isDefaultCap);
    setOriginalTipo(itemTipo);
    setModal({ mode: 'edit', item });
  };

  const handleSave = async () => {
    if (!numero) return;
    setSaving(true);
    try {
      const num = Number(numero);
      const cap = capacidade ? Number(capacidade) : null;
      if (modal.mode === 'add') await api.createLinha(num, descricao || null, tipo, cap);
      else await api.updateLinha(modal.item.id, num, descricao || null, tipo, cap);
      setModal(null);
      reload();
    } catch (e) { alert('Erro ao salvar: ' + e.message); }
    setSaving(false);
  };

  const handleDelete = async (item) => {
    if (!confirm(`Excluir Linha "${item.numero}"?`)) return;
    try { await api.deleteLinha(item.id); reload(); }
    catch (e) { alert('Erro ao excluir: ' + e.message); }
  };

  const handleOpenLinhaDetalhe = async (linha) => {
    try {
      const colaboradores = await api.getLinhaColaboradores(linha.id);
      setColaboradoresLinha(colaboradores);
      setLinhaDetailModal({ linha });
    } catch (e) {
      alert('Erro ao carregar colaboradores da linha: ' + e.message);
    }
  };

  const columns = [
    { key: 'id', label: 'ID' },
    { key: 'numero', label: 'Número' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'tipo', label: 'Tipo', render: (r) => (r.tipo === 'onibus' ? 'Ônibus' : r.tipo === 'micro' ? 'Micro' : r.tipo === 'van' ? 'Van' : (r.tipo || '—')) },
    { key: 'capacidade', label: 'Capacidade', render: (r) => {
      const occ = ocupacao[r.id];
      const count = occ ? occ.ocupacao : 0;
      const tipoKey = typeof r.tipo === 'string' ? r.tipo.trim().toLowerCase() : '';
      const defaultCap = DEFAULT_CAP[tipoKey];
      const explicitCap = r.capacidade != null ? Number(r.capacidade) : null;
      const cap = defaultCap != null ? defaultCap : (!Number.isNaN(explicitCap) ? explicitCap : null);
      const text = cap != null ? `${count} / ${cap}` : String(count);
      const title = occ ? (occ.colaboradores.map(c => `${c.matricula || ''} ${c.nome}${c.turno ? ` — ${c.turno}` : ''}`).join('\n') || '') : '';
      return (
        <button
          type="button"
          className="text-left text-blue-600 hover:underline"
          title={title}
          onClick={() => handleOpenLinhaDetalhe(r)}
        >
          {text}
        </button>
      );
    } },
    { key: 'turnos', label: 'Turnos', sortable: false, render: (r) => {
      const occ = ocupacao[r.id];
      const tipoKey = typeof r.tipo === 'string' ? r.tipo.trim().toLowerCase() : '';
      const defaultCap = DEFAULT_CAP[tipoKey];
      const explicitCap = r.capacidade != null ? Number(r.capacidade) : null;
      const cap = defaultCap != null ? defaultCap : (!Number.isNaN(explicitCap) ? explicitCap : null);
      if (!occ?.turno_counts?.length) {
        return <span className="text-sm text-gray-500">—</span>;
      }
      return (
        <div className="flex flex-wrap gap-1">
          {occ.turno_counts.map((tc) => {
            const overloaded = cap != null && tc.count > cap;
            return (
              <span
                key={tc.turno}
                className={`rounded-full px-2 py-1 text-[11px] font-semibold ${overloaded ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700'}`}
              >
                {tc.turno}: {tc.count}
              </span>
            );
          })}
        </div>
      );
    } },
    { key: 'acoes', label: 'Ações', render: (row) => (
      <ActionButtons onEdit={() => openEdit(row)} onDelete={() => handleDelete(row)} />
    )},
  ];

  useEffect(() => {
    let mounted = true;
    const loadOcup = async () => {
      try {
        const list = await api.getLinhasOcupacao();
        if (!mounted) return;
        const map = {};
        list.forEach((o) => { map[o.id] = o; });
        setOcupacao(map);
      } catch (e) { console.error('Falha ao carregar ocupação:', e); }
    };
    loadOcup();
    return () => { mounted = false; };
  }, [data]);

  useEffect(() => {
    if (!modal) return;

    if (modal.mode === 'add' && !capacidadeTouched) {
      const def = DEFAULT_CAP[tipo] || '';
      setCapacidade(def ? String(def) : '');
      return;
    }

    if (modal.mode === 'edit' && !capacidadeTouched && originalTipo) {
      const currentCap = capacidade ? Number(capacidade) : null;
      const oldDefault = DEFAULT_CAP[originalTipo] ?? null;
      if (currentCap !== null && oldDefault !== null && currentCap === oldDefault) {
        const def = DEFAULT_CAP[tipo] || '';
        setCapacidade(def ? String(def) : '');
      }
    }
  }, [tipo, modal, capacidadeTouched, originalTipo, capacidade]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-800">Linhas</h2>
        <AddButton onClick={openAdd} label="Nova Linha" />
      </div>
      {loading ? <p className="text-gray-500">Carregando...</p> : <DataTable columns={columns} data={data} />}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === 'edit' ? 'Editar Linha' : 'Nova Linha'}>
        <FormInput label="Número" value={numero} onChange={setNumero} type="number" placeholder="Ex: 1" required />
        <FormInput label="Descrição" value={descricao} onChange={setDescricao} placeholder="Ex: Centro" />
        <FormSelect label="Tipo de Transporte" value={tipo} onChange={setTipo} options={TIPO_OPTIONS} />
        <FormInput label="Capacidade (assentos)" value={capacidade} onChange={(v) => { setCapacidade(v); setCapacidadeTouched(true); }} type="number" placeholder="Ex: 46" />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50">Cancelar</button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50">
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </Modal>

      <Modal
        open={!!linhaDetailModal}
        onClose={() => {
          setLinhaDetailModal(null);
          setSelectedColaborador(null);
          setFilterDepartamento('');
          setFilterTurno('');
          setFilterCentroCusto('');
        }}
        title={linhaDetailModal ? `Colaboradores da Linha ${linhaDetailModal.linha.numero}` : ''}
      >
        <div className="space-y-4">
          {colaboradoresLinha.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum colaborador encontrado para esta linha.</p>
          ) : (
            <>
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <p className="text-sm text-gray-600">Total de colaboradores: <span className="font-semibold text-gray-900">{colaboradoresLinha.length}</span></p>
                <p className="text-sm text-gray-500">Clique em um colaborador para ver mais detalhes</p>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <label className="block text-sm">
                  <span className="text-gray-500">Departamento</span>
                  <select
                    value={filterDepartamento}
                    onChange={(e) => setFilterDepartamento(e.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    <option value="">Todos</option>
                    {[...new Set(colaboradoresLinha.map((c) => c.departamento || '').filter(Boolean))].sort().map((dep) => (
                      <option key={dep} value={dep}>{dep}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="text-gray-500">Turno</span>
                  <select
                    value={filterTurno}
                    onChange={(e) => setFilterTurno(e.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    <option value="">Todos</option>
                    {[...new Set(colaboradoresLinha.map((c) => c.turno || '').filter(Boolean))].sort().map((turno) => (
                      <option key={turno} value={turno}>{turno}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="text-gray-500">Centro de Custo</span>
                  <select
                    value={filterCentroCusto}
                    onChange={(e) => setFilterCentroCusto(e.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    <option value="">Todos</option>
                    {[...new Set(colaboradoresLinha.map((c) => c.centro_custo || '').filter(Boolean))].sort().map((cc) => (
                      <option key={cc} value={cc}>{cc}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setFilterDepartamento('');
                    setFilterTurno('');
                    setFilterCentroCusto('');
                  }}
                  className="text-sm text-blue-600 hover:text-blue-800"
                >
                  Limpar filtros
                </button>
              </div>
              <div className="grid gap-3">
                {colaboradoresLinha
                  .filter((colab) => !filterDepartamento || colab.departamento === filterDepartamento)
                  .filter((colab) => !filterTurno || colab.turno === filterTurno)
                  .filter((colab) => !filterCentroCusto || colab.centro_custo === filterCentroCusto)
                  .map((colab) => (
                    <button
                    key={colab.id}
                    type="button"
                    onClick={() => setSelectedColaborador(colab)}
                    className="text-left rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{colab.nome}</div>
                        <div className="text-xs text-slate-500">{colab.matricula ? `(${colab.matricula})` : 'Sem matrícula'}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-blue-100 px-2 py-1 font-medium text-blue-800">{colab.turno ? `Turno: ${colab.turno}` : 'Turno: —'}</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-1 font-medium text-emerald-800">{colab.departamento ? `Departamento: ${colab.departamento}` : 'Departamento: —'}</span>
                        <span className="rounded-full bg-indigo-100 px-2 py-1 font-medium text-indigo-800">{colab.centro_custo ? `CC: ${colab.centro_custo}` : 'CC: —'}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        <div>{colab.local_embarque ? `Embarque: ${colab.local_embarque}` : 'Embarque: —'}</div>
                        <div>{colab.referencia ? `Referência: ${colab.referencia}` : 'Referência: —'}</div>
                        <div>{colab.horario ? `Horário: ${colab.horario}` : 'Horário: —'}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </Modal>

      <Modal
        open={!!selectedColaborador}
        onClose={() => setSelectedColaborador(null)}
        title={selectedColaborador ? selectedColaborador.nome || 'Detalhes do Colaborador' : ''}
        size="md"
      >
        {selectedColaborador && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Nome</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.nome || '—'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Matrícula</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.matricula || '—'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Turno</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.turno || '—'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Departamento</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.departamento || '—'}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Centro de Custo</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.centro_custo || '—'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Linha</p>
                <p className="text-sm font-semibold text-slate-900">{(linhaDetailModal?.linha?.numero ?? selectedColaborador.linha) || '—'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Endereço</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.endereco || '—'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Local de Embarque</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.local_embarque || '—'}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Referência</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.referencia || '—'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400">Horário</p>
                <p className="text-sm font-semibold text-slate-900">{selectedColaborador.horario || '—'}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${selectedColaborador.ativo ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                {selectedColaborador.ativo ? 'Ativo' : 'Inativo'}
              </span>
              <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${selectedColaborador.usa_fretado ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'}`}>
                Fretado: {selectedColaborador.usa_fretado ? 'Sim' : 'Não'}
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedColaborador(null)}
                className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ============ PAGE ============
const tabs = [
  { key: 'centros', label: 'Centros de Custo' },
  { key: 'departamentos', label: 'Departamentos' },
  { key: 'turnos', label: 'Turnos' },
  { key: 'linhas', label: 'Linhas' },
];

export default function Cadastros() {
  const [activeTab, setActiveTab] = useState('centros');

  return (
    <div>
      <PageHeader title="Cadastros" subtitle="Gerenciar Centros de Custo, Departamentos e Turnos" />

      <div className="flex gap-1 mb-6 border-b border-gray-200">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'centros' && <CentroCustoTab />}
      {activeTab === 'departamentos' && <DepartamentoTab />}
      {activeTab === 'turnos' && <TurnoTab />}
      {activeTab === 'linhas' && <LinhasTab />}
    </div>
  );
}
