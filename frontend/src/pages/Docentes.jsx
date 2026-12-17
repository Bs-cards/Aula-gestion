import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useFetch } from '../hooks.js';
import { Alerta, Campo, Cargando, Encabezado, Insignia, Modal, Tabla, useToast } from '../components/ui.jsx';
import { puede } from '../lib/permisos.js';
import { validarPassword } from '../lib/validators.js';

function Formulario({ inicial, onClose, onGuardado }) {
  const toast = useToast();
  const [d, setD] = useState({
    nombre: inicial?.nombre ?? '', correo: inicial?.correo ?? '', telefono: inicial?.telefono ?? '', password: '',
  });
  const [errores, setErrores] = useState({});
  const [errorGlobal, setErrorGlobal] = useState('');
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    const errs = {};
    if (d.nombre.trim().length < 2) errs.nombre = 'El nombre es obligatorio';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo.trim())) errs.correo = 'El correo tiene un formato inválido';
    if (d.telefono && !/^[0-9+()\-\s]{7,20}$/.test(d.telefono.trim())) errs.telefono = 'El teléfono no es válido';
    if (!inicial) { const p = validarPassword(d.password, { obligatoria: false }); if (p) errs.password = p; }
    setErrores(errs);
    if (Object.keys(errs).length) return;
    const cuerpo = { nombre: d.nombre, correo: d.correo, telefono: d.telefono };
    if (!inicial && d.password) cuerpo.password = d.password;
    try {
      if (inicial) await api.put(`/docentes/${inicial.id}`, cuerpo);
      else await api.post('/docentes', cuerpo);
      toast('Docente guardado correctamente.');
      onGuardado();
    } catch (err) {
      if (err.status === 400) setErrores(err.porCampo());
      else if (err.status === 409) setErrores({ correo: err.message });
      else setErrorGlobal(err.message);
    }
  }

  return (
    <Modal titulo={inicial ? 'Editar docente' : 'Nuevo docente'} onClose={onClose}>
      <form onSubmit={guardar} noValidate>
        <Alerta>{errorGlobal}</Alerta>
        <Campo label="Nombre completo" error={errores.nombre}><input value={d.nombre} onChange={set('nombre')} /></Campo>
        <Campo label="Correo electrónico" error={errores.correo}><input type="email" value={d.correo} onChange={set('correo')} /></Campo>
        <Campo label="Teléfono (opcional)" error={errores.telefono}><input type="tel" value={d.telefono} onChange={set('telefono')} /></Campo>
        {!inicial && (
          <Campo label="Contraseña de acceso (opcional)" error={errores.password} ayuda="Si la defines, el docente podrá iniciar sesión con su correo para registrar asistencia.">
            <input type="password" autoComplete="new-password" value={d.password} onChange={set('password')} />
          </Campo>
        )}
        <div className="modal-pie">
          <button type="button" className="btn btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Docentes() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, cargando, error, recargar } = useFetch('/docentes');
  const [form, setForm] = useState(null);
  const gestionar = puede.gestionarDocentes(user.rol);

  async function alternar(doc) {
    try {
      await api.put(`/docentes/${doc.id}`, { activo: !doc.activo });
      toast(doc.activo ? 'Docente desactivado.' : 'Docente reactivado.');
      recargar();
    } catch (e) { toast(e.message, 'error'); }
  }

  const columnas = [
    { clave: 'nombre', etiqueta: 'Nombre' },
    { clave: 'correo', etiqueta: 'Correo' },
    { clave: 'telefono', etiqueta: 'Teléfono' },
    { clave: 'acceso', etiqueta: 'Acceso al sistema', render: (d) => (d.usuario_id ? <Insignia tipo="info">Con usuario</Insignia> : <Insignia>Sin usuario</Insignia>) },
    { clave: 'activo', etiqueta: 'Estado', render: (d) => <Insignia tipo={d.activo ? 'ok' : 'neutro'}>{d.activo ? 'Activo' : 'Inactivo'}</Insignia> },
  ];
  if (gestionar) {
    columnas.push({
      clave: 'acciones', etiqueta: 'Acciones', clase: 'col-acciones',
      render: (d) => (
        <>
          <button className="btn btn-sec btn-peq" onClick={() => setForm(d)}>Editar</button>
          <button className="btn btn-sec btn-peq" onClick={() => alternar(d)}>{d.activo ? 'Desactivar' : 'Reactivar'}</button>
        </>
      ),
    });
  }

  return (
    <>
      <Encabezado titulo="Docentes" subtitulo="Profesores de la academia y su acceso al sistema.">
        {gestionar && <button className="btn" onClick={() => setForm({})}>+ Nuevo docente</button>}
      </Encabezado>
      <Alerta>{error}</Alerta>
      {cargando && !data ? <Cargando /> : <Tabla columnas={columnas} filas={data} vacio="Aún no hay docentes registrados." />}
      {form && <Formulario inicial={form.id ? form : null} onClose={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />}
    </>
  );
}
