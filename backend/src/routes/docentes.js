import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, tx } from '../db.js';
import { notFound } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { nombre, correo, telefono, password, idParam } from '../schemas.js';

const router = Router();
const COLUMNAS = 'id, usuario_id, nombre, correo, telefono, activo, creado_en';

const telefonoOpcional = z.union([telefono, z.literal('').transform(() => null)]).nullish();
// Si se envía password se crea también un usuario con rol docente para que pueda iniciar sesión
const crearSchema = z.object({ nombre, correo, telefono: telefonoOpcional, password: password.optional() });
const editarSchema = z.object({
  nombre: nombre.optional(),
  correo: correo.optional(),
  telefono: telefonoOpcional,
  activo: z.boolean().optional(),
});

router.get('/', requireRole('admin', 'recepcion', 'directivo'), async (_req, res) => {
  const { rows } = await query(`SELECT ${COLUMNAS} FROM docentes ORDER BY nombre`);
  res.json(rows);
});

router.post('/', requireRole('admin'), validate(crearSchema), async (req, res) => {
  const d = req.valid.body;
  const docente = await tx(async (c) => {
    let usuarioId = null;
    if (d.password) {
      const hash = await bcrypt.hash(d.password, 10);
      const u = await c.query(
        `INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES ($1,$2,$3,'docente') RETURNING id`,
        [d.nombre, d.correo, hash],
      );
      usuarioId = u.rows[0].id;
    }
    const { rows } = await c.query(
      `INSERT INTO docentes (usuario_id, nombre, correo, telefono) VALUES ($1,$2,$3,$4) RETURNING ${COLUMNAS}`,
      [usuarioId, d.nombre, d.correo, d.telefono ?? null],
    );
    return rows[0];
  });
  res.status(201).json(docente);
});

router.put('/:id', requireRole('admin'), validate(idParam, 'params'), validate(editarSchema), async (req, res) => {
  const d = req.valid.body;
  const docente = await tx(async (c) => {
    const { rows } = await c.query(
      `UPDATE docentes SET nombre = COALESCE($2, nombre), correo = COALESCE($3, correo),
         telefono = CASE WHEN $4::boolean THEN $5 ELSE telefono END, activo = COALESCE($6, activo)
       WHERE id = $1 RETURNING ${COLUMNAS}`,
      [req.valid.params.id, d.nombre ?? null, d.correo ?? null, 'telefono' in d, d.telefono ?? null, d.activo ?? null],
    );
    if (!rows[0]) throw notFound('Docente');
    // Si el docente se desactiva, su usuario pierde el acceso
    if (d.activo !== undefined && rows[0].usuario_id) {
      await c.query('UPDATE usuarios SET activo = $2 WHERE id = $1', [rows[0].usuario_id, d.activo]);
    }
    return rows[0];
  });
  res.json(docente);
});

router.delete('/:id', requireRole('admin'), validate(idParam, 'params'), async (req, res) => {
  const docente = await tx(async (c) => {
    const { rows } = await c.query(`UPDATE docentes SET activo = FALSE WHERE id = $1 RETURNING ${COLUMNAS}`, [
      req.valid.params.id,
    ]);
    if (!rows[0]) throw notFound('Docente');
    if (rows[0].usuario_id) await c.query('UPDATE usuarios SET activo = FALSE WHERE id = $1', [rows[0].usuario_id]);
    return rows[0];
  });
  res.json(docente);
});

export default router;
