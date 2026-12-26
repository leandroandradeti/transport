import { useEffect, useState } from 'react';
import { api } from '../api';
import { UserCircle2 } from 'lucide-react';

export default function PainelUsuario() {
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.me().then(setMe).catch(() => setError('Não foi possível carregar seu perfil.'));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <UserCircle2 className="w-7 h-7 text-blue-600" />
          Painel do Usuário
        </h1>
        <p className="text-sm text-gray-500 mt-1">Área de acesso do usuário autenticado</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded">{error}</div>}

      <div className="bg-white border rounded-lg p-5 max-w-xl">
        <h2 className="font-semibold text-gray-800 mb-4">Dados da Conta</h2>
        {!me ? (
          <p className="text-sm text-gray-500">Carregando...</p>
        ) : (
          <div className="space-y-2 text-sm">
            <p><span className="text-gray-500">Usuário:</span> <span className="font-medium text-gray-900">{me.username}</span></p>
            <p><span className="text-gray-500">Perfil:</span> <span className="font-medium text-gray-900">{me.role}</span></p>
            <p><span className="text-gray-500">Status:</span> <span className="font-medium text-gray-900">{me.is_active ? 'Ativo' : 'Inativo'}</span></p>
          </div>
        )}
      </div>
    </div>
  );
}
