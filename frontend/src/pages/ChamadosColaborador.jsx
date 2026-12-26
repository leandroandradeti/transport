import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { usePolling } from '../hooks';
import { FormSelect } from '../components/UI';

const prioridades = [
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' },
  { value: 'critica', label: 'Crítica' },
];

const tipos = [
  { value: 'troca_endereco', label: 'Troca de Endereço' },
  { value: 'troca_turno', label: 'Troca de Turno' },
  { value: 'inclusao', label: 'Solicitação de Inclusão' },
  { value: 'cancelamento_fretado', label: 'Cancelamento de Fretado' },
];

const initialForm = {
  tipo: 'troca_endereco',
  prioridade: 'media',
  endereco_novo: '',
  local_embarque_novo: '',
  referencia_nova: '',
  turno_novo: '',
  a_partir_de: '',
  endereco: '',
  local_embarque: '',
  referencia: '',
  turno: '',
  setor: '',
  observacao: '',
};

export default function ChamadosColaborador() {
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(initialForm);
  const [statusChanges, setStatusChanges] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [lastSyncAt, setLastSyncAt] = useState(null);

  const fetchChamados = async () => api.getColaboradorChamados();
  const { data, loading, error: pollError, reload } = usePolling(fetchChamados, 15000);

  useEffect(() => {
    if (!data) return;

    const previous = new Map(items.map((i) => [`${i.tipo}-${i.id}`, i.status]));
    const nextItems = data || [];
    const changes = [];

    nextItems.forEach((item) => {
      const key = `${item.tipo}-${item.id}`;
      const prevStatus = previous.get(key);
      if (prevStatus && prevStatus !== item.status) {
        changes.push({
          key,
          mensagem: `${item.tipo} #${item.id} mudou de ${prevStatus} para ${item.status}`,
          at: new Date().toISOString(),
        });
      }
    });

    setItems(nextItems);
    if (changes.length) {
      setStatusChanges((prev) => [...changes, ...prev].slice(0, 10));
    }
    setLastSyncAt(new Date().toLocaleTimeString('pt-BR'));
  }, [data]);

  useEffect(() => {
    if (pollError) {
      setError('Não foi possível carregar os chamados.');
    }
  }, [pollError]);

  useEffect(() => {
    const loadTurnos = async () => {
      try {
        const data = await api.getTurnos();
        setTurnos(data || []);
      } catch {
        setTurnos([]);
      }
    };
    loadTurnos();
  }, []);

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        tipo: form.tipo,
        prioridade: form.prioridade,
        a_partir_de: form.a_partir_de || null,
      };

      if (form.tipo === 'troca_endereco') {
        payload.endereco_novo = form.endereco_novo || null;
        payload.local_embarque_novo = form.local_embarque_novo || null;
        payload.referencia_nova = form.referencia_nova || null;
        payload.turno_novo = form.turno_novo || null;
      }
      if (form.tipo === 'troca_turno') {
        payload.endereco = form.endereco || null;
        payload.local_embarque = form.local_embarque || null;
        payload.referencia = form.referencia || null;
        payload.turno_novo = form.turno_novo || null;
      }
      if (form.tipo === 'inclusao') {
        payload.setor = form.setor || null;
        payload.endereco = form.endereco || null;
        payload.turno = form.turno || null;
      }
      if (form.tipo === 'cancelamento_fretado') {
        payload.local_embarque = form.local_embarque || null;
        payload.referencia = form.referencia || null;
        payload.observacao = form.observacao || null;
      }

      await api.createColaboradorChamado(payload);
      setForm(initialForm);
      await reload();
    } catch (e) {
      setError('Não foi possível abrir o chamado.');
    } finally {
      setSaving(false);
    }
  }

  const pendentes = useMemo(() => items.filter((i) => i.status === 'pendente').length, [items]);

  const prioridadeClass = (p) => {
    if (p === 'critica') return 'bg-red-100 text-red-800';
    if (p === 'alta') return 'bg-orange-100 text-orange-800';
    if (p === 'media') return 'bg-yellow-100 text-yellow-800';
    return 'bg-blue-100 text-blue-800';
  };

  const isSlaVencido = (item) => {
    if (!item?.data_referencia || item?.status !== 'pendente') return false;
    const hoje = new Date();
    const dt = new Date(String(item.data_referencia) + 'T12:00:00');
    return dt < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Meus Chamados</h1>
        <p className="text-sm text-gray-500 mt-1">Acompanhe e abra solicitações com prioridade em tempo real (5s)</p>
        <p className="text-xs text-gray-400 mt-1">Pendentes: {pendentes} {lastSyncAt ? `• Última atualização: ${lastSyncAt}` : ''}</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded">{error}</div>}

      {statusChanges.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <h2 className="font-semibold text-amber-900 mb-2">Atualizações de Status</h2>
          <div className="space-y-1 text-sm text-amber-800">
            {statusChanges.slice(0, 5).map((n) => (
              <p key={n.key + n.at}>• {n.mensagem}</p>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border rounded-lg p-4">
        <h2 className="font-semibold mb-3">Novo Chamado</h2>
        <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Tipo</label>
            <select className="w-full border rounded px-3 py-2" value={form.tipo} onChange={(e) => setField('tipo', e.target.value)}>
              {tipos.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Prioridade</label>
            <select className="w-full border rounded px-3 py-2" value={form.prioridade} onChange={(e) => setField('prioridade', e.target.value)}>
              {prioridades.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Data de referência</label>
            <input type="date" className="w-full border rounded px-3 py-2" value={form.a_partir_de} onChange={(e) => setField('a_partir_de', e.target.value)} />
          </div>

          {form.tipo === 'troca_endereco' && (
            <>
              <input className="border rounded px-3 py-2" placeholder="Novo endereço" value={form.endereco_novo} onChange={(e) => setField('endereco_novo', e.target.value)} />
              <input className="border rounded px-3 py-2" placeholder="Novo local de embarque" value={form.local_embarque_novo} onChange={(e) => setField('local_embarque_novo', e.target.value)} />
              <input className="border rounded px-3 py-2" placeholder="Referência" value={form.referencia_nova} onChange={(e) => setField('referencia_nova', e.target.value)} />
              <FormSelect
                label="Novo turno"
                value={form.turno_novo}
                onChange={(value) => setField('turno_novo', value)}
                options={[
                  { value: '', label: 'Selecione um turno...' },
                  ...turnos.map((turno) => ({ value: turno.codigo, label: turno.codigo })),
                ]}
              />
            </>
          )}

          {form.tipo === 'troca_turno' && (
            <>
              <input className="border rounded px-3 py-2" placeholder="Endereço" value={form.endereco} onChange={(e) => setField('endereco', e.target.value)} />
              <input className="border rounded px-3 py-2" placeholder="Local de embarque" value={form.local_embarque} onChange={(e) => setField('local_embarque', e.target.value)} />
              <input className="border rounded px-3 py-2" placeholder="Referência" value={form.referencia} onChange={(e) => setField('referencia', e.target.value)} />
              <FormSelect
                label="Novo turno"
                value={form.turno_novo}
                onChange={(value) => setField('turno_novo', value)}
                options={[
                  { value: '', label: 'Selecione um turno...' },
                  ...turnos.map((turno) => ({ value: turno.codigo, label: turno.codigo })),
                ]}
              />
            </>
          )}

          {form.tipo === 'inclusao' && (
            <>
              <input className="border rounded px-3 py-2" placeholder="Setor" value={form.setor} onChange={(e) => setField('setor', e.target.value)} />
              <input className="border rounded px-3 py-2" placeholder="Endereço" value={form.endereco} onChange={(e) => setField('endereco', e.target.value)} />
              <FormSelect
                label="Turno"
                value={form.turno}
                onChange={(value) => setField('turno', value)}
                options={[
                  { value: '', label: 'Selecione um turno...' },
                  ...turnos.map((turno) => ({ value: turno.codigo, label: turno.codigo })),
                ]}
              />
            </>
          )}

          {form.tipo === 'cancelamento_fretado' && (
            <>
              <input className="border rounded px-3 py-2" placeholder="Local de embarque" value={form.local_embarque} onChange={(e) => setField('local_embarque', e.target.value)} />
              <input className="border rounded px-3 py-2" placeholder="Referência" value={form.referencia} onChange={(e) => setField('referencia', e.target.value)} />
              <input className="border rounded px-3 py-2 md:col-span-2" placeholder="Observação" value={form.observacao} onChange={(e) => setField('observacao', e.target.value)} />
            </>
          )}

          <div className="md:col-span-2 flex justify-end">
            <button disabled={saving} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-60">
              {saving ? 'Enviando...' : 'Abrir Chamado'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b bg-gray-50 font-semibold">Histórico de Chamados</div>
        {loading ? (
          <div className="p-4 text-sm text-gray-500">Carregando...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-4 py-2 text-left">Tipo</th>
                  <th className="px-4 py-2 text-left">Prioridade</th>
                  <th className="px-4 py-2 text-left">Status</th>
                  <th className="px-4 py-2 text-left">Descrição</th>
                  <th className="px-4 py-2 text-left">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((item) => (
                  <tr key={`${item.tipo}-${item.id}`} className={isSlaVencido(item) ? 'bg-red-50' : ''}>
                    <td className="px-4 py-3">{item.tipo}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${prioridadeClass(item.prioridade || 'baixa')}`}>
                        {item.prioridade || 'media'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={isSlaVencido(item) ? 'text-red-700 font-medium' : ''}>{item.status}</span>
                    </td>
                    <td className="px-4 py-3">{item.descricao}</td>
                    <td className="px-4 py-3">{item.data_referencia || '-'}</td>
                  </tr>
                ))}
                {!items.length && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-gray-500">Nenhum chamado encontrado.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
