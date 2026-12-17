import { HttpError } from '../errors.js';

/**
 * Valida req[source] con un esquema zod y deja el resultado en req.valid[source].
 * source: 'body' | 'query' | 'params'
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const detalles = result.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }));
    return next(new HttpError(400, detalles[0]?.mensaje || 'Datos inválidos', detalles));
  }
  req.valid = { ...(req.valid || {}), [source]: result.data };
  next();
};
