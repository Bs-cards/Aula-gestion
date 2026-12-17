import { HttpError } from '../errors.js';
import { config } from '../config.js';

// Mensajes amigables para violaciones de restricciones de PostgreSQL
const MENSAJES_UNICOS = {
  estudiantes_correo_uq: 'El correo ya está registrado para otro estudiante',
  usuarios_correo_uq: 'El correo ya está registrado para otro usuario',
  docentes_correo_uq: 'El correo ya está registrado para otro docente',
  matriculas_estudiante_curso_uq: 'El estudiante ya está matriculado en este curso',
  asistencias_matricula_fecha_uq: 'Ya existe un registro de asistencia para esa fecha',
};

export function notFoundHandler(_req, _res, next) {
  next(new HttpError(404, 'Ruta no encontrada'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, detalles: err.details });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la solicitud no es JSON válido' });
  }
  // Códigos de error de PostgreSQL
  if (err?.code === '23505') {
    return res.status(409).json({ error: MENSAJES_UNICOS[err.constraint] || 'Ya existe un registro con esos datos' });
  }
  if (err?.code === '23503') {
    return res.status(409).json({ error: 'La operación referencia o depende de otros registros existentes' });
  }
  if (err?.code === '23514') {
    return res.status(400).json({ error: 'Los datos no cumplen una regla de validación' });
  }
  console.error(err);
  res.status(500).json({
    error: 'Error interno del servidor',
    ...(config.env === 'development' ? { detalle: err?.message } : {}),
  });
}
