import { useState } from 'react';
import { api, qs } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useFetch } from '../hooks.js';
import { Alerta, Campo, Cargando, Confirmar, Encabezado, Insignia, Modal, Tabla, useToast } from '../components/ui.jsx';
import { formatoFecha, formatoMoneda, hoyISO } from '../lib/format.js';
import { puede } from '../lib/permisos.js';
import { hayErrores, validarPago } from '../lib/validators.js';

const METODOS = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta', otro: 'Otro' };

function FormularioPago({ inicial, saldos, onClose, onGuardado }) {
  const toast = useToast();
  const [d, setD] = useState({
    matricula_id: inicial?.matricula_id ?? '', monto: inicial?.monto ?? '', fecha: inicial?.fecha ?? hoyISO(),
    metodo: inicial?.metodo ?? 'efectivo', concepto: inicial?.concepto ?? '',
  });
  const [errores, setErrores] = useState({});
  const [errorGlobal, setErrorGlobal] = useState('');
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));
  const sel = saldos.find((s) => s.matricula_id === Number(d.matricula_id));
  // al editar, el saldo disponible incluye el monto actual del pago
  const saldoDisp = sel ? sel.saldo + (inicial ? inicial.monto : 0) : null;

  async function guardar(e) {
    e.preventDefault();
    const errs = validarPago(d, saldoDisp);
    setErrores(errs);
    if (hayErrores(errs)) return;
    const cuerpo = { monto: Number(d.monto), fecha: d.fecha || undefined, metodo: d.metodo, concepto: d.concepto || null };
    try {
      if (inicial) await api.put(`/pagos/${inicial.id}`, cuerpo);
      else await api.post('/pagos', { ...cuerpo, matricula_id: Number(d.matricula_id) });
      toast('Pago guardado correctamente.');
      onGuardado();
    } catch (err) {
      if (err.status === 400 || err.status === 422) setErrores(err.status === 422 ? { monto: err.message } : err.porCampo());
      else setErrorGlobal(err.message);
    }
  }

  return (
    <Modal titulo={inicial ? 'Editar pago' : 'Registrar pago'} onClose={onClose}>
      <form onSubmit={guardar} noValidate>
        <Alerta>{errorGlobal}</Alerta>
        <Campo label="Matrícula" error={errores.matricula_id}>
          {inicial ? (
            <input disabled value={`${inicial.estudiante_nombre} — ${inicial.curso_nombre}`} />
          ) : (
            <select value={d.matricula_id} onChange={set('matricula_id')}>
              <option value="">Selecciona…</option>
              {saldos.filter((s) => s.estado === 'activa' && s.saldo > 0).map((s) => (
                <option key={s.matricula_id} value={s.matricula_id}>{s.estudiante_nombre} — {s.curso_nombre} (saldo {formatoMoneda(s.saldo)})</option>
              ))}
            </select>
          )}
        </Campo>
        <div className="fila-2">
          <Campo label="Monto (COP)" error={errores.monto} ayuda={saldoDisp != null ? `Saldo pendiente: ${formatoMoneda(saldoDisp)}` : undefined}>
            <input type="number" min="0" step="0.01" value={d.monto} onChange={set('monto')} />
          </Campo>
          <Campo label="Fecha" error={errores.fecha}><input type="date" value={d.fecha} onChange={set('fecha')} /></Campo>
        </div>
        <Campo label="Método de pago">
          <select value={d.metodo} onChange={set('metodo')}>
            {Object.entries(METODOS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Campo>
        <Campo label="Concepto (opcional)"><input maxLength={255} value={d.concepto} onChange={set('concepto')} /></Campo>
        <div className="modal-pie">
          <button type="button" className="btn btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Pagos() {
  const { user } = useAuth();
  const toast = useToast();
  const [vista, setVista] = useState('pagos');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [form, setForm] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const pagos = useFetch(`/pagos${qs({ desde, hasta })}`);
  const saldos = useFetch('/pagos/saldos');
  const registrar = puede.registrarPagos(user.rol);
  const modificar = puede.modificarPagos(user.rol);

  const refrescar = () => { pagos.recargar(); saldos.recargar(); };

  async function eliminar(p) {
    try { await api.delete(`/pagos/${p.id}`); toast('Pago anulado.'); refrescar(); } catch (e) { toast(e.message, 'error'); }
    setBorrar(null);
  }

  const colPagos = [
    { clave: 'fecha', etiqueta: 'Fecha', render: (p) => formatoFecha(p.fecha) },
    { clave: 'estudiante_nombre', etiqueta: 'Estudiante' },
    { clave: 'curso_nombre', etiqueta: 'Curso' },
    { clave: 'monto', etiqueta: 'Monto', clase: 'num', render: (p) => formatoMoneda(p.monto) },
    { clave: 'metodo', etiqueta: 'Método', render: (p) => METODOS[p.metodo] },
    { clave: 'concepto', etiqueta: 'Concepto' },
  ];
  if (modificar) {
    colPagos.push({
      clave: 'acciones', etiqueta: 'Acciones', clase: 'col-acciones',
      render: (p) => (<><button className="btn btn-sec btn-peq" onClick={() => setForm(p)}>Editar</button><button className="btn btn-sec btn-peq" onClick={() => setBorrar(p)}>Anular</button></>),
    });
  }
  const colSaldos = [
    { clave: 'estudiante_nombre', etiqueta: 'Estudiante' },
    { clave: 'curso_nombre', etiqueta: 'Curso' },
    { clave: 'precio', etiqueta: 'Precio', clase: 'num', render: (s) => formatoMoneda(s.precio) },
    { clave: 'pagado', etiqueta: 'Pagado', clase: 'num', render: (s) => formatoMoneda(s.pagado) },
    { clave: 'saldo', etiqueta: 'Saldo', clase: 'num', render: (s) => <strong className={s.saldo > 0 && s.estado === 'activa' ? 'texto-alerta' : ''}>{formatoMoneda(s.saldo)}</strong> },
    { clave: 'estado', etiqueta: 'Matrícula', render: (s) => <Insignia tipo={s.estado === 'activa' ? 'ok' : 'neutro'}>{s.estado === 'activa' ? 'Activa' : 'Retirada'}</Insignia> },
  ];

  return (
    <>
      <Encabezado titulo="Pagos" subtitulo="Registro de pagos y estado de cuenta de cada estudiante.">
        {registrar && <button className="btn" onClick={() => setForm({})}>+ Registrar pago</button>}
      </Encabezado>
      <div className="filtros">
        <div className="pestanas" role="tablist">
          <button role="tab" aria-selected={vista === 'pagos'} className={vista === 'pagos' ? 'sel' : ''} onClick={() => setVista('pagos')}>Pagos</button>
          <button role="tab" aria-selected={vista === 'saldos'} className={vista === 'saldos' ? 'sel' : ''} onClick={() => setVista('saldos')}>Saldos por matrícula</button>
        </div>
        {vista === 'pagos' && (
          <>
            <label className="inline">Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
            <label className="inline">Hasta <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
          </>
        )}
      </div>
      <Alerta>{pagos.error || saldos.error}</Alerta>
      {vista === 'pagos'
        ? (pagos.cargando && !pagos.data ? <Cargando /> : <Tabla columnas={colPagos} filas={pagos.data} vacio="No hay pagos en este periodo." />)
        : (saldos.cargando && !saldos.data ? <Cargando /> : <Tabla columnas={colSaldos} filas={saldos.data} claveFila="matricula_id" vacio="No hay matrículas." />)}
      {form && <FormularioPago inicial={form.id ? form : null} saldos={saldos.data ?? []} onClose={() => setForm(null)} onGuardado={() => { setForm(null); refrescar(); }} />}
      {borrar && (
        <Confirmar titulo="Anular pago" peligro textoBoton="Anular pago"
          mensaje={`¿Anular el pago de ${formatoMoneda(borrar.monto)} de ${borrar.estudiante_nombre}? Esta acción no se puede deshacer.`}
          onConfirmar={() => eliminar(borrar)} onCancelar={() => setBorrar(null)} />
      )}
    </>
  );
}
