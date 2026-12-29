import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Operacoes from './pages/Operacoes';
import Colaboradores from './pages/Colaboradores';
import PlanejamentoLogistico from './pages/PlanejamentoLogistico';
import TrocasEndereco from './pages/TrocasEndereco';
import TrocasTurno from './pages/TrocasTurno';
import Cancelamentos from './pages/Cancelamentos';
import Configuracoes from './pages/Configuracoes';
import Cadastros from './pages/Cadastros';
import Login from './pages/Login';
import PainelUsuario from './pages/PainelUsuario';
import ChamadosColaborador from './pages/ChamadosColaborador';
import RelatoriosGestor from './pages/RelatoriosGestor';
import Usuarios from './pages/Usuarios';
import { AuthProvider, useAuth } from './AuthContext';


function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <p role="status" aria-live="polite" className="p-6 text-sm text-gray-600">
        Validando sessão...
      </p>
    );
  }
  const role = user?.role || 'usuario';
  const isAdmin = role === 'admin';
  const isGestor = role === 'gestor';
  const isColaborador = role === 'colaborador';
  const isOperacao = role === 'operacao' || role === 'administrativo' || role === 'usuario' || isAdmin;

  const defaultRoute = isAdmin
    ? '/'
    : isGestor
      ? '/relatorios-gestor'
      : '/painel-usuario';

  if (!user) {
    return (
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/login" element={<Navigate to={defaultRoute} replace />} />
        <Route path="/" element={<Layout />}>
          <Route index element={isOperacao || isGestor ? <Dashboard /> : <Navigate to="/painel-usuario" replace />} />
          <Route path="operacoes" element={isOperacao || isGestor ? <Operacoes /> : <Navigate to={defaultRoute} replace />} />
          <Route path="painel-usuario" element={<PainelUsuario />} />
          <Route path="colaboradores" element={isOperacao ? <Colaboradores /> : <Navigate to={defaultRoute} replace />} />
          <Route path="planejamento-logistico" element={isOperacao ? <PlanejamentoLogistico /> : <Navigate to={defaultRoute} replace />} />
          <Route path="trocas-endereco" element={isOperacao ? <TrocasEndereco /> : <Navigate to={defaultRoute} replace />} />
          <Route path="trocas-turno" element={isOperacao ? <TrocasTurno /> : <Navigate to={defaultRoute} replace />} />
          <Route path="inclusoes" element={<Navigate to="/colaboradores" replace />} />
          <Route path="cancelamentos" element={isOperacao ? <Cancelamentos /> : <Navigate to={defaultRoute} replace />} />
          <Route path="exclusoes" element={<Navigate to="/cancelamentos" replace />} />
          <Route path="desligados" element={<Navigate to="/cancelamentos" replace />} />

          <Route path="cadastros" element={isOperacao ? <Cadastros /> : <Navigate to={defaultRoute} replace />} />
          <Route path="logs" element={<Navigate to="/relatorios-gestor" replace />} />
          <Route path="auditoria" element={<Navigate to="/relatorios-gestor" replace />} />
          {/* Auditoria removed - use Relatórios for operational history */}
          <Route path="configuracoes" element={isAdmin ? <Configuracoes /> : <Navigate to={defaultRoute} replace />} />
          <Route path="usuarios" element={isAdmin ? <Usuarios /> : <Navigate to={defaultRoute} replace />} />
          <Route path="chamados" element={isColaborador ? <ChamadosColaborador /> : <Navigate to={defaultRoute} replace />} />
          <Route path="relatorios-gestor" element={isOperacao || isGestor || isAdmin ? <RelatoriosGestor /> : <Navigate to={defaultRoute} replace />} />
        </Route>
        <Route path="*" element={<Navigate to={defaultRoute} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
