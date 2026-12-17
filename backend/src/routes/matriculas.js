import { Router } from 'express';
import { z } from 'zod';
import { query, tx } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { requireRole, docenteIdDeUsuario } from '../middleware/auth.js';
import { idNum, idParam } from '../schemas.js';

const router = Router();

const crearSchema = z.object({ estudiante_id: idNum('El estudiante'), curso_id: idNum('El curso') });
const estadoSchema = z.object({ estado: z.enum(['activa', 'retirada'], { errorMap: () => ({ message: 'Estado no válido' }) }) });
const listaQuery = z.object({
  curso_id: idNum().optional(),
  estudiante_id: idNum().optional(),
  estado: z.enum(['activa', 'retirada']).optional(),
});

const SELECT = `
  SELECT m.id, m.estudiante_id, e.nombre AS estudiante_nombre, e.correo AS estudiante_correo,
         m.curso_id, c.nombre AS curso_nombre, c.precio, m.fecha, m.estado,
         COALESCE((SELECT sum(p.monto) FROM pagos p WHERE p.matricula_id = m.id), 0) AS pagado
  FROM matriculas m
  JOIN estudiantes e ON e.id = m.estudiante_id
  JOIN cursos c ON c.id = m.curso_id`;

/** Verifica que el curso tenga cupo disponible (bloquea la fila del curso para evitar carreras). */
async function verificarCupo(client, cursoId) {
  const { rows } = await client.query('SELECT cupo, activo FROM cursos WHERE id = $1 FOR UPDATE', [cursoId]);
  const curso = rows[0];
  if (!curso) throw new HttpError(404, 'Curso no encontrado');
  if (!curso.activo) throw new HttpError(409, 'El curso está desactivado');
  const { rows: cnt } = await client.query(
    `SELECT count(*) AS n FROM matriculas WHERE curso_id = $1 AND estado = 'activa'`,
    [cursoId],
  );
  if (cnt[0].n >= curso.cupo) throw new HttpError(409, 'El curso no tiene cupos disponibles');
}

router.get('/', requireRole('admin', 'recepcion', 'directivo', 'docente'), validate(listaQuery, 'query'), async (req, res) => {
  const { curso_id, estudiante_id, estado } = req.valid.query;
  let docenteId = null;
  if (req.user.rol === 'docente') docenteId = (await docenteIdDeUsuario(req.user.id)) ?? -1;
  const { rows } = await query(
    `${SELECT}
     WHERE ($1::int IS NULL OR m.curso_id = $1) AND ($2::int IS NULL OR m.estudiante_id = $2)
       AND ($3::text IS NULL OR m.estado = $3) AND ($4::int IS NULL OR c.docente_id = $4)
     ORDER BY m.fecha DESC, m.id DESC`,
    [curso_id ?? null, estudiante_id ?? null, estado ?? null, docenteId],
  );
  res.json(rows);
});

// RF-04: matricular estudiantes en cursos
router.post('/', requireRole('admin', 'recepcion'), validate(crearSchema), async (req, res) => {
  const { estudiante_id, curso_id } = req.valid.body;
  const id = await tx(async (c) => {
    const { rows: est } = await c.query('SELECT activo FROM estudiantes WHERE id = $1', [estudiante_id]);
    if (!est[0]) throw new HttpError(404, 'Estudiante no encontrado');
    if (!est[0].activo) throw new HttpError(409, 'El estudiante está desactivado');
    await verificarCupo(c, curso_id);
    // Regla de negocio: la restricción UNIQUE (estudiante, curso) responde 409 si ya existe
    const { rows } = await c.query(
      'INSERT INTO matriculas (estudiante_id, curso_id) VALUES ($1,$2) RETURNING id',
      [estudiante_id, curso_id],
    );
    return rows[0].id;
  });
  const { rows } = await query(`${SELECT} WHERE m.id = $1`, [id]);
  res.status(201).json(rows[0]);
});

// Retirar o reactivar una matrícula
router.patch('/:id', requireRole('admin', 'recepcion'), validate(idParam, 'params'), validate(estadoSchema), async (req, res) => {
  const { id } = req.valid.params;
  const { estado } = req.valid.body;
  await tx(async (c) => {
    const { rows } = await c.query('SELECT curso_id, estado FROM matriculas WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw notFound('Matrícula');
    if (estado === 'activa' && rows[0].estado !== 'activa') await verificarCupo(c, rows[0].curso_id);
    await c.query('UPDATE matriculas SET estado = $2 WHERE id = $1', [id, estado]);
  });
  const { rows } = await query(`${SELECT} WHERE m.id = $1`, [id]);
  res.json(rows[0]);
});

export default router;
