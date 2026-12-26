import { useState, useCallback } from 'react';
import { MapPin } from 'lucide-react';
import { api } from '../api';
import { usePolling, formatDate } from '../hooks';
import { getNeighborhoodFromAddress } from '../utils/address';
import { DataTable, PageHeader, FilterSelect, Modal, FormInput, FormSelect, FormSelectWithAdd, AddButton, ActionButtons } from '../components/UI';

const emptyForm = {
  matricula: '',
  nome: '',
  telefone: '',
  centro_custo_id: '',
  departamento_id: '',
  turno_id: '',
  endereco: '',
  endereco_cep: '',
  endereco_logradouro: '',
  endereco_numero: '',
  endereco_complemento: '',
  endereco_bairro: '',
  endereco_cidade: '',
  endereco_estado: '',
  latitude: '',
  longitude: '',
  local_embarque: '',
  local_embarque_cep: '',
  local_embarque_logradouro: '',
  local_embarque_numero: '',
  local_embarque_complemento: '',
  local_embarque_bairro: '',
  local_embarque_cidade: '',
  local_embarque_estado: '',
  local_embarque_latitude: '',
  local_embarque_longitude: '',
  referencia: '',
  ativo: true,
  offboarding_type: '',
};

function hasValidCoordinates(latitude, longitude) {
  return latitude != null && longitude != null
    && Number.isFinite(Number(latitude)) && Number(latitude) >= -90 && Number(latitude) <= 90
    && Number.isFinite(Number(longitude)) && Number(longitude) >= -180 && Number(longitude) <= 180;
}

export default function Colaboradores() {
  const [search, setSearch] = useState('');
  const [ativo, setAtivo] = useState('');
  const [fretado, setFretado] = useState('');
  const [profileRow, setProfileRow] = useState(null);
  const [mapPopup, setMapPopup] = useState(null);
  const [mapSaving, setMapSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [originalForm, setOriginalForm] = useState(null);
  const [departamentos, setDepartamentos] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [centrosCusto, setCentrosCusto] = useState([]);

  const fetchColabs = useCallback(() => {
    const params = {};
    if (search) params.search = search;
    if (ativo !== '') params.ativo = ativo;
    if (fretado !== '') params.usa_fretado = fretado;
    params.limit = 10000;
    return api.getColaboradores(params);
  }, [search, ativo, fretado]);

  const { data, loading, reload } = usePolling(fetchColabs, 30000);

  const exportSpreadsheet = async () => {
    try {
      await api.downloadFile(api.exportModelXlsx(), 'model.xlsx');
    } catch (error) {
      window.alert(`Erro ao exportar planilha: ${error.message}`);
    }
  };

  const loadLookups = async () => {
    const [deps, tns, ccs] = await Promise.all([api.getDepartamentos(), api.getTurnos(), api.getCentrosCusto()]);
    setDepartamentos(deps);
    setTurnos(tns);
    setCentrosCusto(ccs);
  };

  const openNew = async () => {
    await loadLookups();
    setForm(emptyForm);
    setOriginalForm(null);
    setEditing(null);
    setModalOpen(true);
  };

  const handleAddDepartamento = async (nome) => {
    const dep = await api.createDepartamento(nome);
    await loadLookups();
    set('departamento_id')(String(dep.id));
  };

  const handleAddTurno = async (codigo) => {
    const turno = await api.createTurno(codigo);
    await loadLookups();
    set('turno_id')(String(turno.id));
  };

  const handleAddCentroCusto = async (valor) => {
    const cc = await api.createCentroCusto(valor);
    await loadLookups();
    set('centro_custo_id')(String(cc.id));
  };

  const openEdit = async (row) => {
    await loadLookups();
    const f = {
      matricula: row.matricula, nome: row.nome,
      telefone: row.telefone || '',
      centro_custo_id: row.centro_custo_id || '',
      departamento_id: row.departamento_id || '', turno_id: row.turno_id || '',
      endereco: row.endereco || '',
      endereco_cep: row.endereco_cep || '',
      endereco_logradouro: row.endereco_logradouro || '',
      endereco_numero: row.endereco_numero || '',
      endereco_complemento: row.endereco_complemento || '',
      endereco_bairro: row.endereco_bairro || '',
      endereco_cidade: row.endereco_cidade || '',
      endereco_estado: row.endereco_estado || '',
      latitude: row.latitude ?? '',
      longitude: row.longitude ?? '',
      local_embarque: row.itinerario?.local_embarque || '',
      local_embarque_cep: row.itinerario?.local_embarque_cep || '',
      local_embarque_logradouro: row.itinerario?.local_embarque_logradouro || '',
      local_embarque_numero: row.itinerario?.local_embarque_numero || '',
      local_embarque_complemento: row.itinerario?.local_embarque_complemento || '',
      local_embarque_bairro: row.itinerario?.local_embarque_bairro || '',
      local_embarque_cidade: row.itinerario?.local_embarque_cidade || '',
      local_embarque_estado: row.itinerario?.local_embarque_estado || '',
      local_embarque_latitude: row.itinerario?.latitude ?? '',
      local_embarque_longitude: row.itinerario?.longitude ?? '',
      referencia: row.itinerario?.referencia || '',
      ativo: row.ativo,
      offboarding_type: '',
    };
    setForm(f);
    setOriginalForm({ ativo: row.ativo });
    setEditing(row.id);
    setModalOpen(true);
  };

  const handleSave = async () => {
      if (editing && originalForm && originalForm.ativo && !form.ativo) {
        if (!form.offboarding_type) {
          alert('Ao inativar um colaborador, selecione Exclusão ou Desligamento.');
          return;
        }
      }

      const msgs = [];
      if (editing && originalForm && originalForm.ativo && !form.ativo) {
        if (form.offboarding_type === 'desligamento') {
          msgs.push('• Registro de DESLIGADO será criado automaticamente');
          msgs.push('• Registro de EXCLUSÃO DO FRETADO também será criado automaticamente se o colaborador usa fretado.');
        } else if (form.offboarding_type === 'exclusao') {
          msgs.push('• Registro de EXCLUSÃO DO FRETADO será criado automaticamente');
        }
      }
      if (msgs.length > 0 && !confirm(`Ações automáticas:\n\n${msgs.join('\n')}\n\nDeseja continuar?`)) return;

      const payload = {
        ...form,
        centro_custo_id: form.centro_custo_id ? Number(form.centro_custo_id) : null,
        departamento_id: form.departamento_id ? Number(form.departamento_id) : null,
        turno_id: form.turno_id ? Number(form.turno_id) : null,
      };
      for (const key of ['latitude', 'longitude', 'local_embarque_latitude', 'local_embarque_longitude']) {
        payload[key] = payload[key] === '' ? null : Number(payload[key]);
      }
      if (!editing) {
        delete payload.offboarding_type;
      }
      try {
        if (editing) {
          await api.updateColaborador(editing, payload);
        } else {
          await api.createColaborador(payload);
        }
        setModalOpen(false);
        reload();
      } catch (e) {
        alert(`Falha ao salvar colaborador: ${e.message}`);
      }
  };

  const handleDelete = async (id) => {
    if (!confirm('Deseja excluir este colaborador?')) return;
    await api.deleteColaborador(id);
    reload();
  };

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const clearBefore = confirm('Deseja limpar os dados antes da importação?\nOK = limpar e importar\nCancelar = apenas importar');
      await api.importModelXlsx(file, clearBefore);
      alert('Importação concluída com sucesso.');
      reload();
    } catch (e) {
      alert(`Falha na importação: ${e.message}`);
    } finally {
      event.target.value = '';
    }
  };

  const openProfile = (row) => {
    setProfileRow(row);
  };

  const openMapPopup = (title, address, referencia = '', options = {}) => {
    if (!address) return;
    setMapPopup({
      title,
      address,
      referencia,
      editable: !!options.editable,
      colaboradorId: options.colaboradorId || null,
      latitude: options.latitude ?? null,
      longitude: options.longitude ?? null,
      editAddress: address || '',
      editReferencia: referencia || '',
    });
  };

  const handleSaveMapPopup = async () => {
    if (!mapPopup?.editable || !mapPopup?.colaboradorId) return;
    setMapSaving(true);
    try {
      await api.updateColaborador(mapPopup.colaboradorId, {
        local_embarque: mapPopup.editAddress,
        referencia: mapPopup.editReferencia,
      });
      setMapPopup((prev) => ({
        ...prev,
        address: prev.editAddress,
        referencia: prev.editReferencia,
        latitude: null,
        longitude: null,
      }));
      reload();
      alert('Endereço Embarque e Referência atualizados com sucesso.');
    } catch (e) {
      alert(`Falha ao atualizar Endereço Embarque: ${e.message}`);
    } finally {
      setMapSaving(false);
    }
  };

  const set = (key) => (val) => setForm((f) => {
    const next = { ...f, [key]: val };
    const residentialAddressFields = [
      'endereco', 'endereco_cep', 'endereco_logradouro', 'endereco_numero',
      'endereco_complemento', 'endereco_bairro', 'endereco_cidade', 'endereco_estado',
    ];
    const boardingAddressFields = [
      'local_embarque', 'local_embarque_cep', 'local_embarque_logradouro',
      'local_embarque_numero', 'local_embarque_complemento', 'local_embarque_bairro',
      'local_embarque_cidade', 'local_embarque_estado',
    ];
    if (residentialAddressFields.includes(key)) {
      next.latitude = '';
      next.longitude = '';
    }
    if (boardingAddressFields.includes(key)) {
      next.local_embarque_latitude = '';
      next.local_embarque_longitude = '';
    }
    return next;
  });

  const boardingAddress = (row) => {
    const itinerary = row.itinerario;
    if (itinerary?.local_embarque) return itinerary.local_embarque;
    return [
      [itinerary?.local_embarque_logradouro, itinerary?.local_embarque_numero, itinerary?.local_embarque_complemento]
        .filter(Boolean).join(', '),
      itinerary?.local_embarque_bairro,
      [itinerary?.local_embarque_cidade, itinerary?.local_embarque_estado].filter(Boolean).join(' - '),
      itinerary?.local_embarque_cep,
    ].filter(Boolean).join(', ');
  };
  const residentialAddress = (row) => row.endereco || [
    [row.endereco_logradouro, row.endereco_numero, row.endereco_complemento].filter(Boolean).join(', '),
    row.endereco_bairro,
    [row.endereco_cidade, row.endereco_estado].filter(Boolean).join(' - '),
    row.endereco_cep,
  ].filter(Boolean).join(', ');
  const boardingCoordinates = (row) => ({
    latitude: row.itinerario?.latitude,
    longitude: row.itinerario?.longitude,
    geocodificadoEm: row.itinerario?.geocodificado_em,
  });
  const boardingNeighborhood = (row) =>
    row.itinerario?.local_embarque_bairro
    || getNeighborhoodFromAddress(row.itinerario?.local_embarque)
    || getNeighborhoodFromAddress(row.endereco);
  const locationStatus = (latitude, longitude, geocodificadoEm) => {
    if (!hasValidCoordinates(latitude, longitude)) return 'Pendente';
    return geocodificadoEm ? 'Geocodificado' : 'Coordenadas manuais';
  };


  const columns = [
    { key: 'matricula', label: 'Matrícula', render: (row) => row.matricula },
    { key: 'nome', label: 'Nome', render: (row) => (
      <button onClick={() => openProfile(row)} className="text-blue-600 hover:text-blue-800 hover:underline font-medium text-left">{row.nome}</button>
    )},
    { key: 'endereco', label: 'Endereço', sortValue: (row) => boardingAddress(row), render: (row) => {
      const address = boardingAddress(row);
      const homeAddress = residentialAddress(row);
      const coords = boardingCoordinates(row);
      const status = locationStatus(coords.latitude, coords.longitude, coords.geocodificadoEm);
      return (
        <div className="min-w-56 max-w-80 whitespace-normal">
          {address ? (
            <button
              onClick={() => openMapPopup('Endereço de embarque', address, row.itinerario?.referencia || '', {
                ...coords,
                editable: true,
                colaboradorId: row.id,
              })}
              className="flex items-start gap-1 text-left text-blue-700 hover:text-blue-900 hover:underline"
              title="Abrir endereço no mapa"
            >
              <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{address}</span>
            </button>
          ) : <span className="text-gray-400">Local de embarque não informado</span>}
          <div className="mt-1 text-xs text-gray-500">
              Bairro: {boardingNeighborhood(row) || 'não informado'}
            <span className={`ml-2 ${status === 'Geocodificado' ? 'text-green-700' : 'text-amber-700'}`}>
              {status}
            </span>
            {status === 'Geocodificado' && coords.geocodificadoEm && (
              <span className="ml-2">em {formatDate(coords.geocodificadoEm)}</span>
            )}
          </div>
          {homeAddress && (
            <button
              onClick={() => openMapPopup('Endereço residencial', homeAddress, '', {
                latitude: row.latitude,
                longitude: row.longitude,
                geocodificadoEm: row.geocodificado_em,
              })}
              className="mt-1 text-xs text-gray-500 hover:text-blue-700 hover:underline"
            >
              Ver endereço residencial
            </button>
          )}
        </div>
      );
    }},
    { key: 'departamento', label: 'Departamento', sortValue: (row) => row.departamento?.nome || '', render: (row) => row.departamento?.nome || '—' },
    { key: 'turno', label: 'Turno', sortValue: (row) => row.turno?.codigo || '', render: (row) => row.turno?.codigo || '—' },
    { key: 'ativo', label: 'Status', render: (row) => (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${row.ativo ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
        {row.ativo ? 'Ativo' : 'Inativo'}
      </span>
    )},
    { key: 'usa_fretado', label: 'Fretado', render: (row) => (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${row.usa_fretado ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>
        {row.usa_fretado ? 'Sim' : 'Não'}
      </span>
    )},
    { key: 'acoes', label: 'Ações', render: (row) => (
      <ActionButtons onEdit={() => openEdit(row)} onDelete={() => handleDelete(row.id)} />
    )},
  ];

  return (
    <div>
      <PageHeader title="Colaboradores" subtitle={`${data?.length || 0} registros`}>
        <input type="text" placeholder="Buscar por nome ou matrícula..." value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-sm border border-gray-300 rounded-md px-3 py-1.5 w-64 focus:outline-none focus:ring-2 focus:ring-blue-500" />
        <FilterSelect label="Status" value={ativo} onChange={setAtivo}
          options={[{ value: '', label: 'Todos' }, { value: 'true', label: 'Ativos' }, { value: 'false', label: 'Inativos' }]} />
        <FilterSelect label="Fretado" value={fretado} onChange={setFretado}
          options={[{ value: '', label: 'Todos' }, { value: 'true', label: 'Usa' }, { value: 'false', label: 'Não usa' }]} />
        <label className="px-3 py-1.5 text-sm text-white bg-emerald-600 rounded-md hover:bg-emerald-700 cursor-pointer">
          Importar Planilha
          <input type="file" accept=".xlsx,.csv" className="hidden" onChange={handleImport} />
        </label>
        <button onClick={exportSpreadsheet} className="px-3 py-1.5 text-sm text-white bg-indigo-600 rounded-md hover:bg-indigo-700">
          Exportar Planilha
        </button>
        <AddButton onClick={openNew} label="Novo Colaborador" />
      </PageHeader>

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div>
      ) : (
        <DataTable
          columns={columns}
          data={data || []}
          emptyState={{
            title: search || ativo || fretado ? 'Nenhum colaborador encontrado' : 'Ainda não há colaboradores cadastrados',
            description: search || ativo || fretado
              ? 'Ajuste os filtros ou limpe a busca para tentar novamente.'
              : 'Cadastre colaboradores para começar a organizar o transporte.',
            action: search || ativo || fretado ? (
              <button
                type="button"
                onClick={() => { setSearch(''); setAtivo(''); setFretado(''); }}
                className="text-sm font-medium text-blue-700 hover:underline"
              >
                Limpar filtros
              </button>
            ) : (
              <button type="button" onClick={openNew} className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700">
                Cadastrar colaborador
              </button>
            ),
          }}
        />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Colaborador' : 'Novo Colaborador'}>
        <FormInput label="Matrícula *" value={form.matricula} onChange={set('matricula')} required />
        <FormInput label="Nome *" value={form.nome} onChange={set('nome')} required />
        <FormInput label="Telefone" value={form.telefone} onChange={set('telefone')} placeholder="Ex: (11) 98765-4321" />

        <FormSelectWithAdd label="Centro de Custo" value={form.centro_custo_id} onChange={set('centro_custo_id')}
          options={[{ value: '', label: 'Selecione...' }, ...centrosCusto.map((cc) => ({ value: cc.id, label: cc.codigo }))]}
          onAdd={handleAddCentroCusto} addPlaceholder="Novo centro de custo..." />
        <FormSelectWithAdd label="Departamento" value={form.departamento_id} onChange={set('departamento_id')}
          options={[{ value: '', label: 'Selecione...' }, ...departamentos.map((d) => ({ value: d.id, label: d.nome }))]}
          onAdd={handleAddDepartamento} addPlaceholder="Novo departamento..." />
        <FormSelectWithAdd label="Turno" value={form.turno_id} onChange={set('turno_id')}
          options={[{ value: '', label: 'Selecione...' }, ...turnos.map((t) => ({ value: t.id, label: t.codigo }))]}
          onAdd={handleAddTurno} addPlaceholder="Novo turno (ex: 1ºT)..." />
        <div className="mt-4 mb-2 border-b pb-1 text-sm font-semibold text-gray-700">Endereço residencial</div>
        <FormInput label="Endereço completo" value={form.endereco} onChange={set('endereco')} />
        <div className="grid grid-cols-2 gap-x-3">
          <FormInput label="CEP" value={form.endereco_cep} onChange={set('endereco_cep')} />
          <FormInput label="Logradouro" value={form.endereco_logradouro} onChange={set('endereco_logradouro')} />
          <FormInput label="Número" value={form.endereco_numero} onChange={set('endereco_numero')} />
          <FormInput label="Complemento" value={form.endereco_complemento} onChange={set('endereco_complemento')} />
          <FormInput label="Bairro" value={form.endereco_bairro} onChange={set('endereco_bairro')} />
          <FormInput label="Cidade" value={form.endereco_cidade} onChange={set('endereco_cidade')} />
          <FormInput label="Estado" value={form.endereco_estado} onChange={set('endereco_estado')} placeholder="UF" />
        </div>
        <div className="grid grid-cols-2 gap-x-3">
          <FormInput label="Latitude (opcional)" type="number" value={form.latitude} onChange={set('latitude')} />
          <FormInput label="Longitude (opcional)" type="number" value={form.longitude} onChange={set('longitude')} />
        </div>
        <div className="mt-4 mb-2 border-b pb-1 text-sm font-semibold text-gray-700">Endereço de embarque</div>
        <FormInput label="Endereço completo / local de embarque" value={form.local_embarque} onChange={set('local_embarque')} />
        <div className="grid grid-cols-2 gap-x-3">
          <FormInput label="CEP" value={form.local_embarque_cep} onChange={set('local_embarque_cep')} />
          <FormInput label="Logradouro" value={form.local_embarque_logradouro} onChange={set('local_embarque_logradouro')} />
          <FormInput label="Número" value={form.local_embarque_numero} onChange={set('local_embarque_numero')} />
          <FormInput label="Complemento" value={form.local_embarque_complemento} onChange={set('local_embarque_complemento')} />
          <FormInput label="Bairro" value={form.local_embarque_bairro} onChange={set('local_embarque_bairro')} />
          <FormInput label="Cidade" value={form.local_embarque_cidade} onChange={set('local_embarque_cidade')} />
          <FormInput label="Estado" value={form.local_embarque_estado} onChange={set('local_embarque_estado')} placeholder="UF" />
        </div>
        <div className="grid grid-cols-2 gap-x-3">
          <FormInput label="Latitude (opcional)" type="number" value={form.local_embarque_latitude} onChange={set('local_embarque_latitude')} />
          <FormInput label="Longitude (opcional)" type="number" value={form.local_embarque_longitude} onChange={set('local_embarque_longitude')} />
        </div>
        <p className="mb-3 text-xs text-gray-500">
          Sem integração de geocodificação configurada. Coordenadas informadas aqui serão identificadas como manuais.
        </p>
        <FormInput label="Referência de embarque" value={form.referencia} onChange={set('referencia')} />
        <div className="flex gap-4 mb-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.ativo} onChange={(e) => set('ativo')(e.target.checked)} /> Ativo
          </label>
        </div>
        {editing && originalForm && !form.ativo && originalForm.ativo && (
          <div className="mb-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md text-sm text-yellow-800">
            <div className="mb-2 font-semibold">Motivo da inativação</div>
            <div className="space-y-2">
              <label className="flex items-center gap-3">
                <input
                  type="radio"
                  name="offboarding_type"
                  value="desligamento"
                  checked={form.offboarding_type === 'desligamento'}
                  onChange={(e) => set('offboarding_type')(e.target.value)}
                  className="h-4 w-4"
                />
                <span>
                  <strong>Desligamento</strong> — colaborador desligado da empresa. O sistema criará um registro em <strong>Desligados</strong>.
                </span>
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="radio"
                  name="offboarding_type"
                  value="exclusao"
                  checked={form.offboarding_type === 'exclusao'}
                  onChange={(e) => set('offboarding_type')(e.target.value)}
                  className="h-4 w-4"
                />
                <span>
                  <strong>Exclusão</strong> — colaborador não quer mais utilizar o fretado. O sistema criará um registro em <strong>Exclusões do Fretado</strong>.
                </span>
              </label>
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50">Cancelar</button>
          <button onClick={handleSave} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700">Salvar</button>
        </div>
      </Modal>

      {profileRow && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setProfileRow(null)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-5 text-white">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center text-xl font-bold">
                  {profileRow.nome?.charAt(0)?.toUpperCase() || '?'}
                </div>
                <div>
                  <h3 className="text-lg font-semibold">{profileRow.nome}</h3>
                  <p className="text-blue-100 text-sm">Matrícula: {profileRow.matricula}</p>
                </div>
              </div>
            </div>
            {/* Body */}
            <div className="px-6 py-4 space-y-4">
              {/* Informações Pessoais */}
              {(profileRow.telefone) && (
                <div>
                  <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Informações Pessoais</h4>
                  <div>
                    <p className="text-xs text-gray-400">Telefone</p>
                    <p className="text-sm font-medium text-gray-800">{profileRow.telefone}</p>
                  </div>
                </div>
              )}

              {(profileRow.telefone) && <hr className="border-gray-200" />}

              {/* Informações Profissionais */}
              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Informações Profissionais</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-gray-400">Centro de Custo</p>
                    <p className="text-sm font-medium text-gray-800">{profileRow.centro_custo_rel?.codigo || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Departamento</p>
                    <p className="text-sm font-medium text-gray-800">{profileRow.departamento?.nome || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Turno</p>
                    <p className="text-sm font-medium text-gray-800">{profileRow.turno?.codigo || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Linha</p>
                    <p className="text-sm font-medium text-gray-800">{profileRow.itinerario?.linha_id || '—'}</p>
                  </div>
                </div>
              </div>

              <hr className="border-gray-200" />

              {/* Endereços e Embarque */}
              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Endereços e Embarque</h4>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-gray-400">Endereço Residencial</p>
                    <p className="text-sm font-medium text-gray-800">{profileRow.endereco || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Local de Embarque</p>
                    <p className="text-sm font-medium text-gray-800">{profileRow.itinerario?.local_embarque || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Referência (Embarque)</p>
                    <p className="text-sm font-medium text-gray-800">{profileRow.itinerario?.referencia || '—'}</p>
                  </div>
                  {profileRow.itinerario?.horario && (
                    <div>
                      <p className="text-xs text-gray-400">Horário</p>
                      <p className="text-sm font-medium text-gray-800">{profileRow.itinerario.horario}</p>
                    </div>
                  )}
                </div>
              </div>

              <hr className="border-gray-200" />

              {/* Status */}
              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Status</h4>
                <div className="flex gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-block w-2 h-2 rounded-full ${profileRow.ativo ? 'bg-green-500' : 'bg-red-500'}`}></span>
                    <span className="text-sm text-gray-700">{profileRow.ativo ? 'Ativo' : 'Inativo'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-block w-2 h-2 rounded-full ${profileRow.usa_fretado ? 'bg-blue-500' : 'bg-gray-400'}`}></span>
                    <span className="text-sm text-gray-700">Fretado: {profileRow.usa_fretado ? 'Sim' : 'Não'}</span>
                  </div>
                </div>
              </div>

              {(profileRow.created_at || profileRow.updated_at) && (
                <div className="border-t pt-3 mt-1 text-xs text-gray-400 flex justify-between">
                  {profileRow.created_at && <span>Criado: {formatDate(profileRow.created_at)}</span>}
                  {profileRow.updated_at && <span>Atualizado: {formatDate(profileRow.updated_at)}</span>}
                </div>
              )}
            </div>
            {/* Footer */}
            <div className="px-6 py-3 bg-gray-50 border-t flex justify-end gap-2">
              <button onClick={() => { openEdit(profileRow); setProfileRow(null); }}
                className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700">Editar</button>
              <button onClick={() => setProfileRow(null)}
                className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50">Fechar</button>
            </div>
          </div>
        </div>
      )}

      {mapPopup && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setMapPopup(null)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b bg-gray-50">
              <h3 className="text-base font-semibold text-gray-900">{mapPopup.title}</h3>
              {mapPopup.editable ? (
                <div className="mt-2 space-y-2">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Endereço Embarque</label>
                    <input
                      type="text"
                      value={mapPopup.editAddress}
                      onChange={(e) => setMapPopup((prev) => ({
                        ...prev,
                        editAddress: e.target.value,
                        latitude: null,
                        longitude: null,
                      }))}
                      className="w-full text-sm border border-gray-300 rounded-md px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Referência</label>
                    <input
                      type="text"
                      value={mapPopup.editReferencia}
                      onChange={(e) => setMapPopup((prev) => ({ ...prev, editReferencia: e.target.value }))}
                      className="w-full text-sm border border-gray-300 rounded-md px-3 py-2"
                      placeholder="Ex: Em frente cartório"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-700 mt-1">{mapPopup.address}</p>
                  {mapPopup.referencia && (
                    <p className="text-sm text-gray-600 mt-1"><strong>Referência:</strong> {mapPopup.referencia}</p>
                  )}
                </>
              )}
            </div>
            <div className="p-4">
              <div className="rounded-lg overflow-hidden border">
                <iframe
                  title={`Mapa - ${mapPopup.title}`}
                  width="100%"
                  height="320"
                  style={{ border: 0 }}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  src={`https://www.google.com/maps?q=${encodeURIComponent(
                    hasValidCoordinates(mapPopup.latitude, mapPopup.longitude)
                      ? `${mapPopup.latitude},${mapPopup.longitude}`
                      : mapPopup.editable ? mapPopup.editAddress : mapPopup.address
                  )}&output=embed`}
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-gray-50 border-t flex justify-end gap-2">
              {mapPopup.editable && (
                <button
                  onClick={handleSaveMapPopup}
                  disabled={mapSaving}
                  className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-60"
                >
                  {mapSaving ? 'Salvando...' : 'Salvar'}
                </button>
              )}
              <button onClick={() => setMapPopup(null)} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-100">Fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
