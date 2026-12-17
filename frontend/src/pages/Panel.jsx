import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useFetch } from '../hooks.js';
import { Alerta, Cargando, Encabezado } from '../components/ui.jsx';
import { formatoMoneda, ROLES_ETIQUETA } from '../lib/format.js';
import { NAV } from '../lib/permisos.js';

export default function Panel() {
  const { user } = useAuth();
  const analitico = ['admin', 'directivo'].includes(user.rol);
  const resumen = useFetch(analitico ? '/reportes/resumen' : null);
  const cursos = useFetch(user.rol === 'docente' ? '/cursos?activo=true' : null);
  const atajos = NAV.filter((n) => n.to !== '/' && n.roles.includes(user.rol));
  const t = resumen.data?.totales;

  return (
    <>
      <Encabezado titulo={`Hola, ${user.nombre.split(' ')[0]}`} subtitulo={`Sesión como ${ROLES_ETIQUETA[user.rol].toLowerCase()}.`} />
      <Alerta>{resumen.error || cursos.error}</Alerta>
      {analitico && (resumen.cargando && !t ? <Cargando /> : t && (
        <div className="tarjetas">
          <div className="tarjeta"><span>Estudiantes activos</span><strong>{t.estudiantes_activos}</strong></div>
          <div className="tarjeta"><span>Cursos activos</span><strong>{t.cursos_activos}</strong></div>
          <div className="tarjeta"><span>Matrículas activas</span><strong>{t.matriculas_activas}</strong></div>
          <div className="tarjeta destacada"><span>Ingresos registrados</span><strong>{formatoMoneda(t.ingresos_periodo)}</strong></div>
          <div className="tarjeta"><span>Saldo pendiente</span><strong>{formatoMoneda(t.saldo_pendiente_total)}</strong></div>
        </div>
      ))}
      {user.rol === 'docente' && cursos.data && (
        <section className="panel-caja">
          <h2>Mis cursos</h2>
          {cursos.data.length ? (
            <ul className="lista-simple">
              {cursos.data.map((c) => <li key={c.id}><strong>{c.nombre}</strong><span>{c.matriculados} estudiantes</span></li>)}
            </ul>
          ) : <p className="vacio vacio-peq">Aún no tienes cursos asignados.</p>}
        </section>
      )}
      <h2 className="seccion">Accesos rápidos</h2>
      <div className="atajos">
        {atajos.map((n) => (
          <Link key={n.to} to={n.to} className="atajo"><span aria-hidden="true">{n.icono}</span>{n.label}</Link>
        ))}
      </div>
    </>
  );
}
