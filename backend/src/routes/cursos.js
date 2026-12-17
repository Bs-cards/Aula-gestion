import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { requireRole, docenteIdDeUsuario } from '../middleware/auth.js';
import { texto, idNum, idParam, dinero, fecha, boolQuery } from '../schemas.js';

const router = Router();

const cursoBase = z.object({
  nombre: texto('El nombre del curso', { min: 2 }),
  descripcion: z.string().trim().max(1000).nullish(),
  docente_id: idNum('El docente').nullish(),
  cupo: idNum('El cupo'),
  precio: dinero('El precio').refine((v) => v >= 0, 'El precio no puede ser negativo'),
  fecha_inicio: fecha('La fecha de inicio'),
  fecha_fin: fecha('La fecha de fin'),
});
const fechasOk = (d) => !d.fecha_inicio || !d.fecha_fin || d.fecha_fin >= d.fecha_inicio;
const MSG_FECHAS = { message: 'La fecha de fin no puede ser anterior a la de inicio', path: ['fecha_fin'] };
const crearSchema = cursoBase.refine(fechasOk, MSG_FECHAS);
const editarSchema = cursoBase.extend({ activo: z.boolean().optional() }).refine(fechasOk, MSG_FECHAS);

const SELECT = `
  SELECT c.id, c.nombre, c.descripcion, c.docente_id, d.nombre AS docente_nombre, c.cupo, c.precio,
         c.fecha_inicio, c.fecha_fin, c.activo,
         (SELECT count(*) FROM matriculas m WHERE m.curso_id = c.id AND m.estado = 'activa') AS matriculados
  FROM cursos c LEFT JOIN docentes d ON d.id = c.docente_id`;

async function asegurarDocente(docenteId) {
  if (!docenteId) return;
  const { rows } = await query('SELECT activo FROM docentes WHERE id = $1', [docenteId]);
  if (!rows[0]) throw new HttpError(400, 'El docente indicado no existe');
  if (!rows[0].activo) throw new HttpError(409, 'El docente indicado está desactivado');
}

// Los docentes solo ven sus cursos; el resto de roles ve todos
router.get('/', validate(z.object({ activo: boolQuery }), 'query'), async (req, res) => {
  let docenteId = null;
  if (req.user.rol === 'docente') docenteId = (await docenteIdDeUsuario(req.user.id)) ?? -1;
  const { rows } = await query(
    `${SELECT} WHERE ($1::int IS NULL OR c.docente_id = $1) AND ($2::boolean IS NULL OR c.activo = $2)
     ORDER BY c.nombre`,
    [docenteId, req.valid.query.activo ?? null],
  );
  res.json(rows);
});

router.get('/:id', validate(idParam, 'params'), async (req, res) => {
  const { rows } = await query(`${SELECT} WHERE c.id = $1`, [req.valid.params.id]);
  const curso = rows[0];
  if (!curso) throw notFound('Curso');
  if (req.user.rol === 'docente' && curso.docente_id !== (await docenteIdDeUsuario(req.user.id))) {
    throw new HttpError(403, 'Solo puedes acceder a tus propios cursos');
  }
  res.json(curso);
});

// RF-03: crear cursos y asignar docentes
router.post('/', requireRole('admin'), validate(crearSchema), async (req, res) => {
  const d = req.valid.body;
  await asegurarDocente(d.docente_id);
  const { rows } = await query(
    `INSERT INTO cursos (nombre, descripcion, docente_id, cupo, precio, fecha_inicio, fecha_fin)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [d.nombre, d.descripcion ?? null, d.docente_id ?? null, d.cupo, d.precio, d.fecha_inicio, d.fecha_fin],
  );
  const { rows: curso } = await query(`${SELECT} WHERE c.id = $1`, [rows[0].id]);
  res.status(201).json(curso[0]);
});

router.put('/:id', requireRole('admin'), validate(idParam, 'params'), validate(editarSchema), async (req, res) => {
  const d = req.valid.body;
  const id = req.valid.params.id;
  await asegurarDocente(d.docente_id);
  const { rows: act } = await query(
    `SELECT count(*) AS n FROM matriculas WHERE curso_id = $1 AND estado = 'activa'`,
    [id],
  );
  if (d.cupo < act[0].n) throw new HttpError(409, `El cupo no puede ser menor a los ${act[0].n} estudiantes matriculados`);
  const { rowCount } = await query(
    `UPDATE cursos SET nombre=$2, descripcion=$3, docente_id=$4, cupo=$5, precio=$6,
       fecha_inicio=$7, fecha_fin=$8, activo=COALESCE($9, activo) WHERE id=$1`,
    [id, d.nombre, d.descripcion ?? null, d.docente_id ?? null, d.cupo, d.precio, d.fecha_inicio, d.fecha_fin, d.activo ?? null],
  );
  if (!rowCount) throw notFound('Curso');
  const { rows } = await query(`${SELECT} WHERE c.id = $1`, [id]);
  res.json(rows[0]);
});

router.delete('/:id', requireRole('admin'), validate(idParam, 'params'), async (req, res) => {
  const { rowCount } = await query('UPDATE cursos SET activo = FALSE WHERE id = $1', [req.valid.params.id]);
  if (!rowCount) throw notFound('Curso');
  const { rows } = await query(`${SELECT} WHERE c.id = $1`, [req.valid.params.id]);
  res.json(rows[0]);
});

export default router;
