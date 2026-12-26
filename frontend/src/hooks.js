import { useState, useEffect, useCallback, useRef } from 'react';

export function usePolling(fetchFn, intervalMs = 30000) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const fetchFnRef = useRef(fetchFn);

  useEffect(() => {
    fetchFnRef.current = fetchFn;
  }, [fetchFn]);

  const load = useCallback(async () => {
    if (inFlightRef.current) return;

    const requestId = ++requestIdRef.current;
    inFlightRef.current = true;
    setLoading(true);
    try {
      const result = await fetchFnRef.current();
      if (requestId !== requestIdRef.current) return;
      setData(result);
      setError(null);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err.message);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
      inFlightRef.current = false;
    }
  }, [fetchFn]);

  useEffect(() => {
    const canCheckVisibility = typeof document !== 'undefined';
    const loadWhenVisible = () => {
      if (!canCheckVisibility || document.visibilityState !== 'hidden') load();
    };
    const handleVisibilityChange = () => {
      if (!canCheckVisibility || document.visibilityState !== 'hidden') load();
    };

    loadWhenVisible();
    if (canCheckVisibility) {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    const timer = Number.isFinite(intervalMs) && intervalMs > 0
      ? window.setInterval(() => {
          if (!canCheckVisibility || document.visibilityState !== 'hidden') load();
        }, intervalMs)
      : null;

    return () => {
      if (timer !== null) window.clearInterval(timer);
      if (canCheckVisibility) {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [load, intervalMs]);

  return { data, loading, error, reload: load };
}

export function parseDateTime(value) {
  if (!value) return null;
  const stringValue = String(value);

  if (/^\d{4}-\d{2}-\d{2}$/.test(stringValue)) {
    return new Date(`${stringValue}T12:00:00Z`);
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/.test(stringValue)) {
    if (/[zZ]$/.test(stringValue) || /[+-]\d{2}:\d{2}$/.test(stringValue)) {
      return new Date(stringValue);
    }
    return new Date(`${stringValue}Z`);
  }

  return new Date(stringValue);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = parseDateTime(dateStr);
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = parseDateTime(dateStr);
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function formatTime(timeStr) {
  if (!timeStr) return '—';
  return timeStr.slice(0, 5);
}

export function isOverdue(dateStr) {
  if (!dateStr) return false;
  const d = parseDateTime(dateStr);
  return !!d && d < new Date();
}
