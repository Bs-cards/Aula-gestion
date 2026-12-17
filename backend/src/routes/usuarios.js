import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import { ROLES } from '../config.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { nombre, correo, password, idParam } from '../schemas.js';

const router = Router();
router.use(requireRole('admin'));

const rol = z.enum(ROLES, { errorMap: () => ({ message: 'El rol no es válido' }) });
const COLUMNAS = 'id, nombre, correo, rol, activo, creado_en';

const crearSchema = z.object({ nombre, correo, password, rol });
const editarSchema = z.object({
  nombre: nombre.optional(),
  correo: correo.optional(),
  rol: rol.optional(),
  activo: z.boolean().optional(),
  password: password.optional(),
});

router.get('/', async (_req, res) => {
  const { rows } = await query(`SELECT ${COLUMNAS} FROM usuarios ORDER BY nombre`);
  res.json(rows);
});

router.post('/', validate(crearSchema), async (req, res) => {
  const { nombre, correo, password, rol } = req.valid.body;
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES ($1,$2,$3,$4) RETURNING ${COLUMNAS}`,
    [nombre, correo, hash, rol],
  );
  res.status(201).json(rows[0]);
});

router.put('/:id', validate(idParam, 'params'), validate(editarSchema), async (req, res) => {
  const { id } = req.valid.params;
  const d = req.valid.body;
  if (id === req.user.id && (d.activo === false || (d.rol && d.rol !== req.user.rol))) {
    throw new HttpError(409, 'No puedes desactivarte ni cambiar tu propio rol');
  }
  const hash = d.password ? await bcrypt.hash(d.password, 10) : null;
  const { rows } = await query(
    `UPDATE usuarios SET
       nombre = COALESCE($2, nombre), correo = COALESCE($3, correo), rol = COALESCE($4, rol),
       activo = COALESCE($5, activo), password_hash = COALESCE($6, password_hash)
     WHERE id = $1 RETURNING ${COLUMNAS}`,
    [id, d.nombre ?? null, d.correo ?? null, d.rol ?? null, d.activo ?? null, hash],
  );
  if (!rows[0]) throw notFound('Usuario');
  res.json(rows[0]);
});

router.delete('/:id', validate(idParam, 'params'), async (req, res) => {
  const { id } = req.valid.params;
  if (id === req.user.id) throw new HttpError(409, 'No puedes desactivar tu propia cuenta');
  const { rows } = await query(`UPDATE usuarios SET activo = FALSE WHERE id = $1 RETURNING ${COLUMNAS}`, [id]);
  if (!rows[0]) throw notFound('Usuario');
  res.json(rows[0]);
});

export default router;
