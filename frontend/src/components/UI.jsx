import { X, Plus, Pencil, Trash2, Inbox } from 'lucide-react';
import { useState, useMemo, useEffect, useId, useRef } from 'react';

export function Modal({ open, onClose, title, children, size = 'lg' }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = dialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [open]);

  if (!open) return null;
  const sizeClass = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
    xl: 'max-w-6xl',
  }[size] || 'max-w-4xl';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`bg-white rounded-lg shadow-xl w-full ${sizeClass} max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h3 id={titleId} className="font-semibold text-gray-900">{title}</h3>
          <button ref={closeButtonRef} type="button" aria-label={`Fechar ${title}`} onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function FormField({ label, id, children }) {
  return (
    <div className="mb-3">
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  );
}

export function FormInput({ label, value, onChange, type = 'text', placeholder, required, disabled = false }) {
  const id = useId();
  return (
    <FormField label={label} id={id}>
      <input
        id={id}
        type={type}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className={`w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
      />
    </FormField>
  );
}

export function FormSelect({ label, value, onChange, options }) {
  const id = useId();
  return (
    <FormField label={label} id={id}>
      <select
        id={id}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </FormField>
  );
}

export function FormSelectWithAdd({ label, value, onChange, options, onAdd, addPlaceholder = 'Novo valor...' }) {
  const [adding, setAdding] = useState(false);
  const [newVal, setNewVal] = useState('');
  const [addError, setAddError] = useState('');
  const selectId = useId();
  const inputId = useId();

  const handleAdd = async () => {
    const trimmed = newVal.trim();
    if (!trimmed) {
      setAddError('Informe um valor antes de adicionar.');
      return;
    }
    setAddError('');
    try {
      await onAdd(trimmed);
      setNewVal('');
      setAdding(false);
    } catch (error) {
      setAddError(error.message || `Não foi possível adicionar ${label.toLocaleLowerCase('pt-BR')}.`);
    }
  };

  return (
    <FormField label={label} id={selectId}>
      <div className="flex gap-1">
        <select
          id={selectId}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <button
          type="button"
          aria-label={`Adicionar ${label.toLocaleLowerCase('pt-BR')}`}
          onClick={() => {
            setAdding((current) => !current);
            setAddError('');
          }}
          className="px-2 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
          title={`Adicionar ${label}`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
      {adding && (
        <div className="flex gap-1 mt-1">
          <input
            id={inputId}
            type="text"
            value={newVal}
            onChange={(e) => setNewVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={addPlaceholder}
            aria-label={`Novo valor para ${label.toLocaleLowerCase('pt-BR')}`}
            className="flex-1 border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            autoFocus
          />
          <button
            type="button"
            onClick={handleAdd}
            className="px-3 py-1.5 bg-green-600 text-white rounded-md text-sm hover:bg-green-700"
          >
            OK
          </button>
          <button
            type="button"
            aria-label="Cancelar inclusão"
            onClick={() => { setAdding(false); setNewVal(''); }}
            className="px-2 py-1.5 text-gray-500 border border-gray-300 rounded-md hover:bg-gray-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {addError && <p role="alert" className="mt-1 text-sm text-red-700">{addError}</p>}
    </FormField>
  );
}

export function AddButton({ onClick, label = 'Novo' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-700 transition-colors"
    >
      <Plus className="w-4 h-4" /> {label}
    </button>
  );
}

export function ActionButtons({ onEdit, onDelete }) {
  return (
    <div className="flex gap-1">
      {onEdit && (
        <button type="button" onClick={onEdit} className="p-1 text-blue-600 hover:bg-blue-50 rounded" title="Editar" aria-label="Editar registro">
          <Pencil className="w-4 h-4" />
        </button>
      )}
      {onDelete && (
        <button type="button" onClick={onDelete} className="p-1 text-red-600 hover:bg-red-50 rounded" title="Excluir" aria-label="Excluir registro">
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function StatusBadge({ status }) {
  const colors = {
    pendente: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    processado: 'bg-green-100 text-green-800 border-green-300',
    cancelado: 'bg-red-100 text-red-800 border-red-300',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${colors[status] || 'bg-gray-100 text-gray-800'}`}>
      {status}
    </span>
  );
}

export function TipoBadge({ tipo }) {
  const config = {
    troca_endereco: { label: 'Endereço', color: 'bg-fuchsia-100 text-fuchsia-800' },
    troca_turno: { label: 'Turno', color: 'bg-sky-100 text-sky-800' },
    inclusao: { label: 'Inclusão', color: 'bg-emerald-100 text-emerald-800' },
    exclusao: { label: 'Exclusão', color: 'bg-rose-100 text-rose-800' },
    cancelamento_fretado: { label: 'Cancelamento', color: 'bg-amber-100 text-amber-800' },
    desligado: { label: 'Desligado', color: 'bg-slate-100 text-slate-800' },
    colaborador: { label: 'Colaborador', color: 'bg-cyan-100 text-cyan-800' },
  };
  const c = config[tipo] || { label: tipo, color: 'bg-gray-100 text-gray-800' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${c.color}`}>
      {c.label}
    </span>
  );
}

export function StatCard({ title, value, icon: Icon, color = 'blue', subtitle }) {
  const bgColors = {
    blue: 'bg-blue-50 border-blue-200',
    green: 'bg-green-50 border-green-200',
    yellow: 'bg-yellow-50 border-yellow-200',
    red: 'bg-red-50 border-red-200',
    purple: 'bg-purple-50 border-purple-200',
    orange: 'bg-orange-50 border-orange-200',
  };
  const iconColors = {
    blue: 'text-blue-600',
    green: 'text-green-600',
    yellow: 'text-yellow-600',
    red: 'text-red-600',
    purple: 'text-purple-600',
    orange: 'text-orange-600',
  };
  return (
    <div className={`rounded-lg border p-4 ${bgColors[color]}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600">{title}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
          {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
        </div>
        {Icon && <Icon className={`w-8 h-8 ${iconColors[color]}`} />}
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title = 'Nenhum registro encontrado.',
  description = 'Quando houver informações para exibir, elas aparecerão aqui.',
  action,
  compact = false,
}) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'py-6' : 'px-4 py-10'}`}>
      <div className={`relative flex items-center justify-center rounded-full bg-blue-50 text-blue-600 ${compact ? 'mb-2 h-10 w-10' : 'mb-4 h-14 w-14'}`}>
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-blue-100 motion-safe:animate-ping motion-reduce:animate-none"
          style={{ animationDuration: '2.8s' }}
        />
        <Icon className={`relative ${compact ? 'h-5 w-5' : 'h-6 w-6'}`} aria-hidden="true" />
      </div>
      <h3 className={`font-semibold text-gray-800 ${compact ? 'text-sm' : 'text-base'}`}>{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm leading-relaxed text-gray-500">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DataTable({
  columns,
  data,
  emptyMessage = 'Nenhum registro encontrado.',
  emptyState,
}) {
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState(null);

  const handleSort = (col) => {
    if (col.sortable === false || col.key === 'acoes') return;
    if (sortKey === col.key) {
      if (sortDir === 'asc') { setSortDir('desc'); }
      else { setSortKey(null); setSortDir(null); }
    } else {
      setSortKey(col.key);
      setSortDir('asc');
    }
  };

  const sortedData = useMemo(() => {
    if (!sortKey || !sortDir) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return data;
    return [...data].sort((a, b) => {
      let va = col.sortValue ? col.sortValue(a) : a[col.key];
      let vb = col.sortValue ? col.sortValue(b) : b[col.key];
      if (va == null) va = '';
      if (vb == null) vb = '';
      if (typeof va === 'boolean') { va = va ? 1 : 0; vb = vb ? 1 : 0; }
      if (typeof va === 'number' && typeof vb === 'number') return sortDir === 'asc' ? va - vb : vb - va;
      const cmp = String(va).localeCompare(String(vb), 'pt-BR', { numeric: true, sensitivity: 'base' });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data, sortKey, sortDir, columns]);

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col, colIdx) => {
              const isSortable = col.sortable !== false && col.key !== 'acoes';
              const isActive = sortKey === col.key;
              return (
                <th
                  key={`header-${col.key || colIdx}`}
                  onClick={() => isSortable && handleSort(col)}
                  className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider ${
                    isSortable ? 'cursor-pointer select-none hover:bg-gray-100 transition-colors' : ''
                  } ${isActive ? 'text-blue-700 bg-blue-50' : 'text-gray-500'}`}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {isSortable && (
                      <span className={`text-[10px] ${isActive ? 'text-blue-500' : 'text-gray-300'}`}>
                        {!isActive ? '↕' : sortDir === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {sortedData.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="text-gray-500">
                <EmptyState
                  compact
                  title={emptyState?.title || emptyMessage}
                  description={emptyState?.description}
                  action={emptyState?.action}
                  icon={emptyState?.icon}
                />
              </td>
            </tr>
          ) : (
            sortedData.map((row, idx) => {
              const rowKey = row.id ?? row.uuid ?? `${row.tipo || 'row'}-${idx}-${JSON.stringify(row)}`;
              return (
                <tr key={rowKey} className="hover:bg-gray-50 transition-colors">
                  {columns.map((col, colIdx) => (
                    <td key={`${rowKey}-${col.key || colIdx}`} className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}

export function FilterSelect({ label, value, onChange, options }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm text-gray-600">{label}:</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FormSelectColaborador({ label, value, onChange, colaboradores = [], isLoading = false, loadOptions }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const id = useId();

  const filtered = useMemo(() => {
    if (!search.trim()) return colaboradores;
    const q = search.toLowerCase();
    return colaboradores.filter((c) =>
      (c.matricula && c.matricula.toLowerCase().includes(q)) ||
      (c.nome && c.nome.toLowerCase().includes(q))
    );
  }, [search, colaboradores]);

  const selected = colaboradores.find((c) => c.id === Number(value));

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (!next) setSearch('');
      return next;
    });
  };

  useEffect(() => {
    if (!open || !loadOptions) return;
    if (!search.trim() && colaboradores.length > 0) return;

    const timer = window.setTimeout(() => {
      loadOptions(search.trim());
    }, 250);

    return () => window.clearTimeout(timer);
  }, [open, search, loadOptions, colaboradores.length]);

  const handleSelect = (id) => {
    onChange(String(id));
    setOpen(false);
    setSearch('');
  };

  return (
    <FormField label={label} id={id}>
      <div className="relative">
        <button
          id={id}
          type="button"
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={toggleOpen}
          className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm text-left focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white hover:bg-gray-50 transition-colors"
        >
          {selected ? `${selected.matricula} - ${selected.nome}` : 'Selecione um colaborador...'}
        </button>
        {open && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-md shadow-lg z-50">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por matrícula ou nome..."
              aria-label={`Buscar ${label.toLocaleLowerCase('pt-BR')}`}
              className="w-full border-b border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            <div className="max-h-64 overflow-y-auto">
              {isLoading ? (
                <div className="px-3 py-2 text-sm text-gray-500">Carregando...</div>
              ) : filtered.length === 0 ? (
                <div className="px-3 py-2 text-sm text-gray-500">Nenhum colaborador encontrado.</div>
              ) : (
                filtered.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelect(c.id)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 transition-colors flex justify-between items-center border-b border-gray-100 last:border-b-0"
                  >
                    <span>{c.matricula}</span>
                    <span className="text-gray-600">{c.nome}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </FormField>
  );
}
