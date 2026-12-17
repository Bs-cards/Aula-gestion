import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useFetch } from '../hooks.js';
import { Alerta, Campo, Cargando, Encabezado, Insignia, Modal, Tabla, useToast } from '../components/ui.jsx';
import { formatoFecha, formatoMoneda } from '../lib/format.js';
import { puede } from '../lib/permisos.js';
import { hayErrores, validarCurso } from '../lib/validators.js';

function Formulario({ inicial, docentes, onClose, onGuardado }) {
  const toast = useToast();
  const [d, setD] = useState({
    nombre: inicial?.nombre ?? '', descripcion: inicial?.descripcion ?? '', docente_id: inicial?.docente_id ?? '',
    cupo: inicial?.cupo ?? 20, precio: inicial?.precio ?? 0, fecha_inicio: inicial?.fecha_inicio ?? '', fecha_fin: inicial?.fecha_fin ?? '',
  });
  const [errores, setErrores] = useState({});
  const [errorGlobal, setErrorGlobal] = useState('');
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    const errs = validarCurso(d);
    setErrores(errs);
    if (hayErrores(errs)) return;
    const cuerpo = { ...d, docente_id: d.docente_id ? Number(d.docente_id) : null, cupo: Number(d.cupo), precio: Number(d.precio) };
    try {
      if (inicial) await api.put(`/cursos/${inicial.id}`, cuerpo);
      else await api.post('/cursos', cuerpo);
      toast('Curso guardado correctamente.');
      onGuardado();
    } catch (err) {
      if (err.status === 400) setErrores(err.porCampo());
      setErrorGlobal(err.message);
    }
  }

  return (
    <Modal titulo={inicial ? 'Editar curso' : 'Nuevo curso'} onClose={onClose} ancho={560}>
      <form onSubmit={guardar} noValidate>
        <Alerta>{errorGlobal}</Alerta>
        <Campo label="Nombre del curso" error={errores.nombre}><input value={d.nombre} onChange={set('nombre')} /></Campo>
        <Campo label="Descripción (opcional)"><textarea rows="2" value={d.descripcion} onChange={set('descripcion')} /></Campo>
        <Campo label="Docente asignado" error={errores.docente_id}>
          <select value={d.docente_id} onChange={set('docente_id')}>
            <option value="">Sin asignar</option>
            {docentes.filter((x) => x.activo || x.id === inicial?.docente_id).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </Campo>
        <div className="fila-2">
          <Campo label="Cupo" error={errores.cupo}><input type="number" min="1" value={d.cupo} onChange={set('cupo')} /></Campo>
          <Campo label="Precio (COP)" error={errores.precio}><input type="number" min="0" step="1" value={d.precio} onChange={set('precio')} /></Campo>
        </div>
        <div className="fila-2">
          <Campo label="Fecha de inicio" error={errores.fecha_inicio}><input type="date" value={d.fecha_inicio} onChange={set('fecha_inicio')} /></Campo>
          <Campo label="Fecha de fin" error={errores.fecha_fin}><input type="date" value={d.fecha_fin} onChange={set('fecha_fin')} /></Campo>
        </div>
        <div className="modal-pie">
          <button type="button" className="btn btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Cursos() {
  const { user } = useAuth();
  const toast = useToast();
  const gestionar = puede.gestionarCursos(user.rol);
  const { data, cargando, error, recargar } = useFetch('/cursos');
  const docentes = useFetch(gestionar ? '/docentes' : null);
  const [form, setForm] = useState(null);

  async function alternar(c) {
    try {
      if (c.activo) await api.delete(`/cursos/${c.id}`);
      else await api.put(`/cursos/${c.id}`, { ...c, descripcion: c.descripcion ?? '', activo: true });
      toast(c.activo ? 'Curso desactivado.' : 'Curso reactivado.');
      recargar();
    } catch (e) { toast(e.message, 'error'); }
  }

  const columnas = [
    { clave: 'nombre', etiqueta: 'Curso' },
    { clave: 'docente_nombre', etiqueta: 'Docente', render: (c) => c.docente_nombre ?? <em>Sin asignar</em> },
    { clave: 'cupo', etiqueta: 'Cupos', render: (c) => <span className={c.matriculados >= c.cupo ? 'texto-alerta' : ''}>{c.matriculados} / {c.cupo}</span> },
    { clave: 'precio', etiqueta: 'Precio', clase: 'num', render: (c) => formatoMoneda(c.precio) },
    { clave: 'fechas', etiqueta: 'Periodo', render: (c) => `${formatoFecha(c.fecha_inicio)} – ${formatoFecha(c.fecha_fin)}` },
    { clave: 'activo', etiqueta: 'Estado', render: (c) => <Insignia tipo={c.activo ? 'ok' : 'neutro'}>{c.activo ? 'Activo' : 'Inactivo'}</Insignia> },
  ];
  if (gestionar) {
    columnas.push({
      clave: 'acciones', etiqueta: 'Acciones', clase: 'col-acciones',
      render: (c) => (
        <>
          <button className="btn btn-sec btn-peq" onClick={() => setForm(c)}>Editar</button>
          <button className="btn btn-sec btn-peq" onClick={() => alternar(c)}>{c.activo ? 'Desactivar' : 'Reactivar'}</button>
        </>
      ),
    });
  }

  return (
    <>
      <Encabezado titulo="Cursos" subtitulo={user.rol === 'docente' ? 'Los cursos que tienes asignados.' : 'Oferta académica, docentes y cupos.'}>
        {gestionar && <button className="btn" onClick={() => setForm({})}>+ Nuevo curso</button>}
      </Encabezado>
      <Alerta>{error}</Alerta>
      {cargando && !data ? <Cargando /> : <Tabla columnas={columnas} filas={data} vacio="No hay cursos para mostrar." />}
      {form && <Formulario inicial={form.id ? form : null} docentes={docentes.data ?? []} onClose={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />}
    </>
  );
}
