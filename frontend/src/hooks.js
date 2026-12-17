import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

/** Carga un recurso GET y permite recargarlo. path = null evita la petición. */
export function useFetch(path) {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(Boolean(path));
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    if (!path) return;
    setCargando(true);
    try {
      setData(await api.get(path));
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [path]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return { data, cargando, error, recargar: cargar };
}
