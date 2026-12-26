import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  MapPin,
  Clock,
  UserPlus,
  Bus,
  Settings,
  Database,
  FileSpreadsheet,
  LogOut,
  UserCircle2,
  ClipboardList,
  BarChart3,
  Route,
  Info,
} from "lucide-react";

const adminNavItems = [
  // Painel Admin removido
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/operacoes", icon: ClipboardList, label: "Operações" },
  { to: "/colaboradores", icon: Users, label: "Colaboradores" },
  { to: "/planejamento-logistico", icon: Route, label: "Planejamento Logístico" },
  { to: "/trocas-endereco", icon: MapPin, label: "Trocas de Endereço" },
  { to: "/trocas-turno", icon: Clock, label: "Trocas de Turno" },
  { to: "/cancelamentos", icon: Bus, label: "Cancelamentos" },
  { to: "/relatorios-gestor", icon: BarChart3, label: "Relatórios" },
  { to: "/configuracoes", icon: Settings, label: "Configurações" },
  { to: "/usuarios", icon: Users, label: "Usuários" },
];

const userNavItems = [
  { to: "/painel-usuario", icon: UserCircle2, label: "Painel Usuário" },
  { to: "/chamados", icon: ClipboardList, label: "Meus Chamados" },
];

const gestorNavItems = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/operacoes", icon: ClipboardList, label: "Operações" },
  { to: "/painel-usuario", icon: UserCircle2, label: "Painel Usuário" },
  { to: "/relatorios-gestor", icon: BarChart3, label: "Relatórios" },
];

const operacaoNavItems = [
  { to: "/painel-usuario", icon: UserCircle2, label: "Painel Operação" },
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/operacoes", icon: ClipboardList, label: "Operações" },
  { to: "/colaboradores", icon: Users, label: "Colaboradores" },
  { to: "/planejamento-logistico", icon: Route, label: "Planejamento Logístico" },
  { to: "/trocas-endereco", icon: MapPin, label: "Trocas de Endereço" },
  { to: "/trocas-turno", icon: Clock, label: "Trocas de Turno" },
  { to: "/cancelamentos", icon: Bus, label: "Cancelamentos" },
  { to: "/relatorios-gestor", icon: BarChart3, label: "Relatórios" },
  { to: "/configuracoes", icon: Settings, label: "Configurações" },
];

export default function Layout() {
  const navigate = useNavigate();
  const authUser = JSON.parse(localStorage.getItem("auth_user") || "{}");
  const role = authUser.role;
  const isAdmin = role === "admin";
  const isGestor = role === "gestor";
  const isOperacao =
    role === "operacao" || role === "administrativo" || role === "usuario";
  const navItems = isAdmin
    ? adminNavItems
    : isGestor
      ? gestorNavItems
      : isOperacao
        ? operacaoNavItems
        : userNavItems;

  function handleLogout() {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-slate-700">
          <h1 className="text-lg font-bold flex items-center gap-2">
            <Bus className="w-6 h-6 text-blue-400" />
            Gestão Fretado
          </h1>
          <p className="text-xs text-slate-400 mt-1">Projeto de demonstração</p>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span className="flex-1">{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-700">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 rounded"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-gray-50">
        <div className="p-6">
          <div
            role="note"
            className="mb-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            <Info className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <p>
              <strong>Dados de demonstração:</strong> nomes, endereços e coordenadas foram gerados artificialmente.
              Podem coincidir por acaso com nomes ou logradouros reais; não representam cadastros ou rotas reais.
            </p>
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
