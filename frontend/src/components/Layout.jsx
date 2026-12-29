import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  MapPin,
  Clock,
  Bus,
  Settings,
  LogOut,
  UserCircle2,
  ClipboardList,
  BarChart3,
  Route,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../AuthContext";

const adminNavItems = [
  { to: "/", icon: LayoutDashboard, label: "Indicadores" },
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
  { to: "/painel-usuario", icon: UserCircle2, label: "Minha conta" },
  { to: "/chamados", icon: ClipboardList, label: "Meus Chamados" },
];

const gestorNavItems = [
  { to: "/", icon: LayoutDashboard, label: "Indicadores" },
  { to: "/operacoes", icon: ClipboardList, label: "Operações" },
  { to: "/painel-usuario", icon: UserCircle2, label: "Minha conta" },
  { to: "/relatorios-gestor", icon: BarChart3, label: "Relatórios" },
];

const operacaoNavItems = [
  { to: "/painel-usuario", icon: UserCircle2, label: "Minha conta" },
  { to: "/", icon: LayoutDashboard, label: "Indicadores" },
  { to: "/operacoes", icon: ClipboardList, label: "Operações" },
  { to: "/colaboradores", icon: Users, label: "Colaboradores" },
  { to: "/planejamento-logistico", icon: Route, label: "Planejamento Logístico" },
  { to: "/trocas-endereco", icon: MapPin, label: "Trocas de Endereço" },
  { to: "/trocas-turno", icon: Clock, label: "Trocas de Turno" },
  { to: "/cancelamentos", icon: Bus, label: "Cancelamentos" },
  { to: "/relatorios-gestor", icon: BarChart3, label: "Relatórios" },
];

export default function Layout() {
  const navigate = useNavigate();
  const { user: authUser, setUser } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
    setUser(null);
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          aria-label="Fechar menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside
        id="primary-navigation"
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-shrink-0 flex-col bg-slate-900 text-white transition-transform md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Navegação principal"
      >
        <div className="p-4 border-b border-slate-700">
          <h1 className="text-lg font-bold flex items-center gap-2">
            <Bus className="w-6 h-6 text-blue-400" />
            Gestão de Fretado
          </h1>
          <p className="text-xs text-slate-400 mt-1">Gestão operacional de transporte</p>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setSidebarOpen(false)}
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
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 rounded"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto bg-gray-50">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            className="rounded-md p-2 text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label={sidebarOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={sidebarOpen}
            aria-controls="primary-navigation"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <span className="font-semibold text-slate-900">Gestão de Fretado</span>
        </header>
        <div className="p-4 md:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
