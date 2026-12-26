const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const apiUrl = (path) => `${API_BASE}${path}`;

function getAuthToken() {
  return localStorage.getItem('auth_token');
}

function buildHeaders(withJson = true) {
  const headers = {};
  if (withJson) headers['Content-Type'] = 'application/json';
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchJSON(url, options = {}) {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: buildHeaders(true),
    ...options,
  });
  if (res.status === 401) {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
    throw new Error('Não autenticado');
  }
  if (!res.ok) {
    let errorText = `HTTP ${res.status}`;
    try {
      const errorBody = await res.json();
      if (errorBody.detail) {
        errorText = typeof errorBody.detail === 'string' ? errorBody.detail : JSON.stringify(errorBody.detail);
      } else if (errorBody.message) {
        errorText = errorBody.message;
      }
    } catch (err) {
      // ignore parse error
    }
    throw new Error(errorText);
  }
  if (res.status === 204) return null;
  return res.json();
}

async function downloadFile(url, filename) {
  const res = await fetch(url, { headers: buildHeaders(false) });
  if (res.status === 401) {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
    throw new Error('Não autenticado');
  }
  if (!res.ok) {
    let errorText = `HTTP ${res.status}`;
    try {
      const errorBody = await res.json();
      if (errorBody.detail) {
        errorText = typeof errorBody.detail === 'string' ? errorBody.detail : JSON.stringify(errorBody.detail);
      }
    } catch (err) {
      // Keep the HTTP status if the response is not JSON.
    }
    throw new Error(errorText);
  }

  const objectUrl = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

export const api = {
  // Auth
  login: (username, password) =>
    fetchJSON('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  me: () => fetchJSON('/auth/me'),
  getUsers: () => fetchJSON('/auth/users'),
  createUser: (data) => fetchJSON('/auth/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id, data) => fetchJSON(`/auth/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (id) => fetchJSON(`/auth/users/${id}`, { method: 'DELETE' }),

  // Dashboard
  getStats: () => fetchJSON('/dashboard/stats'),
  getPendencias: () => fetchJSON('/dashboard/pendencias'),

  // Colaboradores
  getColaboradores: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchJSON(`/colaboradores?${qs}`);
  },
  getColaborador: (id) => fetchJSON(`/colaboradores/${id}`),
  createColaborador: (data) => fetchJSON('/colaboradores', { method: 'POST', body: JSON.stringify(data) }),
  updateColaborador: (id, data) => fetchJSON(`/colaboradores/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteColaborador: (id) => fetchJSON(`/colaboradores/${id}`, { method: 'DELETE' }),

  // Trocas de Endereço
  getTrocasEndereco: (status, search) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString();
    return fetchJSON(`/trocas-endereco${qs ? `?${qs}` : ''}`);
  },
  createTrocaEndereco: (data) => fetchJSON('/trocas-endereco', { method: 'POST', body: JSON.stringify(data) }),
  updateTrocaEndereco: (id, data) => fetchJSON(`/trocas-endereco/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTrocaEndereco: (id) => fetchJSON(`/trocas-endereco/${id}`, { method: 'DELETE' }),
  updateTrocaEnderecoStatus: (id, status) =>
    fetchJSON(`/trocas-endereco/${id}/status?status=${status}`, { method: 'PATCH' }),

  // Trocas de Turno
  getTrocasTurno: (status, search) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString();
    return fetchJSON(`/trocas-turno${qs ? `?${qs}` : ''}`);
  },
  createTrocaTurno: (data) => fetchJSON('/trocas-turno', { method: 'POST', body: JSON.stringify(data) }),
  updateTrocaTurno: (id, data) => fetchJSON(`/trocas-turno/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTrocaTurno: (id) => fetchJSON(`/trocas-turno/${id}`, { method: 'DELETE' }),
  updateTrocaTurnoStatus: (id, status) =>
    fetchJSON(`/trocas-turno/${id}/status?status=${status}`, { method: 'PATCH' }),

  // Inclusões
  getInclusoes: (status, search) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString();
    return fetchJSON(`/inclusoes${qs ? `?${qs}` : ''}`);
  },
  createInclusao: (data) => fetchJSON('/inclusoes', { method: 'POST', body: JSON.stringify(data) }),
  updateInclusao: (id, data) => fetchJSON(`/inclusoes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteInclusao: (id) => fetchJSON(`/inclusoes/${id}`, { method: 'DELETE' }),
  updateInclusaoStatus: (id, status) =>
    fetchJSON(`/inclusoes/${id}/status?status=${status}`, { method: 'PATCH' }),

  // Exclusões
  getExclusoes: (status, search) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString();
    return fetchJSON(`/exclusoes${qs ? `?${qs}` : ''}`);
  },
  createExclusao: (data) => fetchJSON('/exclusoes', { method: 'POST', body: JSON.stringify(data) }),
  updateExclusao: (id, data) => fetchJSON(`/exclusoes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteExclusao: (id) => fetchJSON(`/exclusoes/${id}`, { method: 'DELETE' }),
  updateExclusaoStatus: (id, status) =>
    fetchJSON(`/exclusoes/${id}/status?status=${status}`, { method: 'PATCH' }),

  // Desligados
  getDesligados: (status, search) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString();
    return fetchJSON(`/desligados${qs ? `?${qs}` : ''}`);
  },
  updateDesligadoStatus: (id, status) =>
    fetchJSON(`/desligados/${id}/status?status=${status}`, { method: 'PATCH' }),
  createDesligado: (data) => fetchJSON('/desligados', { method: 'POST', body: JSON.stringify(data) }),
  updateDesligado: (id, data) => fetchJSON(`/desligados/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteDesligado: (id) => fetchJSON(`/desligados/${id}`, { method: 'DELETE' }),

  // Cancelamentos
  getCancelamentos: (status, search) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString();
    return fetchJSON(`/cancelamentos-fretado${qs ? `?${qs}` : ''}`);
  },
  createCancelamento: (data) => fetchJSON('/cancelamentos-fretado', { method: 'POST', body: JSON.stringify(data) }),
  updateCancelamento: (id, data) => fetchJSON(`/cancelamentos-fretado/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateCancelamentoStatus: (id, status) =>
    fetchJSON(`/cancelamentos-fretado/${id}/status?status=${status}`, { method: 'PATCH' }),
  deleteCancelamento: (id) => fetchJSON(`/cancelamentos-fretado/${id}`, { method: 'DELETE' }),

  // Centros de Custo
  getCentrosCusto: () => fetchJSON('/centros-custo'),
  createCentroCusto: (codigo) => fetchJSON('/centros-custo', { method: 'POST', body: JSON.stringify({ codigo }) }),
  updateCentroCusto: (id, codigo) => fetchJSON(`/centros-custo/${id}`, { method: 'PUT', body: JSON.stringify({ codigo }) }),
  deleteCentroCusto: (id) => fetchJSON(`/centros-custo/${id}`, { method: 'DELETE' }),

  // Departamentos
  getDepartamentos: () => fetchJSON('/departamentos'),
  createDepartamento: (nome) => fetchJSON('/departamentos', { method: 'POST', body: JSON.stringify({ nome }) }),
  updateDepartamento: (id, nome) => fetchJSON(`/departamentos/${id}`, { method: 'PUT', body: JSON.stringify({ nome }) }),
  deleteDepartamento: (id) => fetchJSON(`/departamentos/${id}`, { method: 'DELETE' }),

  // Turnos
  getTurnos: () => fetchJSON('/turnos'),
  createTurno: (codigo, descricao) => fetchJSON('/turnos', { method: 'POST', body: JSON.stringify({ codigo, descricao }) }),
  updateTurno: (id, codigo, descricao) => fetchJSON(`/turnos/${id}`, { method: 'PUT', body: JSON.stringify({ codigo, descricao }) }),
  deleteTurno: (id) => fetchJSON(`/turnos/${id}`, { method: 'DELETE' }),

  // Linhas
  getLinhas: () => fetchJSON('/linhas'),
  createLinha: (numero, descricao, tipo, capacidade) => fetchJSON('/linhas', { method: 'POST', body: JSON.stringify({ numero, descricao, tipo, capacidade }) }),
  updateLinha: (id, numero, descricao, tipo, capacidade) => fetchJSON(`/linhas/${id}`, { method: 'PUT', body: JSON.stringify({ numero, descricao, tipo, capacidade }) }),
  deleteLinha: (id) => fetchJSON(`/linhas/${id}`, { method: 'DELETE' }),
  getLinhasOcupacao: () => fetchJSON('/linhas/ocupacao'),
  getLinhaColaboradores: (linhaId) => fetchJSON(`/linhas/${linhaId}/colaboradores`),

  // Data Management / Configurações
  getDataTables: () => fetchJSON('/data/tables'),
  getDataSheets: () => fetchJSON('/data/sheets'),
  getDatabaseCapabilities: () => fetchJSON('/data/database/capabilities'),
  getDatabaseBackups: () => fetchJSON('/data/database/backups'),
  createDatabaseBackup: () => fetchJSON('/data/database/backup', { method: 'POST' }),
  downloadFile,
  downloadDatabaseBackup: (filename) => apiUrl(`/data/database/backup/download/${encodeURIComponent(filename)}`),
  restoreDatabaseBackup: async (file) => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(apiUrl('/data/database/restore'), {
      method: 'POST',
      headers: buildHeaders(false),
      body: form,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // Export formato original (model.xlsx)
  exportModelXlsx: () => apiUrl('/data/export/model-xlsx'),
  exportModelCsv: () => apiUrl('/data/export/model-csv'),
  exportModelCsvSheet: (sheet) => apiUrl(`/data/export/model-csv/${encodeURIComponent(sheet)}`),

  // Import formato original (model.xlsx)
  importModelXlsx: async (file, clearBefore = true) => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(apiUrl(`/data/import/model-xlsx?clear_before=${clearBefore}`), {
      method: 'POST',
      headers: buildHeaders(false),
      body: form,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  importModelCsv: async (file, clearBefore = true) => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(apiUrl(`/data/import/model-csv?clear_before=${clearBefore}`), {
      method: 'POST',
      headers: buildHeaders(false),
      body: form,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // Legacy per-table
  exportCsv: (table) => apiUrl(`/data/export/csv/${table}`),
  exportXlsx: (table) => apiUrl(`/data/export/xlsx/${table}`),
  clearTable: (table) => fetchJSON(`/data/clear/${table}`, { method: 'DELETE' }),
  clearAllTables: () => fetchJSON('/data/clear-all', { method: 'DELETE' }),

  // Colaborador - Chamados
  getColaboradorChamados: () => fetchJSON('/colaborador/chamados'),
  createColaboradorChamado: (data) => fetchJSON('/colaborador/chamados', { method: 'POST', body: JSON.stringify(data) }),

  // Auditoria
  getAuditoria: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchJSON(`/auditoria${qs ? `?${qs}` : ''}`);
  },

  // Gestão - Relatórios
  getRelatorioGestor: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchJSON(`/relatorios/gestor${qs ? `?${qs}` : ''}`);
  },
};
