import { Router } from 'express';
import { z } from 'zod';
import { query, tx } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { idNum, idParam, dinero, fecha } from '../schemas.js';

const router = Router();

const METODOS = ['efectivo', 'transferencia', 'tarjeta', 'otro'];
const pagoSchema = z.object({
  matricula_id: idNum('La matrícula'),
  monto: dinero('El monto').refine((v) => v > 0, 'El monto debe ser mayor a cero'),
  fecha: fecha('La fecha').optional(),
  metodo: z.enum(METODOS, { errorMap: () => ({ message: 'El método de pago no es válido' }) }).default('efectivo'),
  concepto: z.string().trim().max(255).nullish(),
});
const editarSchema = pagoSchema.omit({ matricula_id: true });
const listaQuery = z.object({
  matricula_id: idNum().optional(),
  estudiante_id: idNum().optional(),
  desde: fecha('La fecha inicial').optional(),
  hasta: fecha('La fecha final').optional(),
});
const saldosQuery = z.object({ estudiante_id: idNum().optional() });

const SELECT = `
  SELECT p.id, p.matricula_id, e.id AS estudiante_id, e.nombre AS estudiante_nombre, c.nombre AS curso_nombre,
         p.monto, p.fecha, p.metodo, p.concepto, u.nombre AS registrado_por
  FROM pagos p
  JOIN matriculas m ON m.id = p.matricula_id
  JOIN estudiantes e ON e.id = m.estudiante_id
  JOIN cursos c ON c.id = m.curso_id
  LEFT JOIN usuarios u ON u.id = p.registrado_por`;

const redondear = (n) => Math.round(n * 100) / 100;

/** Calcula el saldo de una matrícula bloqueándola para serializar pagos concurrentes. */
async function saldoMatricula(client, matriculaId, excluirPagoId = null) {
  const { rows } = await client.query(
    `SELECT m.estado, c.precio,
            COALESCE((SELECT sum(monto) FROM pagos WHERE matricula_id = m.id AND ($2::int IS NULL OR id <> $2)), 0) AS pagado
     FROM matriculas m JOIN cursos c ON c.id = m.curso_id
     WHERE m.id = $1 FOR UPDATE OF m`,
    [matriculaId, excluirPagoId],
  );
  if (!rows[0]) throw new HttpError(404, 'Matrícula no encontrada');
  return { estado: rows[0].estado, saldo: redondear(rows[0].precio - rows[0].pagado) };
}

function validarMonto(monto, saldo) {
  if (monto > saldo) {
    throw new HttpError(422, `El monto excede el saldo pendiente (${saldo.toFixed(2)})`);
  }
}

router.get('/', requireRole('admin', 'recepcion', 'directivo'), validate(listaQuery, 'query'), async (req, res) => {
  const { matricula_id, estudiante_id, desde, hasta } = req.valid.query;
  const { rows } = await query(
    `${SELECT}
     WHERE ($1::int IS NULL OR p.matricula_id = $1) AND ($2::int IS NULL OR e.id = $2)
       AND ($3::date IS NULL OR p.fecha >= $3) AND ($4::date IS NULL OR p.fecha <= $4)
     ORDER BY p.fecha DESC, p.id DESC`,
    [matricula_id ?? null, estudiante_id ?? null, desde ?? null, hasta ?? null],
  );
  res.json(rows);
});

// RF-06: consultar saldos por matrícula
router.get('/saldos', requireRole('admin', 'recepcion', 'directivo'), validate(saldosQuery, 'query'), async (req, res) => {
  const { rows } = await query(
    `SELECT m.id AS matricula_id, e.id AS estudiante_id, e.nombre AS estudiante_nombre, c.nombre AS curso_nombre,
            m.estado, c.precio, COALESCE(sum(p.monto), 0) AS pagado, c.precio - COALESCE(sum(p.monto), 0) AS saldo
     FROM matriculas m
     JOIN estudiantes e ON e.id = m.estudiante_id
     JOIN cursos c ON c.id = m.curso_id
     LEFT JOIN pagos p ON p.matricula_id = m.id
     WHERE ($1::int IS NULL OR e.id = $1)
     GROUP BY m.id, e.id, e.nombre, c.nombre, c.precio
     ORDER BY e.nombre, c.nombre`,
    [req.valid.query.estudiante_id ?? null],
  );
  res.json(rows);
});

// RF-06: registrar pagos (regla de negocio: solo roles autorizados)
router.post('/', requireRole('admin', 'recepcion'), validate(pagoSchema), async (req, res) => {
  const d = req.valid.body;
  const id = await tx(async (c) => {
    const { estado, saldo } = await saldoMatricula(c, d.matricula_id);
    if (estado !== 'activa') throw new HttpError(409, 'No se pueden registrar pagos en una matrícula retirada');
    validarMonto(d.monto, saldo);
    const { rows } = await c.query(
      `INSERT INTO pagos (matricula_id, monto, fecha, metodo, concepto, registrado_por)
       VALUES ($1,$2,COALESCE($3::date, CURRENT_DATE),$4,$5,$6) RETURNING id`,
      [d.matricula_id, d.monto, d.fecha ?? null, d.metodo, d.concepto ?? null, req.user.id],
    );
    return rows[0].id;
  });
  const { rows } = await query(`${SELECT} WHERE p.id = $1`, [id]);
  res.status(201).json(rows[0]);
});

// Modificar o anular pagos: solo administrador
router.put('/:id', requireRole('admin'), validate(idParam, 'params'), validate(editarSchema), async (req, res) => {
  const d = req.valid.body;
  const { id } = req.valid.params;
  await tx(async (c) => {
    const { rows: p } = await c.query('SELECT matricula_id FROM pagos WHERE id = $1 FOR UPDATE', [id]);
    if (!p[0]) throw notFound('Pago');
    const { saldo } = await saldoMatricula(c, p[0].matricula_id, id);
    validarMonto(d.monto, saldo);
    await c.query(
      `UPDATE pagos SET monto=$2, fecha=COALESCE($3::date, fecha), metodo=$4, concepto=$5 WHERE id=$1`,
      [id, d.monto, d.fecha ?? null, d.metodo, d.concepto ?? null],
    );
  });
  const { rows } = await query(`${SELECT} WHERE p.id = $1`, [id]);
  res.json(rows[0]);
});

router.delete('/:id', requireRole('admin'), validate(idParam, 'params'), async (req, res) => {
  const { rowCount } = await query('DELETE FROM pagos WHERE id = $1', [req.valid.params.id]);
  if (!rowCount) throw notFound('Pago');
  res.status(204).end();
});

export default router;
