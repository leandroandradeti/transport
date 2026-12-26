import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Edit3, UserPlus } from 'lucide-react';
import { api } from '../api';
import { DataTable, Modal, FormInput, FormSelect, PageHeader } from '../components/UI';

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Administrador' },
  { value: 'gestor', label: 'Gestor' },
  { value: 'operacao', label: 'Operador' },
];

const emptyForm = {
  username: '',
  password: '',
  role: 'admin',
  is_active: true,
};

export default function Usuarios() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.getUsers();
      setUsers(result || []);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Erro ao buscar usuários');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError('');
  };

  const openCreate = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEdit = (user) => {
    setForm({ username: user.username, password: '', role: user.role || 'admin', is_active: user.is_active });
    setEditingId(user.id);
    setError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    resetForm();
  };

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        username: form.username.trim(),
        role: form.role,
        is_active: form.is_active,
      };

      if (!payload.username) {
        throw new Error('Informe o usuário');
      }

      if (editingId) {
        if (form.password) payload.password = form.password;
        await api.updateUser(editingId, payload);
        setMessage('Usuário atualizado com sucesso');
      } else {
        if (!form.password) {
          throw new Error('Informe a senha');
        }
        payload.password = form.password;
        await api.createUser(payload);
        setMessage('Usuário criado com sucesso');
      }

      closeModal();
      loadUsers();
    } catch (err) {
      setError(err.message || 'Erro ao salvar usuário');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Excluir o usuário ${user.username}? Esta ação não pode ser desfeita.`)) {
      return;
    }
    try {
      await api.deleteUser(user.id);
      setMessage('Usuário removido com sucesso');
      loadUsers();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Erro ao excluir usuário');
    }
  };

  const columns = [
    { key: 'username', label: 'Usuário' },
    { key: 'role', label: 'Perfil' },
    {
      key: 'is_active',
      label: 'Ativo',
      render: (row) => (row.is_active ? 'Sim' : 'Não'),
    },
    { key: 'created_at', label: 'Criado em', render: (row) => row.created_at ? new Date(row.created_at).toLocaleString('pt-BR') : '-' },
    {
      key: 'acoes',
      label: 'Ações',
      render: (row) => (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openEdit(row)}
            className="px-3 py-1 rounded-md bg-amber-500 text-white text-xs hover:bg-amber-600"
          >
            <Edit3 className="w-4 h-4 inline" /> Editar
          </button>
          <button
            type="button"
            onClick={() => handleDelete(row)}
            className="px-3 py-1 rounded-md bg-red-600 text-white text-xs hover:bg-red-700"
          >
            <Trash2 className="w-4 h-4 inline" /> Excluir
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usuários"
        subtitle="Gerencie os logins do sistema"
      >
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Novo Usuário
        </button>
      </PageHeader>

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <DataTable columns={columns} data={users} emptyMessage={loading ? 'Carregando usuários...' : 'Nenhum usuário encontrado.'} />
      </div>

      <Modal open={modalOpen} onClose={closeModal} title={editingId ? 'Editar Usuário' : 'Novo Usuário'} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput label="Usuário" value={form.username} onChange={(value) => handleChange('username', value)} placeholder="login do usuário" required />
          <FormInput
            label="Senha"
            type="password"
            value={form.password}
            onChange={(value) => handleChange('password', value)}
            placeholder={editingId ? 'Deixe em branco para manter a senha' : 'Senha do usuário'}
            required={!editingId}
          />
          <FormSelect label="Perfil" value={form.role} onChange={(value) => handleChange('role', value)} options={ROLE_OPTIONS} />
          <div className="flex items-center gap-3">
            <input
              id="isActive"
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => handleChange('is_active', e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="isActive" className="text-sm text-gray-700">Ativo</label>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
            <button type="button" onClick={closeModal} className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50">
              {saving ? 'Salvando...' : editingId ? 'Atualizar' : 'Criar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
