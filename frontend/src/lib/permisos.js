// Espejo de los permisos del backend (RNF-02). El backend es quien los hace cumplir; esto solo adapta la interfaz.
const TODOS = ['admin', 'recepcion', 'docente', 'directivo'];

export const NAV = [
  { to: '/', label: 'Panel', icono: '▦', roles: TODOS, end: true },
  { to: '/estudiantes', label: 'Estudiantes', icono: '☺', roles: ['admin', 'recepcion', 'directivo'] },
  { to: '/docentes', label: 'Docentes', icono: '✎', roles: ['admin', 'recepcion', 'directivo'] },
  { to: '/cursos', label: 'Cursos', icono: '▤', roles: TODOS },
  { to: '/matriculas', label: 'Matrículas', icono: '✓', roles: TODOS },
  { to: '/asistencia', label: 'Asistencia', icono: '◷', roles: ['admin', 'docente'] },
  { to: '/pagos', label: 'Pagos', icono: '$', roles: ['admin', 'recepcion', 'directivo'] },
  { to: '/reportes', label: 'Reportes', icono: '▥', roles: ['admin', 'directivo'] },
  { to: '/usuarios', label: 'Usuarios', icono: '⚙', roles: ['admin'] },
];

export const puede = {
  editarEstudiantes: (rol) => ['admin', 'recepcion'].includes(rol),
  gestionarDocentes: (rol) => rol === 'admin',
  gestionarCursos: (rol) => rol === 'admin',
  matricular: (rol) => ['admin', 'recepcion'].includes(rol),
  registrarPagos: (rol) => ['admin', 'recepcion'].includes(rol),
  modificarPagos: (rol) => rol === 'admin',
};
