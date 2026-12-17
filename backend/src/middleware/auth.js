import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { query } from '../db.js';
import { HttpError } from '../errors.js';

/** Exige sesión válida. Recarga el usuario desde la BD para respetar desactivaciones al instante. */
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[config.cookieName];
  if (!token) throw new HttpError(401, 'Debes iniciar sesión');

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Sesión inválida o expirada');
  }

  const { rows } = await query(
    'SELECT id, nombre, correo, rol, activo FROM usuarios WHERE id = $1',
    [payload.sub],
  );
  const user = rows[0];
  if (!user || !user.activo) throw new HttpError(401, 'Sesión inválida o expirada');

  req.user = user;
  next();
}

/** Permite el acceso solo a los roles indicados (RNF-02). */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.rol)) {
    return next(new HttpError(403, 'No tienes permisos para realizar esta acción'));
  }
  next();
};

/** Devuelve el id de docente asociado al usuario (o null). */
export async function docenteIdDeUsuario(usuarioId) {
  const { rows } = await query('SELECT id FROM docentes WHERE usuario_id = $1', [usuarioId]);
  return rows[0]?.id ?? null;
}

/** Un docente solo puede operar sobre sus propios cursos. */
export async function assertAccesoCurso(user, cursoId, client = { query }) {
  const { rows } = await client.query('SELECT id, docente_id, activo FROM cursos WHERE id = $1', [cursoId]);
  const curso = rows[0];
  if (!curso) throw new HttpError(404, 'Curso no encontrado');
  if (user.rol === 'docente') {
    const docenteId = await docenteIdDeUsuario(user.id);
    if (!docenteId || docenteId !== curso.docente_id) {
      throw new HttpError(403, 'Solo puedes acceder a tus propios cursos');
    }
  }
  return curso;
}
