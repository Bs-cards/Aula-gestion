import { Router } from 'express';
import { z } from 'zod';
import { query, tx } from '../db.js';
import { HttpError } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { requireRole, assertAccesoCurso } from '../middleware/auth.js';
import { idNum, fecha } from '../schemas.js';

const router = Router();
router.use(requireRole('admin', 'docente'));

const ESTADOS = ['presente', 'ausente', 'tarde', 'justificado'];

const consultaSchema = z.object({ curso_id: idNum('El curso'), fecha: fecha('La fecha') });
const resumenSchema = z.object({ curso_id: idNum('El curso') });
const guardarSchema = z.object({
  curso_id: idNum('El curso'),
  fecha: fecha('La fecha'),
  registros: z
    .array(
      z.object({
        matricula_id: idNum('La matrícula'),
        estado: z.enum(ESTADOS, { errorMap: () => ({ message: 'El estado de asistencia no es válido' }) }),
        observacion: z.string().trim().max(255).nullish(),
      }),
    )
    .min(1, 'Debes enviar al menos un registro de asistencia'),
});

// Lista de estudiantes matriculados con su asistencia de una sesión (fecha)
router.get('/', validate(consultaSchema, 'query'), async (req, res) => {
  const { curso_id, fecha } = req.valid.query;
  await assertAccesoCurso(req.user, curso_id);
  const { rows } = await query(
    `SELECT m.id AS matricula_id, e.id AS estudiante_id, e.nombre AS estudiante_nombre,
            a.estado, a.observacion
     FROM matriculas m
     JOIN estudiantes e ON e.id = m.estudiante_id
     LEFT JOIN asistencias a ON a.matricula_id = m.id AND a.fecha = $2
     WHERE m.curso_id = $1 AND m.estado = 'activa'
     ORDER BY e.nombre`,
    [curso_id, fecha],
  );
  res.json(rows);
});

// RF-05: registrar asistencia por sesión (inserta o actualiza)
router.put('/', validate(guardarSchema), async (req, res) => {
  const { curso_id, fecha, registros } = req.valid.body;
  await assertAccesoCurso(req.user, curso_id);

  const ids = [...new Set(registros.map((r) => r.matricula_id))];
  if (ids.length !== registros.length) throw new HttpError(400, 'Hay matrículas repetidas en la solicitud');

  await tx(async (c) => {
    const { rows } = await c.query(
      `SELECT id FROM matriculas WHERE curso_id = $1 AND estado = 'activa' AND id = ANY($2::int[])`,
      [curso_id, ids],
    );
    if (rows.length !== ids.length) {
      throw new HttpError(400, 'Alguna matrícula no pertenece a este curso o no está activa');
    }
    for (const r of registros) {
      await c.query(
        `INSERT INTO asistencias (matricula_id, fecha, estado, observacion, registrado_por)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (matricula_id, fecha)
         DO UPDATE SET estado = EXCLUDED.estado, observacion = EXCLUDED.observacion, registrado_por = EXCLUDED.registrado_por`,
        [r.matricula_id, fecha, r.estado, r.observacion ?? null, req.user.id],
      );
    }
  });
  res.json({ guardados: registros.length });
});

// Resumen de asistencia por estudiante en un curso
router.get('/resumen', validate(resumenSchema, 'query'), async (req, res) => {
  const { curso_id } = req.valid.query;
  await assertAccesoCurso(req.user, curso_id);
  const { rows } = await query(
    `SELECT m.id AS matricula_id, e.nombre AS estudiante_nombre,
            count(a.id) FILTER (WHERE a.estado = 'presente') AS presentes,
            count(a.id) FILTER (WHERE a.estado = 'tarde') AS tardes,
            count(a.id) FILTER (WHERE a.estado = 'ausente') AS ausentes,
            count(a.id) FILTER (WHERE a.estado = 'justificado') AS justificados,
            count(a.id) AS sesiones
     FROM matriculas m
     JOIN estudiantes e ON e.id = m.estudiante_id
     LEFT JOIN asistencias a ON a.matricula_id = m.id
     WHERE m.curso_id = $1 AND m.estado = 'activa'
     GROUP BY m.id, e.nombre ORDER BY e.nombre`,
    [curso_id],
  );
  res.json(rows);
});

export default router;
