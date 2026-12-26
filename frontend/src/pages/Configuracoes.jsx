import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { Download, Upload, Trash2, FileSpreadsheet, FileText, AlertTriangle, Check, Database, RefreshCw, HardDriveDownload, HardDriveUpload } from 'lucide-react';

const TABLE_LABELS = {
  colaboradores: 'Colaboradores',
  departamentos: 'Departamentos',
  turnos: 'Turnos',
  linhas: 'Linhas',
  itinerarios: 'Itinerários',
  trocas_endereco: 'Trocas de Endereço',
  trocas_turno: 'Trocas de Turno',
  inclusoes: 'Inclusões',
  exclusoes: 'Exclusões',
  desligados: 'Desligados',
  cancelamentos_fretado: 'Cancelamentos Fretado',
};

export default function Configuracoes() {
  const [tables, setTables] = useState([]);
  const [sheets, setSheets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [confirmClear, setConfirmClear] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [backups, setBackups] = useState([]);
  const [fileBackupsSupported, setFileBackupsSupported] = useState(null);
  const [backuping, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreFile, setRestoreFile] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [t, s, capabilities, b] = await Promise.all([
        api.getDataTables(),
        api.getDataSheets(),
        api.getDatabaseCapabilities(),
        api.getDatabaseBackups(),
      ]);
      setTables(t);
      setSheets(s);
      setFileBackupsSupported(capabilities.file_backup_supported);
      setBackups(b.backups || []);
    } catch (e) {
      console.error(e);
      setMessage({ type: 'error', text: e.message || 'Erro ao carregar as configurações de dados.' });
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const showMsg = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 6000);
  };

  const handleDownload = async (url, filename) => {
    try {
      await api.downloadFile(url, filename);
    } catch (e) {
      showMsg('error', e.message || 'Erro ao baixar arquivo.');
    }
  };

  const handleClearTable = async (name) => {
    try {
      const result = await api.clearTable(name);
      showMsg('success', `${TABLE_LABELS[name]}: ${result.deleted} registros removidos.`);
      setConfirmClear(null);
      loadData();
    } catch (e) { showMsg('error', 'Erro ao limpar tabela.'); }
  };

  const handleClearAll = async () => {
    try {
      const result = await api.clearAllTables();
      showMsg('success', `Todos os dados removidos: ${result.total} registros no total.`);
      setConfirmClearAll(false);
      loadData();
    } catch (e) { showMsg('error', 'Erro ao limpar dados.'); }
  };

  const handleBackupDb = async () => {
    setBackingUp(true);
    try {
      const result = await api.createDatabaseBackup();
      showMsg('success', `Backup criado: ${result.filename}`);
      await loadData();
    } catch (e) {
      showMsg('error', 'Erro ao criar backup do banco.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreDb = async () => {
    if (!restoreFile) {
      showMsg('error', 'Selecione um arquivo .db para restaurar.');
      return;
    }
    setRestoring(true);
    try {
      const result = await api.restoreDatabaseBackup(restoreFile);
      showMsg('success', `Banco restaurado com sucesso. Backup anterior: ${result.backup_created}`);
      setRestoreFile(null);
      await loadData();
    } catch (e) {
      showMsg('error', 'Erro ao restaurar o banco.');
    } finally {
      setRestoring(false);
    }
  };

  const totalRecords = tables.reduce((s, t) => s + t.count, 0);
  const totalSheetRows = sheets.reduce((s, sh) => s + sh.count, 0);

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Database className="w-7 h-7 text-blue-600" />
            Configurações
          </h1>
          <p className="text-sm text-gray-500 mt-1">Exportar, importar e gerenciar dados do sistema</p>
        </div>
        <button onClick={loadData} className="flex items-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
          <RefreshCw className="w-4 h-4" /> Atualizar
        </button>
      </div>

      {/* Message */}
      {message && (
        <div className={`mb-4 p-3 rounded-lg text-sm flex items-center gap-2 ${
          message.type === 'success' ? 'bg-green-50 border border-green-200 text-green-700' :
          'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {message.type === 'success' ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {message.text}
        </div>
      )}

      {/* EXPORT/IMPORT - Formato Original model.xlsx */}
      <div className="bg-white rounded-xl border border-blue-200 p-5 mb-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-800 mb-1 flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-blue-600" />
          Formato Original (model.xlsx)
        </h2>
        <p className="text-sm text-gray-500 mb-4">
          Exporta e importa dados no formato idêntico ao Excel original — mesmas abas, colunas e layout.
          {totalSheetRows > 0 && <span className="ml-1 font-medium text-blue-600">({totalSheetRows} registros em {sheets.length} abas)</span>}
        </p>

        {/* Sheets summary */}
        {sheets.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {sheets.map(sh => (
              <span key={sh.name} className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                {sh.label} <span className="font-semibold">{sh.count}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          {/* Export */}
          <button onClick={() => handleDownload(api.exportModelXlsx(), 'model.xlsx')}
            className="flex items-center gap-2 px-4 py-2.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium">
            <Download className="w-4 h-4" /> Exportar model.xlsx
          </button>
          <button onClick={() => handleDownload(api.exportModelCsv(), 'model.csv')}
            className="flex items-center gap-2 px-4 py-2.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium">
            <Download className="w-4 h-4" /> Exportar model.csv
          </button>

          {/* Import */}
          <button onClick={() => setImportModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 text-sm bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors font-medium">
            <Upload className="w-4 h-4" /> Importar Planilha
          </button>
        </div>
      </div>

      {/* Database backup/restore section */}
      {fileBackupsSupported === true ? (
        <div className="bg-white rounded-xl border border-violet-200 p-5 mb-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-800 mb-1 flex items-center gap-2">
            <HardDriveDownload className="w-5 h-5 text-violet-600" /> Backup e Restauração do Banco
          </h2>
          <p className="text-sm text-gray-500 mb-4">Crie cópias do arquivo .db e restaure um backup a qualquer momento sem depender da planilha.</p>

          <div className="flex flex-wrap gap-3 mb-4">
            <button onClick={handleBackupDb} disabled={backuping}
              className="flex items-center gap-2 px-4 py-2.5 text-sm bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors font-medium disabled:opacity-50">
              {backuping ? <RefreshCw className="w-4 h-4 animate-spin" /> : <HardDriveDownload className="w-4 h-4" />}
              {backuping ? 'Criando backup...' : 'Criar backup .db'}
            </button>

            <label className="flex items-center gap-2 px-4 py-2.5 text-sm bg-slate-100 text-slate-700 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-200 transition-colors font-medium">
              <HardDriveUpload className="w-4 h-4" /> Restaurar .db
              <input type="file" accept=".db" className="hidden" onChange={(e) => setRestoreFile(e.target.files?.[0] || null)} />
            </label>

            <button onClick={handleRestoreDb} disabled={restoring || !restoreFile}
              className="flex items-center gap-2 px-4 py-2.5 text-sm bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors font-medium disabled:opacity-50">
              {restoring ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {restoring ? 'Restaurando...' : 'Confirmar restauração'}
            </button>
          </div>

          {backups.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-sm font-medium text-slate-700 mb-2">Backups disponíveis</div>
              <div className="space-y-2">
                {backups.map((backup) => (
                  <div key={backup.filename} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm">
                    <div>
                      <div className="font-medium text-slate-800">{backup.filename}</div>
                      <div className="text-xs text-slate-500">{backup.size} bytes • {backup.created_at}</div>
                    </div>
                    <button onClick={() => handleDownload(api.downloadDatabaseBackup(backup.filename), backup.filename)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-emerald-600 text-white rounded hover:bg-emerald-700">
                      <Download className="w-3.5 h-3.5" /> Baixar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : fileBackupsSupported === false ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 mb-6 text-sm text-blue-800">
            Este ambiente usa um banco gerenciado. Consulte o provedor do banco para criar ou restaurar backups.
        </div>
      ) : null}

      {/* Clear ALL section */}
      <div className="bg-white rounded-xl border border-red-200 p-5 mb-6 shadow-sm">
        <h2 className="text-lg font-semibold text-red-700 mb-1 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" /> Limpar Todos os Dados
        </h2>
        <p className="text-sm text-gray-500 mb-4">Remove todos os registros de todas as tabelas. Esta ação é irreversível.</p>
        {!confirmClearAll ? (
          <button onClick={() => setConfirmClearAll(true)}
            className="flex items-center gap-2 px-4 py-2.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700">
            <Trash2 className="w-4 h-4" /> Limpar Tudo
          </button>
        ) : (
          <div className="flex items-center gap-3 p-3 bg-red-50 rounded-lg border border-red-300">
            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <span className="text-sm text-red-700 font-medium">Tem certeza? Todos os {totalRecords} registros serão removidos permanentemente.</span>
            <button onClick={handleClearAll}
              className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 whitespace-nowrap">
              Sim, limpar tudo
            </button>
            <button onClick={() => setConfirmClearAll(false)}
              className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
          </div>
        )}
      </div>

      {/* Per-table section */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800">Gerenciar por Tabela</h2>
          <p className="text-xs text-gray-400 mt-0.5">Exportação individual no formato interno (para uso avançado)</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {tables.map(t => (
              <div key={t.name} className="px-5 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                    <Database className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-800">{TABLE_LABELS[t.name] || t.name}</p>
                    <p className="text-xs text-gray-400">{t.count} registros • {t.name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button onClick={() => handleDownload(api.exportXlsx(t.name), `${t.name}.xlsx`)} title="Exportar XLSX"
                    className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors">
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDownload(api.exportCsv(t.name), `${t.name}.csv`)} title="Exportar CSV"
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                    <FileText className="w-4 h-4" />
                  </button>

                  {confirmClear === t.name ? (
                    <div className="flex items-center gap-1 ml-1">
                      <button onClick={() => handleClearTable(t.name)}
                        className="px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700">Confirmar</button>
                      <button onClick={() => setConfirmClear(null)}
                        className="px-2 py-1 text-xs text-gray-600 border border-gray-300 rounded hover:bg-gray-50">Não</button>
                    </div>
                  ) : (
                    <button onClick={() => setConfirmClear(t.name)} title="Limpar tabela"
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Import Modal */}
      {importModal && (
        <ImportModelModal
          onClose={() => setImportModal(false)}
          onDone={(msg) => { setImportModal(false); loadData(); showMsg('success', msg); }}
          onError={(msg) => showMsg('error', msg)}
        />
      )}
    </div>
  );
}

function ImportModelModal({ onClose, onDone, onError }) {
  const [file, setFile] = useState(null);
  const [format, setFormat] = useState('xlsx');
  const [clearBefore, setClearBefore] = useState(true);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    try {
      const fn = format === 'xlsx' ? api.importModelXlsx : api.importModelCsv;
      const res = await fn(file, clearBefore);
      setResult(res);
      if (res.errors && res.errors.length === 0) {
        const sheetsStr = res.sheets_found ? res.sheets_found.join(', ') : '';
        setTimeout(() => onDone(`Importação concluída: ${res.total} registros em ${res.sheets_found?.length || 0} abas (${sheetsStr}).`), 1500);
      }
    } catch (e) {
      setResult({ total: 0, imported: {}, errors: ['Erro ao importar arquivo. Verifique se o formato é compatível.'] });
    } finally { setImporting(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-semibold text-gray-800 mb-1 flex items-center gap-2">
          <Upload className="w-5 h-5 text-amber-500" />
          Importar Planilha (Formato Original)
        </h3>
        <p className="text-sm text-gray-500 mb-4">
          Importe um arquivo .xlsx ou .csv no formato original do model.xlsx.
          As abas reconhecidas serão importadas automaticamente.
        </p>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Formato do Arquivo</label>
          <div className="flex gap-2">
            <button onClick={() => setFormat('xlsx')}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border transition-colors ${
                format === 'xlsx' ? 'bg-green-50 border-green-300 text-green-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}>
              <FileSpreadsheet className="w-4 h-4" /> XLSX (Excel)
            </button>
            <button onClick={() => setFormat('csv')}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border transition-colors ${
                format === 'csv' ? 'bg-blue-50 border-blue-300 text-blue-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}>
              <FileText className="w-4 h-4" /> CSV
            </button>
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Arquivo</label>
          <input type="file" accept={format === 'xlsx' ? '.xlsx' : '.csv'}
            onChange={e => setFile(e.target.files[0])}
            className="w-full text-sm text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
        </div>

        <div className="mb-4">
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" checked={clearBefore} onChange={e => setClearBefore(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
            <span>Limpar dados existentes antes de importar</span>
          </label>
          <p className="text-xs text-gray-400 mt-1 ml-6">
            {clearBefore
              ? 'Todos os dados atuais serão removidos e substituídos pelo conteúdo do arquivo.'
              : 'Os novos dados serão adicionados aos existentes (pode causar duplicatas).'}
          </p>
        </div>

        {result && (
          <div className={`mb-4 p-3 rounded-lg text-sm ${
            !result.errors || result.errors.length === 0
              ? 'bg-green-50 border border-green-200 text-green-700'
              : 'bg-amber-50 border border-amber-200 text-amber-700'
          }`}>
            <p className="font-medium">{result.total} registros importados</p>
            {result.imported && Object.keys(result.imported).length > 0 && (
              <div className="mt-1 text-xs space-y-0.5">
                {Object.entries(result.imported).map(([sheet, count]) => (
                  <span key={sheet} className="inline-block mr-3">{sheet}: {count}</span>
                ))}
              </div>
            )}
            {result.errors && result.errors.length > 0 && (
              <ul className="mt-2 text-xs space-y-0.5 max-h-32 overflow-auto">
                {result.errors.map((e, i) => <li key={i} className="text-red-600">• {e}</li>)}
              </ul>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button onClick={onClose}
            className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
            Fechar
          </button>
          <button onClick={handleImport} disabled={!file || importing}
            className="flex items-center gap-1.5 px-4 py-2 text-sm bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:opacity-50">
            {importing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {importing ? 'Importando...' : 'Importar'}
          </button>
        </div>
      </div>
    </div>
  );
}
