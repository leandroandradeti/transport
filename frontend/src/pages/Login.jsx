
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { ShieldCheck } from 'lucide-react';
import { api } from '../api';

export default function Login() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);


  const resolveHome = (role) => {
    if (role === 'admin') return '/';
    if (role === 'gestor') return '/relatorios-gestor';
    return '/painel-usuario';
  };

  useEffect(() => {
    if (user) {
      navigate(resolveHome(user.role), { replace: true });
    }
  }, [user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await api.login(username.trim(), password);
      localStorage.setItem('auth_token', result.access_token);
      localStorage.setItem('auth_user', JSON.stringify(result.user));
      setUser(result.user);
    } catch (err) {
      setError(err instanceof TypeError
        ? 'Não foi possível conectar à API. Verifique se o backend está rodando.'
        : err.message || 'Não foi possível autenticar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl overflow-hidden">
        <div className="bg-slate-800 text-white px-6 py-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-blue-300" />
            <h1 className="text-lg font-semibold">Acesso à conta</h1>
          </div>
          <p className="text-sm text-slate-300 mt-1">Gestão de Fretado</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm text-gray-600 mb-1">Usuário</label>
            <input
              id="username"
              className="w-full border rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm text-gray-600 mb-1">Senha</label>
            <input
              id="password"
              type="password"
              className="w-full border rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <button
            disabled={loading}
            className="w-full bg-blue-600 text-white rounded-md px-4 py-2 hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
