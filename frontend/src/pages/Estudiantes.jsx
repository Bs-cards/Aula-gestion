import { useState } from 'react';
import { api, qs } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useFetch } from '../hooks.js';
import { Alerta, Campo, Cargando, Confirmar, Encabezado, Insignia, Modal, Tabla, useToast } from '../components/ui.jsx';
import { puede } from '../lib/permisos.js';
import { hayErrores, validarEstudiante } from '../lib/validators.js';

const VACIO = { nombre: '', correo: '', telefono: '' };

function FormularioEstudiante({ inicial, onClose, onGuardado }) {
  const toast = useToast();
  const [datos, setDatos] = useState(inicial ? { nombre: inicial.nombre, correo: inicial.correo, telefono: inicial.telefono } : VACIO);
  const [errores, setErrores] = useState({});
  const [errorGlobal, setErrorGlobal] = useState('');
  const [enviando, setEnviando] = useState(false);
  const set = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    const errs = validarEstudiante(datos);
    setErrores(errs);
    setErrorGlobal('');
    if (hayErrores(errs)) return;
    setEnviando(true);
    try {
      if (inicial) await api.put(`/estudiantes/${inicial.id}`, datos);
      else await api.post('/estudiantes', datos);
      toast('Estudiante guardado correctamente.');
      onGuardado();
    } catch (err) {
      if (err.status === 409) setErrores({ correo: err.message });
      else setErrorGlobal(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={inicial ? 'Editar estudiante' : 'Nuevo estudiante'} onClose={onClose}>
      <form onSubmit={guardar} noValidate>
        <Alerta>{errorGlobal}</Alerta>
        <Campo label="Nombre completo" error={errores.nombre}><input value={datos.nombre} onChange={set('nombre')} /></Campo>
        <Campo label="Correo electrónico" error={errores.correo}><input type="email" value={datos.correo} onChange={set('correo')} /></Campo>
        <Campo label="Teléfono" error={errores.telefono}><input type="tel" value={datos.telefono} onChange={set('telefono')} /></Campo>
        <div className="modal-pie">
          <button type="button" className="btn btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Estudiantes() {
  const { user } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('true');
  const [form, setForm] = useState(null); // null | {} (nuevo) | estudiante
  const [confirmar, setConfirmar] = useState(null);
  const { data, cargando, error, recargar } = useFetch(`/estudiantes${qs({ q, activo: estado })}`);
  const editar = puede.editarEstudiantes(user.rol);

  async function cambiarEstado(est) {
    try {
      if (est.activo) await api.delete(`/estudiantes/${est.id}`);
      else await api.put(`/estudiantes/${est.id}`, { nombre: est.nombre, correo: est.correo, telefono: est.telefono, activo: true });
      toast(est.activo ? 'Estudiante desactivado.' : 'Estudiante reactivado.');
      recargar();
    } catch (e) {
      toast(e.message, 'error');
    }
    setConfirmar(null);
  }

  const columnas = [
    { clave: 'nombre', etiqueta: 'Nombre' },
    { clave: 'correo', etiqueta: 'Correo' },
    { clave: 'telefono', etiqueta: 'Teléfono' },
    { clave: 'activo', etiqueta: 'Estado', render: (e) => <Insignia tipo={e.activo ? 'ok' : 'neutro'}>{e.activo ? 'Activo' : 'Inactivo'}</Insignia> },
  ];
  if (editar) {
    columnas.push({
      clave: 'acciones', etiqueta: 'Acciones', clase: 'col-acciones',
      render: (e) => (
        <>
          <button className="btn btn-sec btn-peq" onClick={() => setForm(e)}>Editar</button>
          <button className="btn btn-sec btn-peq" onClick={() => (e.activo ? setConfirmar(e) : cambiarEstado(e))}>
            {e.activo ? 'Desactivar' : 'Reactivar'}
          </button>
        </>
      ),
    });
  }

  return (
    <>
      <Encabezado titulo="Estudiantes" subtitulo="Registro, consulta y mantenimiento de estudiantes.">
        {editar && <button className="btn" onClick={() => setForm({})}>+ Nuevo estudiante</button>}
      </Encabezado>
      <div className="filtros">
        <input type="search" placeholder="Buscar por nombre o correo…" aria-label="Buscar estudiantes" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
          <option value="">Todos</option>
        </select>
      </div>
      <Alerta>{error}</Alerta>
      {cargando && !data ? <Cargando /> : <Tabla columnas={columnas} filas={data} vacio="No hay estudiantes que coincidan." />}
      {form && <FormularioEstudiante inicial={form.id ? form : null} onClose={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />}
      {confirmar && (
        <Confirmar
          titulo="Desactivar estudiante"
          mensaje={`¿Desactivar a ${confirmar.nombre}? Conservará su historial de matrículas y pagos.`}
          textoBoton="Desactivar" peligro
          onConfirmar={() => cambiarEstado(confirmar)} onCancelar={() => setConfirmar(null)}
        />
      )}
    </>
  );
}
