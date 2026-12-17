import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { notFound } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { nombre, correo, telefono, idParam, boolQuery } from '../schemas.js';

const router = Router();
const COLUMNAS = 'id, nombre, correo, telefono, activo, creado_en';

// US-01 / RF-02: datos requeridos y validaciones (criterios de aceptación 1 y 2)
const estudianteSchema = z.object({ nombre, correo, telefono });
const editarSchema = estudianteSchema.extend({ activo: z.boolean().optional() });
const listaQuery = z.object({
  q: z.string().trim().max(100).optional(),
  activo: boolQuery,
});

router.get('/', requireRole('admin', 'recepcion', 'directivo'), validate(listaQuery, 'query'), async (req, res) => {
  const { q, activo } = req.valid.query;
  const { rows } = await query(
    `SELECT ${COLUMNAS} FROM estudiantes
     WHERE ($1::text IS NULL OR nombre ILIKE '%' || $1 || '%' OR correo ILIKE '%' || $1 || '%')
       AND ($2::boolean IS NULL OR activo = $2)
     ORDER BY nombre`,
    [q || null, activo ?? null],
  );
  res.json(rows);
});

router.get('/:id', requireRole('admin', 'recepcion', 'directivo'), validate(idParam, 'params'), async (req, res) => {
  const { rows } = await query(`SELECT ${COLUMNAS} FROM estudiantes WHERE id = $1`, [req.valid.params.id]);
  if (!rows[0]) throw notFound('Estudiante');
  res.json(rows[0]);
});

// La unicidad del correo la garantiza el índice único (criterio 3): responde 409
router.post('/', requireRole('admin', 'recepcion'), validate(estudianteSchema), async (req, res) => {
  const { nombre, correo, telefono } = req.valid.body;
  const { rows } = await query(
    `INSERT INTO estudiantes (nombre, correo, telefono) VALUES ($1,$2,$3) RETURNING ${COLUMNAS}`,
    [nombre, correo, telefono],
  );
  res.status(201).json(rows[0]);
});

router.put('/:id', requireRole('admin', 'recepcion'), validate(idParam, 'params'), validate(editarSchema), async (req, res) => {
  const { nombre, correo, telefono, activo } = req.valid.body;
  const { rows } = await query(
    `UPDATE estudiantes SET nombre=$2, correo=$3, telefono=$4, activo=COALESCE($5, activo)
     WHERE id=$1 RETURNING ${COLUMNAS}`,
    [req.valid.params.id, nombre, correo, telefono, activo ?? null],
  );
  if (!rows[0]) throw notFound('Estudiante');
  res.json(rows[0]);
});

// RF-02: desactivar (baja lógica, conserva el historial de matrículas y pagos)
router.delete('/:id', requireRole('admin', 'recepcion'), validate(idParam, 'params'), async (req, res) => {
  const { rows } = await query(`UPDATE estudiantes SET activo = FALSE WHERE id = $1 RETURNING ${COLUMNAS}`, [
    req.valid.params.id,
  ]);
  if (!rows[0]) throw notFound('Estudiante');
  res.json(rows[0]);
});

export default router;
