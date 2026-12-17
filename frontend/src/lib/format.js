export const formatoMoneda = (n) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n ?? 0);

export const formatoFecha = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

/** Fecha local de hoy como AAAA-MM-DD (sin desfase por zona horaria). */
export const hoyISO = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const ROLES_ETIQUETA = {
  admin: 'Administrador',
  recepcion: 'Recepción',
  docente: 'Docente',
  directivo: 'Directivo',
};
