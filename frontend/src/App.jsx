import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import { Cargando } from './components/ui.jsx';
import { NAV } from './lib/permisos.js';
import Login from './pages/Login.jsx';
import Panel from './pages/Panel.jsx';
import Estudiantes from './pages/Estudiantes.jsx';
import Docentes from './pages/Docentes.jsx';
import Cursos from './pages/Cursos.jsx';
import Matriculas from './pages/Matriculas.jsx';
import Asistencia from './pages/Asistencia.jsx';
import Pagos from './pages/Pagos.jsx';
import Reportes from './pages/Reportes.jsx';
import Usuarios from './pages/Usuarios.jsx';

const PAGINAS = {
  '/': Panel,
  '/estudiantes': Estudiantes,
  '/docentes': Docentes,
  '/cursos': Cursos,
  '/matriculas': Matriculas,
  '/asistencia': Asistencia,
  '/pagos': Pagos,
  '/reportes': Reportes,
  '/usuarios': Usuarios,
};

export default function App() {
  const { user, cargando } = useAuth();
  if (cargando) return <Cargando />;
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        {NAV.filter((n) => n.roles.includes(user.rol)).map((n) => {
          const Pagina = PAGINAS[n.to];
          return <Route key={n.to} path={n.to} element={<Pagina />} />;
        })}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
