import { useState } from 'react';
import { api, qs } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useFetch } from '../hooks.js';
import { Alerta, Campo, Cargando, Encabezado, Insignia, Modal, Tabla, useToast } from '../components/ui.jsx';
import { formatoFecha, formatoMoneda } from '../lib/format.js';
import { puede } from '../lib/permisos.js';

function NuevaMatricula({ estudiantes, cursos, onClose, onGuardado }) {
  const toast = useToast();
  const [d, setD] = useState({ estudiante_id: '', curso_id: '' });
  const [error, setError] = useState('');
  const [errores, setErrores] = useState({});

  async function guardar(e) {
    e.preventDefault();
    const errs = {};
    if (!d.estudiante_id) errs.estudiante_id = 'Selecciona un estudiante';
    if (!d.curso_id) errs.curso_id = 'Selecciona un curso';
    setErrores(errs);
    if (Object.keys(errs).length) return;
    try {
      await api.post('/matriculas', { estudiante_id: Number(d.estudiante_id), curso_id: Number(d.curso_id) });
      toast('Matrícula registrada correctamente.');
      onGuardado();
    } catch (err) { setError(err.message); }
  }

  return (
    <Modal titulo="Nueva matrícula" onClose={onClose}>
      <form onSubmit={guardar} noValidate>
        <Alerta>{error}</Alerta>
        <Campo label="Estudiante" error={errores.estudiante_id}>
          <select value={d.estudiante_id} onChange={(e) => setD({ ...d, estudiante_id: e.target.value })}>
            <option value="">Selecciona…</option>
            {estudiantes.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </Campo>
        <Campo label="Curso" error={errores.curso_id}>
          <select value={d.curso_id} onChange={(e) => setD({ ...d, curso_id: e.target.value })}>
            <option value="">Selecciona…</option>
            {cursos.map((c) => <option key={c.id} value={c.id} disabled={c.matriculados >= c.cupo}>{c.nombre} ({c.matriculados}/{c.cupo}){c.matriculados >= c.cupo ? ' · lleno' : ''}</option>)}
          </select>
        </Campo>
        <div className="modal-pie">
          <button type="button" className="btn btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn">Matricular</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Matriculas() {
  const { user } = useAuth();
  const toast = useToast();
  const gestionar = puede.matricular(user.rol);
  const [cursoId, setCursoId] = useState('');
  const [estado, setEstado] = useState('activa');
  const [nueva, setNueva] = useState(false);
  const cursos = useFetch('/cursos');
  const estudiantes = useFetch(gestionar ? '/estudiantes?activo=true' : null);
  const { data, cargando, error, recargar } = useFetch(`/matriculas${qs({ curso_id: cursoId, estado })}`);

  async function cambiar(m, nuevoEstado) {
    try {
      await api.patch(`/matriculas/${m.id}`, { estado: nuevoEstado });
      toast(nuevoEstado === 'activa' ? 'Matrícula reactivada.' : 'Matrícula retirada.');
      recargar(); cursos.recargar();
    } catch (e) { toast(e.message, 'error'); }
  }

  const columnas = [
    { clave: 'estudiante_nombre', etiqueta: 'Estudiante' },
    { clave: 'curso_nombre', etiqueta: 'Curso' },
    { clave: 'fecha', etiqueta: 'Fecha', render: (m) => formatoFecha(m.fecha) },
    { clave: 'estado', etiqueta: 'Estado', render: (m) => <Insignia tipo={m.estado === 'activa' ? 'ok' : 'neutro'}>{m.estado === 'activa' ? 'Activa' : 'Retirada'}</Insignia> },
  ];
  if (user.rol !== 'docente') {
    columnas.push(
      { clave: 'pagado', etiqueta: 'Pagado / Precio', clase: 'num', render: (m) => `${formatoMoneda(m.pagado)} / ${formatoMoneda(m.precio)}` },
    );
  }
  if (gestionar) {
    columnas.push({
      clave: 'acciones', etiqueta: 'Acciones', clase: 'col-acciones',
      render: (m) => (
        <button className="btn btn-sec btn-peq" onClick={() => cambiar(m, m.estado === 'activa' ? 'retirada' : 'activa')}>
          {m.estado === 'activa' ? 'Retirar' : 'Reactivar'}
        </button>
      ),
    });
  }

  return (
    <>
      <Encabezado titulo="Matrículas" subtitulo="Inscripciones de estudiantes en cursos.">
        {gestionar && <button className="btn" onClick={() => setNueva(true)}>+ Nueva matrícula</button>}
      </Encabezado>
      <div className="filtros">
        <select aria-label="Filtrar por curso" value={cursoId} onChange={(e) => setCursoId(e.target.value)}>
          <option value="">Todos los cursos</option>
          {(cursos.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="activa">Activas</option>
          <option value="retirada">Retiradas</option>
          <option value="">Todas</option>
        </select>
      </div>
      <Alerta>{error}</Alerta>
      {cargando && !data ? <Cargando /> : <Tabla columnas={columnas} filas={data} vacio="No hay matrículas para mostrar." />}
      {nueva && (
        <NuevaMatricula
          estudiantes={estudiantes.data ?? []}
          cursos={(cursos.data ?? []).filter((c) => c.activo)}
          onClose={() => setNueva(false)}
          onGuardado={() => { setNueva(false); recargar(); cursos.recargar(); }}
        />
      )}
    </>
  );
}
