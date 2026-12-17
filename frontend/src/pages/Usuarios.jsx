import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useFetch } from '../hooks.js';
import { Alerta, Campo, Cargando, Encabezado, Insignia, Modal, Tabla, useToast } from '../components/ui.jsx';
import { ROLES_ETIQUETA } from '../lib/format.js';
import { validarPassword } from '../lib/validators.js';

function Formulario({ inicial, esYo, onClose, onGuardado }) {
  const toast = useToast();
  const [d, setD] = useState({ nombre: inicial?.nombre ?? '', correo: inicial?.correo ?? '', rol: inicial?.rol ?? 'recepcion', password: '' });
  const [errores, setErrores] = useState({});
  const [errorGlobal, setErrorGlobal] = useState('');
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    const errs = {};
    if (d.nombre.trim().length < 2) errs.nombre = 'El nombre es obligatorio';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo.trim())) errs.correo = 'El correo tiene un formato inválido';
    const p = validarPassword(d.password, { obligatoria: !inicial });
    if (p) errs.password = p;
    setErrores(errs);
    if (Object.keys(errs).length) return;
    const cuerpo = { nombre: d.nombre, correo: d.correo, rol: d.rol };
    if (d.password) cuerpo.password = d.password;
    try {
      if (inicial) await api.put(`/usuarios/${inicial.id}`, cuerpo);
      else await api.post('/usuarios', cuerpo);
      toast('Usuario guardado correctamente.');
      onGuardado();
    } catch (err) {
      if (err.status === 400) setErrores(err.porCampo());
      else if (err.status === 409) setErrores({ correo: err.message });
      setErrorGlobal(err.message);
    }
  }

  return (
    <Modal titulo={inicial ? 'Editar usuario' : 'Nuevo usuario'} onClose={onClose}>
      <form onSubmit={guardar} noValidate>
        <Alerta>{errorGlobal}</Alerta>
        <Campo label="Nombre" error={errores.nombre}><input value={d.nombre} onChange={set('nombre')} /></Campo>
        <Campo label="Correo electrónico" error={errores.correo}><input type="email" value={d.correo} onChange={set('correo')} /></Campo>
        <Campo label="Rol" error={errores.rol}>
          <select value={d.rol} onChange={set('rol')} disabled={esYo}>
            {Object.entries(ROLES_ETIQUETA).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Campo>
        <Campo label={inicial ? 'Nueva contraseña (opcional)' : 'Contraseña'} error={errores.password} ayuda="Mínimo 8 caracteres, con letras y números.">
          <input type="password" autoComplete="new-password" value={d.password} onChange={set('password')} />
        </Campo>
        <div className="modal-pie">
          <button type="button" className="btn btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Usuarios() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, cargando, error, recargar } = useFetch('/usuarios');
  const [form, setForm] = useState(null);

  async function alternar(u) {
    try {
      await api.put(`/usuarios/${u.id}`, { activo: !u.activo });
      toast(u.activo ? 'Usuario desactivado.' : 'Usuario reactivado.');
      recargar();
    } catch (e) { toast(e.message, 'error'); }
  }

  const columnas = [
    { clave: 'nombre', etiqueta: 'Nombre' },
    { clave: 'correo', etiqueta: 'Correo' },
    { clave: 'rol', etiqueta: 'Rol', render: (u) => <Insignia tipo="info">{ROLES_ETIQUETA[u.rol]}</Insignia> },
    { clave: 'activo', etiqueta: 'Estado', render: (u) => <Insignia tipo={u.activo ? 'ok' : 'neutro'}>{u.activo ? 'Activo' : 'Inactivo'}</Insignia> },
    {
      clave: 'acciones', etiqueta: 'Acciones', clase: 'col-acciones',
      render: (u) => (
        <>
          <button className="btn btn-sec btn-peq" onClick={() => setForm(u)}>Editar</button>
          {u.id !== user.id && <button className="btn btn-sec btn-peq" onClick={() => alternar(u)}>{u.activo ? 'Desactivar' : 'Reactivar'}</button>}
        </>
      ),
    },
  ];

  return (
    <>
      <Encabezado titulo="Usuarios" subtitulo="Cuentas de acceso y permisos por rol.">
        <button className="btn" onClick={() => setForm({})}>+ Nuevo usuario</button>
      </Encabezado>
      <Alerta>{error}</Alerta>
      {cargando && !data ? <Cargando /> : <Tabla columnas={columnas} filas={data} />}
      {form && <Formulario inicial={form.id ? form : null} esYo={form.id === user.id} onClose={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />}
    </>
  );
}
