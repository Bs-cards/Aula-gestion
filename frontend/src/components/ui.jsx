import { cloneElement, createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';

/* ---------- Avisos (toast) ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const avisar = useCallback((mensaje, tipo = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l, { id, mensaje, tipo }]);
    setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={avisar}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.tipo}`}>{t.mensaje}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Modal ---------- */
export function Modal({ titulo, onClose, children, ancho }) {
  const ref = useRef(null);
  const tituloId = useId();
  useEffect(() => {
    const prev = document.activeElement;
    const el = ref.current;
    el?.querySelector('input, select, textarea, button')?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="modal-fondo" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={tituloId} ref={ref} style={ancho ? { maxWidth: ancho } : undefined}>
        <header className="modal-cab">
          <h2 id={tituloId}>{titulo}</h2>
          <button type="button" className="icono-btn" onClick={onClose} aria-label="Cerrar">✕</button>
        </header>
        {children}
      </div>
    </div>
  );
}

/* ---------- Campos de formulario ---------- */
export function Campo({ label, error, ayuda, children }) {
  const id = useId();
  const hijo = cloneElement(children, { id, 'aria-invalid': Boolean(error) || undefined, 'aria-describedby': error ? `${id}-e` : undefined });
  return (
    <div className={`campo${error ? ' campo-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {hijo}
      {ayuda && !error && <small className="ayuda">{ayuda}</small>}
      {error && <small id={`${id}-e`} className="error-msg">{error}</small>}
    </div>
  );
}

/* ---------- Varios ---------- */
export const Alerta = ({ tipo = 'error', children }) =>
  children ? <div className={`alerta alerta-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>{children}</div> : null;

export const Insignia = ({ tipo = 'neutro', children }) => <span className={`insignia insignia-${tipo}`}>{children}</span>;

export const Cargando = () => <div className="cargando" role="status">Cargando…</div>;

export const Vacio = ({ children }) => <div className="vacio">{children}</div>;

export function Encabezado({ titulo, subtitulo, children }) {
  return (
    <div className="encabezado">
      <div>
        <h1>{titulo}</h1>
        {subtitulo && <p className="subtitulo">{subtitulo}</p>}
      </div>
      <div className="acciones">{children}</div>
    </div>
  );
}

/** Tabla responsiva: en móvil cada fila se muestra como tarjeta. columnas: [{ clave, etiqueta, render?, clase? }] */
export function Tabla({ columnas, filas, claveFila = 'id', vacio = 'No hay registros para mostrar.' }) {
  if (!filas?.length) return <Vacio>{vacio}</Vacio>;
  return (
    <div className="tabla-wrap">
      <table className="tabla">
        <thead>
          <tr>{columnas.map((c) => <th key={c.clave} scope="col" className={c.clase}>{c.etiqueta}</th>)}</tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f[claveFila]}>
              {columnas.map((c) => (
                <td key={c.clave} data-label={c.etiqueta} className={c.clase}>
                  {c.render ? c.render(f) : f[c.clave] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Confirmar({ titulo, mensaje, textoBoton = 'Confirmar', peligro, onConfirmar, onCancelar }) {
  return (
    <Modal titulo={titulo} onClose={onCancelar} ancho={420}>
      <p>{mensaje}</p>
      <div className="modal-pie">
        <button className="btn btn-sec" onClick={onCancelar}>Cancelar</button>
        <button className={`btn ${peligro ? 'btn-peligro' : ''}`} onClick={onConfirmar}>{textoBoton}</button>
      </div>
    </Modal>
  );
}
