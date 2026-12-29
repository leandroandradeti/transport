import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, MapPin, Route, Search, Users } from 'lucide-react';
import { api } from '../api';
import { formatDate, usePolling } from '../hooks';
import { PageHeader } from '../components/UI';
import { getNeighborhoodFromAddress } from '../utils/address';
import {
  getPlanningShiftColor,
  generatePlanningRoutes,
  PLANNING_DESTINATION,
  PLANNING_VEHICLE_CAPACITY,
} from '../utils/routePlanning';

const PlanningMap = lazy(() => import('../components/PlanningMap'));

const PAGE_SIZE = 25;

function hasValidCoordinates(latitude, longitude) {
  return latitude != null && longitude != null
    && Number.isFinite(Number(latitude)) && Number(latitude) >= -90 && Number(latitude) <= 90
    && Number.isFinite(Number(longitude)) && Number(longitude) >= -180 && Number(longitude) <= 180;
}

function getBoardingAddress(employee) {
  const itinerary = employee.itinerario;
  if (itinerary?.local_embarque) return itinerary.local_embarque;

  const boardingStreet = [
    itinerary?.local_embarque_logradouro,
    itinerary?.local_embarque_numero,
    itinerary?.local_embarque_complemento,
  ].filter(Boolean).join(', ');
  const boardingPlace = [
    boardingStreet,
    itinerary?.local_embarque_bairro,
    [itinerary?.local_embarque_cidade, itinerary?.local_embarque_estado].filter(Boolean).join(' - '),
    itinerary?.local_embarque_cep,
  ].filter(Boolean).join(' - ');
  if (boardingPlace) return boardingPlace;
  return '';
}

function getBoardingLocationStatus(employee) {
  const itinerary = employee.itinerario;
  if (!getBoardingAddress(employee)) return 'Sem endereço';
  if (!hasValidCoordinates(itinerary?.latitude, itinerary?.longitude)) return 'Pendente';
  return itinerary.geocodificado_em ? 'Geocodificado' : 'Coordenadas manuais';
}

function getNeighborhood(employee) {
  return employee.itinerario?.local_embarque_bairro
    || getNeighborhoodFromAddress(employee.itinerario?.local_embarque)
    || getNeighborhoodFromAddress(employee.endereco);
}

function addressMapUrl(employee) {
  const itinerary = employee.itinerario;
  const query = hasValidCoordinates(itinerary?.latitude, itinerary?.longitude)
    ? `${itinerary.latitude},${itinerary.longitude}`
    : getBoardingAddress(employee);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export default function PlanejamentoLogistico() {
  const [search, setSearch] = useState('');
  const [turno, setTurno] = useState('');
  const [departamento, setDepartamento] = useState('');
  const [centroCusto, setCentroCusto] = useState('');
  const [bairro, setBairro] = useState('');
  const [linha, setLinha] = useState('');
  const [locationStatus, setLocationStatus] = useState('');
  const [planningRoutes, setPlanningRoutes] = useState(null);
  const [expandedPlanningRoute, setExpandedPlanningRoute] = useState(null);
  const [showAllPlanningStops, setShowAllPlanningStops] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
  const [sort, setSort] = useState({ key: 'nome', direction: 'asc' });
  const [page, setPage] = useState(1);

  const fetchPlanningData = useCallback(async () => {
    const [employees, lines] = await Promise.all([
      api.getColaboradores({ ativo: true, usa_fretado: true, limit: 10000 }),
      api.getLinhas(),
    ]);
    return { employees, lines };
  }, []);
  const { data, loading, error, reload } = usePolling(fetchPlanningData, 30000);
  const employees = data?.employees || [];
  const lines = data?.lines || [];

  const filteredEmployees = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('pt-BR');
    return employees.filter((employee) => {
      const address = getBoardingAddress(employee);
      const matchesSearch = !normalizedSearch || [
        employee.nome,
        employee.matricula,
        address,
      ].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(normalizedSearch));
      const matchesTurno = !turno || String(employee.turno?.id || '') === turno;
      const matchesDepartamento = !departamento || String(employee.departamento?.id || '') === departamento;
      const matchesCentro = !centroCusto || String(employee.centro_custo_rel?.id || '') === centroCusto;
      const matchesBairro = !bairro || getNeighborhood(employee).toLocaleLowerCase('pt-BR').includes(bairro.toLocaleLowerCase('pt-BR'));
      const matchesLinha = !linha || String(employee.itinerario?.linha_id || '') === linha;
      const matchesLocation = !locationStatus || getBoardingLocationStatus(employee) === locationStatus;
      return matchesSearch && matchesTurno && matchesDepartamento && matchesCentro
        && matchesBairro && matchesLinha && matchesLocation;
    });
  }, [employees, search, turno, departamento, centroCusto, bairro, linha, locationStatus]);

  const sortedEmployees = useMemo(() => {
    const direction = sort.direction === 'asc' ? 1 : -1;
    return [...filteredEmployees].sort((a, b) => {
      const values = {
        matricula: [a.matricula, b.matricula],
        nome: [a.nome, b.nome],
        bairro: [getNeighborhood(a), getNeighborhood(b)],
        endereco: [getBoardingAddress(a), getBoardingAddress(b)],
        linha: [a.itinerario?.linha?.numero, b.itinerario?.linha?.numero],
        status: [getBoardingLocationStatus(a), getBoardingLocationStatus(b)],
      }[sort.key];
      return String(values?.[0] || '').localeCompare(String(values?.[1] || ''), 'pt-BR', {
        numeric: true,
        sensitivity: 'base',
      }) * direction;
    });
  }, [filteredEmployees, sort]);

  const totalPages = Math.max(1, Math.ceil(sortedEmployees.length / PAGE_SIZE));
  const pageEmployees = sortedEmployees.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const eligibleCount = employees.length;
  const addressedCount = employees.filter((employee) => getBoardingAddress(employee)).length;
  const locatedCount = employees.filter((employee) => {
    const itinerary = employee.itinerario;
    return hasValidCoordinates(itinerary?.latitude, itinerary?.longitude);
  }).length;
  const pendingAddressCount = employees.filter((employee) => {
    const status = getBoardingLocationStatus(employee);
    return status === 'Pendente' || status === 'Sem endereço';
  }).length;
  const assignedCount = employees.filter((employee) => employee.itinerario?.linha_id).length;
  const unassignedCount = eligibleCount - assignedCount;
  const selectedEmployee = employees.find((employee) => employee.id === selectedEmployeeId);
  const planningPassengerCount = planningRoutes?.reduce((total, route) => total + route.stops.length, 0) || 0;
  const planningDistanceKm = planningRoutes?.reduce((total, route) => total + route.estimatedDistanceKm, 0) || 0;
  const planningRouteGroups = useMemo(() => {
    const groups = new Map();
    planningRoutes?.forEach((route) => {
      if (!groups.has(route.shift)) groups.set(route.shift, []);
      groups.get(route.shift).push(route);
    });
    return [...groups].map(([shift, routes]) => ({
      shift,
      routes,
      passengerCount: routes.reduce((total, route) => total + route.stops.length, 0),
    }));
  }, [planningRoutes]);

  const createPlanningRoutes = () => {
    setPlanningRoutes(generatePlanningRoutes(
      employees.map((employee) => employee.turno?.codigo || 'Sem turno'),
    ));
    setExpandedPlanningRoute(null);
    setShowAllPlanningStops(false);
  };

  const togglePlanningRoute = (routeId) => {
    setExpandedPlanningRoute((current) => current === routeId ? null : routeId);
    setShowAllPlanningStops(false);
  };

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  const distinctOptions = (items, getId, getLabel) => {
    const values = new Map();
    items.forEach((item) => {
      const id = getId(item);
      const label = getLabel(item);
      if (id != null && label) values.set(String(id), label);
    });
    return [...values].map(([value, label]) => ({ value, label }));
  };
  const shiftOptions = distinctOptions(employees, (item) => item.turno?.id, (item) => item.turno?.codigo);
  const departmentOptions = distinctOptions(employees, (item) => item.departamento?.id, (item) => item.departamento?.nome);
  const costCenterOptions = distinctOptions(employees, (item) => item.centro_custo_rel?.id, (item) => item.centro_custo_rel?.codigo);
  const lineOptions = lines.map((item) => ({ value: String(item.id), label: `Linha ${item.numero}` }));

  const updateSort = (key) => {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }));
    setPage(1);
  };
  const updateFilter = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const statCards = [
    { label: 'Colaboradores elegíveis', value: eligibleCount, borderClass: 'border-l-blue-500' },
    { label: 'Com endereço de embarque', value: addressedCount, borderClass: 'border-l-green-500' },
    { label: 'Localização pendente', value: pendingAddressCount, borderClass: 'border-l-amber-500' },
    { label: 'Com linha atual', value: assignedCount, borderClass: 'border-l-indigo-500' },
    { label: 'Sem linha atual', value: unassignedCount, borderClass: 'border-l-slate-500' },
    { label: 'Com coordenadas', value: locatedCount, borderClass: 'border-l-purple-500' },
  ];

  return (
    <div>
      <PageHeader
        title="Central de Planejamento Logístico"
        subtitle="Visão operacional dos colaboradores ativos que utilizam o fretado"
      />

      {error && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>Não foi possível carregar os dados do planejamento: {error}</span>
          <button onClick={reload} className="font-medium underline">Tentar novamente</button>
        </div>
      )}

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((card) => (
          <div key={card.label} className={`rounded-lg border border-l-4 bg-white p-4 ${card.borderClass}`}>
            <p className="text-sm text-gray-500">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">{loading ? '—' : card.value}</p>
          </div>
        ))}
      </div>

      <section className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-4">
        <div className="flex items-start gap-3">
          <Route className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-700" />
          <div>
            <h2 className="font-semibold text-amber-900">Simulação de rotas (modo de estudo)</h2>
            <p className="mt-1 text-sm text-amber-800">
              Esta prévia usa registros técnicos de passageiros e endereços de referência. Considera apenas a quantidade de colaboradores e
              seus turnos; não altera as linhas reais e não serve como rota de viagem.
            </p>
            <button
              type="button"
              onClick={createPlanningRoutes}
              disabled={loading || eligibleCount === 0}
              className="mt-3 rounded-md bg-amber-200 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {planningRoutes ? 'Atualizar cenário técnico' : 'Calcular linhas de referência'}
            </button>
            <details className="mt-3 text-xs text-amber-900">
              <summary className="cursor-pointer font-medium">Como esta simulação funciona?</summary>
              <p className="mt-2 max-w-3xl leading-relaxed">
                O destino de referência é {PLANNING_DESTINATION.name} (
                <a
                  href="https://www.openstreetmap.org/way/48448685"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  OpenStreetMap
                </a>
                ). Para este cenário técnico, cada linha aceita até {PLANNING_VEHICLE_CAPACITY} registros de referência. Distância e duração
                são aproximações feitas com coordenadas de referência; não usam ruas, trânsito ou um serviço de navegação.
                Para planejar viagens reais, ainda é necessário confirmar o destino da empresa, as coordenadas de embarque
                e configurar um provedor de mapas e rotas.
              </p>
            </details>
          </div>
        </div>
      </section>

      {planningRoutes && (
        <section className="mb-5 rounded-lg border border-violet-200 bg-white p-4 sm:p-5">
          <div className="mb-4">
            <span className="inline-flex rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-800">
              CENÁRIO TÉCNICO
            </span>
            <h2 className="mt-2 text-lg font-semibold text-gray-900">Resumo da simulação</h2>
            <p className="mt-1 text-sm text-gray-600">
              Os valores abaixo são estimativas técnicas, não previsões operacionais confirmadas.
            </p>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="text-sm text-gray-600">Passageiros de referência</p>
              <p className="mt-1 text-2xl font-semibold text-gray-900">{planningPassengerCount}</p>
            </div>
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="text-sm text-gray-600">Linhas calculadas</p>
              <p className="mt-1 text-2xl font-semibold text-gray-900">{planningRoutes.length}</p>
            </div>
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="text-sm text-gray-600">Distância estimada total</p>
              <p className="mt-1 text-2xl font-semibold text-gray-900">{planningDistanceKm.toFixed(1)} km</p>
            </div>
          </div>

          <div className="space-y-6">
            {planningRouteGroups.map((group) => (
              <section key={group.shift} aria-label={`Linhas do turno ${group.shift}`}>
                <div className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b border-gray-200 pb-2">
                  <h3 className="font-semibold text-gray-900">Turno {group.shift}</h3>
                  <span className="text-sm text-gray-500">
                    {group.routes.length} {group.routes.length === 1 ? 'linha' : 'linhas'} · {group.passengerCount}{' '}
                    {group.passengerCount === 1 ? 'passageiro de referência' : 'passageiros de referência'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {group.routes.map((route) => {
                    const isExpanded = expandedPlanningRoute === route.id;
                    const visibleStops = showAllPlanningStops ? route.stops : route.stops.slice(0, 6);
                    const occupancyPercent = Math.min((route.stops.length / route.capacity) * 100, 100);

                    return (
                      <article key={route.id} className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h4 className="font-semibold text-gray-900">{route.name}</h4>
                            <p className="mt-0.5 text-xs text-gray-500">Turno {route.shift}</p>
                          </div>
                          <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600">
                            {route.neighborhoods.length} {route.neighborhoods.length === 1 ? 'setor de referência' : 'setores de referência'}
                          </span>
                        </div>

                        <div className="mt-4">
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="text-gray-600">Ocupação simulada</span>
                            <span className="font-medium text-gray-900">
                              {route.stops.length} de {route.capacity} lugares
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-label={`Ocupação estimada da ${route.name}`}
                            aria-valuemin={0}
                            aria-valuemax={route.capacity}
                            aria-valuenow={route.stops.length}
                            className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200"
                          >
                            <div
                              className="h-full rounded-full bg-violet-500"
                              style={{ width: `${occupancyPercent}%` }}
                            />
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3">
                          <div className="rounded-md bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Distância estimada</p>
                            <p className="mt-1 font-semibold text-gray-900">{route.estimatedDistanceKm.toFixed(1)} km</p>
                          </div>
                          <div className="rounded-md bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Duração estimada</p>
                            <p className="mt-1 font-semibold text-gray-900">{route.estimatedDurationMinutes} min</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => togglePlanningRoute(route.id)}
                          aria-expanded={isExpanded}
                          className="mt-4 flex w-full items-center justify-between rounded-md border border-violet-200 px-3 py-2 text-left text-sm font-medium text-violet-800 hover:bg-violet-50"
                        >
                          <span>{isExpanded ? 'Ocultar detalhes' : 'Ver setores e paradas'}</span>
                          {isExpanded
                            ? <ChevronUp className="h-4 w-4" aria-hidden="true" />
                            : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                        </button>

                        {isExpanded && (
                          <div className="mt-4 border-t border-gray-100 pt-4">
                            <h5 className="text-sm font-medium text-gray-800">Setores de referência</h5>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {route.neighborhoods.map((neighborhood) => (
                                <span key={neighborhood} className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-700">
                                  {neighborhood}
                                </span>
                              ))}
                            </div>

                            <h5 className="mt-4 text-sm font-medium text-gray-800">Sequência calculada de paradas</h5>
                            <ol className="mt-2 max-h-64 divide-y divide-gray-100 overflow-y-auto rounded-md border border-gray-200 bg-gray-50 px-3">
                              {visibleStops.map((stop) => (
                                <li key={stop.id} className="flex items-start gap-3 py-2 text-sm">
                                  <span className="w-8 flex-shrink-0 text-xs font-semibold text-violet-700">
                                    {stop.sequence}.
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block text-gray-800">{stop.name}</span>
                                    <span className="block text-xs text-gray-500">{stop.neighborhood}</span>
                                  </span>
                                </li>
                              ))}
                            </ol>
                            {route.stops.length > 6 && (
                              <button
                                type="button"
                                onClick={() => setShowAllPlanningStops((visible) => !visible)}
                                className="mt-2 text-sm font-medium text-violet-800 hover:underline"
                              >
                                {showAllPlanningStops
                                  ? 'Mostrar menos paradas'
                                  : `Ver todas as ${route.stops.length} paradas`}
                              </button>
                            )}
                            <p className="mt-3 text-xs leading-relaxed text-gray-500">
                              Esta sequência usa dados de referência e não representa um trajeto viário confirmado.
                            </p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </section>
      )}

      <section className="mb-5 rounded-lg border border-gray-200 bg-white p-4">
        <div className="mb-3 flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-gray-800">Filtros operacionais</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(event) => updateFilter(setSearch)(event.target.value)}
              placeholder="Nome, matrícula ou endereço"
              className="w-full rounded-md border border-gray-300 py-2 pl-9 pr-3 text-sm"
            />
          </label>
          <select value={turno} onChange={(event) => updateFilter(setTurno)(event.target.value)} className="rounded-md border border-gray-300 px-3 py-2 text-sm">
            <option value="">Todos os turnos</option>
            {shiftOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <select value={departamento} onChange={(event) => updateFilter(setDepartamento)(event.target.value)} className="rounded-md border border-gray-300 px-3 py-2 text-sm">
            <option value="">Todos os departamentos</option>
            {departmentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <select value={centroCusto} onChange={(event) => updateFilter(setCentroCusto)(event.target.value)} className="rounded-md border border-gray-300 px-3 py-2 text-sm">
            <option value="">Todos os centros de custo</option>
            {costCenterOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <input
            value={bairro}
            onChange={(event) => updateFilter(setBairro)(event.target.value)}
            placeholder="Filtrar por bairro"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
          <select value={linha} onChange={(event) => updateFilter(setLinha)(event.target.value)} className="rounded-md border border-gray-300 px-3 py-2 text-sm">
            <option value="">Todas as linhas</option>
            {lineOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <select value={locationStatus} onChange={(event) => updateFilter(setLocationStatus)(event.target.value)} className="rounded-md border border-gray-300 px-3 py-2 text-sm">
            <option value="">Todos os status de localização</option>
            <option value="Geocodificado">Geocodificado</option>
            <option value="Coordenadas manuais">Coordenadas manuais</option>
            <option value="Pendente">Pendente</option>
            <option value="Sem endereço">Sem endereço</option>
          </select>
        </div>
      </section>

      <section className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-gray-200 bg-white p-4 lg:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <MapPin className="h-5 w-5 text-blue-600" />
            <h2 className="font-semibold text-gray-800">
              {planningRoutes ? 'Mapa do cenário técnico' : 'Mapa operacional'}
            </h2>
          </div>
          {planningRoutes ? (
            <div>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-gray-800">
                    {planningPassengerCount} pontos de referência — um por passageiro do cenário técnico
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-gray-500">
                    Arraste para mover o mapa e use o zoom para explorar. Os pontos são registros técnicos de referência.
                    Nenhum endereço residencial real é enviado ao mapa.
                  </p>
                </div>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                  ESTUDO
                </span>
              </div>
              <Suspense fallback={<div className="flex h-80 items-center justify-center rounded-lg bg-gray-100 text-sm text-gray-500 sm:h-96">Carregando mapa de estudo...</div>}>
                <PlanningMap routes={planningRoutes} destination={PLANNING_DESTINATION} />
              </Suspense>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-600">
                {planningRouteGroups.map((group) => (
                  <span key={group.shift} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: getPlanningShiftColor(group.shift) }}
                    />
                    Turno {group.shift}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-amber-900 bg-amber-500" />
                  Destino operacional
                </span>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                Mapa-base: © OpenStreetMap contributors. Os marcadores de referência são desenhados somente nesta tela.
              </p>
            </div>
          ) : (
            <div className="flex min-h-48 items-center justify-center rounded-md border border-dashed border-gray-300 bg-gray-50 p-6 text-center">
              {selectedEmployee ? (
                <div>
                  <p className="font-medium text-gray-800">{selectedEmployee.nome}</p>
                  <p className="mt-1 text-sm text-gray-600">{getBoardingAddress(selectedEmployee) || 'Endereço não informado'}</p>
                  {getBoardingAddress(selectedEmployee) && (
                    <a
                      href={addressMapUrl(selectedEmployee)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-sm text-blue-700 hover:underline"
                    >
                      Abrir no Google Maps <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              ) : (
                <div className="max-w-lg">
                  <p className="font-medium text-gray-700">Selecione um endereço na tabela para visualizá-lo.</p>
                  <p className="mt-1 text-sm text-gray-500">
                    No cenário técnico, o mapa mostra pontos de referência. Para operação real, configure coordenadas validadas e um provedor de mapas.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="font-semibold text-gray-800">Estado dos dados</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-gray-500">Endereços sem coordenadas</dt><dd className="font-medium">{pendingAddressCount}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-gray-500">Linhas cadastradas</dt><dd className="font-medium">{lines.length}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-gray-500">Destino de produção</dt><dd className="font-medium">Não configurado</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-gray-500">Cálculo viário real</dt><dd className="font-medium">Indisponível</dd></div>
          </dl>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
          <h2 className="font-semibold text-gray-800">Colaboradores elegíveis</h2>
          <span className="text-sm text-gray-500">{filteredEmployees.length} resultados</span>
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-gray-500">Carregando dados...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {[
                    ['matricula', 'Matrícula'],
                    ['nome', 'Colaborador'],
                    ['bairro', 'Bairro'],
                    ['endereco', 'Endereço de embarque'],
                    ['linha', 'Linha'],
                    ['distancia', 'Distância'],
                    ['tempo', 'Tempo'],
                    ['status', 'Localização'],
                  ].map(([key, label]) => (
                    <th key={key} className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                      <button
                        onClick={() => key !== 'distancia' && key !== 'tempo' && updateSort(key)}
                        disabled={key === 'distancia' || key === 'tempo'}
                        className="disabled:cursor-default"
                      >
                        {label}{sort.key === key ? (sort.direction === 'asc' ? ' ▲' : ' ▼') : ''}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pageEmployees.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-gray-500">Nenhum colaborador encontrado para os filtros selecionados.</td></tr>
                ) : pageEmployees.map((employee) => {
                  const status = getBoardingLocationStatus(employee);
                  const neighborhood = getNeighborhood(employee) || '—';
                  return (
                    <tr key={employee.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">{employee.matricula || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-800">{employee.nome}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">{neighborhood}</td>
                      <td className="max-w-xs px-4 py-3 text-sm">
                        <button
                          onClick={() => setSelectedEmployeeId(employee.id)}
                          className="text-left text-blue-700 hover:underline"
                        >
                          {getBoardingAddress(employee) || 'Endereço não informado'}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">{employee.itinerario?.linha?.numero ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">—</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">—</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        <span className={`rounded-full px-2 py-1 text-xs ${
                          status === 'Geocodificado' ? 'bg-green-100 text-green-800'
                            : status === 'Coordenadas manuais' ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}>{status}</span>
                        {status === 'Geocodificado' && employee.itinerario?.geocodificado_em && (
                          <span className="ml-2 text-xs text-gray-500">
                            {formatDate(employee.itinerario.geocodificado_em)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-sm">
            <span className="text-gray-500">Página {page} de {totalPages}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1} className="rounded border px-3 py-1 disabled:opacity-40">Anterior</button>
              <button onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages} className="rounded border px-3 py-1 disabled:opacity-40">Próxima</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
