import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { fecha } from '../schemas.js';

const router = Router();
router.use(requireRole('admin', 'directivo'));

// RF-07: reportes por periodo (desde/hasta opcionales)
const periodoSchema = z
  .object({ desde: fecha('La fecha inicial').optional(), hasta: fecha('La fecha final').optional() })
  .refine((q) => !q.desde || !q.hasta || q.hasta >= q.desde, {
    message: 'La fecha final no puede ser anterior a la inicial',
    path: ['hasta'],
  });

router.get('/resumen', validate(periodoSchema, 'query'), async (req, res) => {
  const p = [req.valid.query.desde ?? null, req.valid.query.hasta ?? null];

  const [totales, matriculasPorCurso, ingresosPorMes, asistenciaPorCurso, saldos] = await Promise.all([
    query(
      `SELECT
         (SELECT count(*) FROM estudiantes WHERE activo) AS estudiantes_activos,
         (SELECT count(*) FROM cursos WHERE activo) AS cursos_activos,
         (SELECT count(*) FROM matriculas WHERE estado = 'activa') AS matriculas_activas,
         (SELECT COALESCE(sum(monto), 0) FROM pagos
            WHERE ($1::date IS NULL OR fecha >= $1) AND ($2::date IS NULL OR fecha <= $2)) AS ingresos_periodo,
         (SELECT COALESCE(sum(c.precio), 0) - COALESCE((SELECT sum(monto) FROM pagos pg
              JOIN matriculas mm ON mm.id = pg.matricula_id WHERE mm.estado = 'activa'), 0)
            FROM matriculas m JOIN cursos c ON c.id = m.curso_id WHERE m.estado = 'activa') AS saldo_pendiente_total`,
      p,
    ),
    query(
      `SELECT c.id AS curso_id, c.nombre AS curso, c.cupo,
              count(m.id) FILTER (WHERE m.estado = 'activa') AS matriculados
       FROM cursos c LEFT JOIN matriculas m ON m.curso_id = c.id
       WHERE c.activo GROUP BY c.id ORDER BY c.nombre`,
    ),
    query(
      `SELECT to_char(date_trunc('month', fecha), 'YYYY-MM') AS mes, sum(monto) AS total
       FROM pagos WHERE ($1::date IS NULL OR fecha >= $1) AND ($2::date IS NULL OR fecha <= $2)
       GROUP BY 1 ORDER BY 1`,
      p,
    ),
    query(
      `SELECT c.id AS curso_id, c.nombre AS curso, count(a.id) AS registros,
              count(a.id) FILTER (WHERE a.estado IN ('presente','tarde')) AS asistencias,
              CASE WHEN count(a.id) = 0 THEN NULL
                   ELSE round(100.0 * count(a.id) FILTER (WHERE a.estado IN ('presente','tarde')) / count(a.id), 1) END AS porcentaje
       FROM cursos c
       JOIN matriculas m ON m.curso_id = c.id
       LEFT JOIN asistencias a ON a.matricula_id = m.id
            AND ($1::date IS NULL OR a.fecha >= $1) AND ($2::date IS NULL OR a.fecha <= $2)
       WHERE c.activo GROUP BY c.id ORDER BY c.nombre`,
      p,
    ),
    query(
      `SELECT m.id AS matricula_id, e.nombre AS estudiante, c.nombre AS curso, c.precio,
              COALESCE(sum(pg.monto), 0) AS pagado, c.precio - COALESCE(sum(pg.monto), 0) AS saldo
       FROM matriculas m
       JOIN estudiantes e ON e.id = m.estudiante_id
       JOIN cursos c ON c.id = m.curso_id
       LEFT JOIN pagos pg ON pg.matricula_id = m.id
       WHERE m.estado = 'activa'
       GROUP BY m.id, e.nombre, c.nombre, c.precio
       HAVING c.precio - COALESCE(sum(pg.monto), 0) > 0
       ORDER BY saldo DESC LIMIT 10`,
    ),
  ]);

  res.json({
    periodo: { desde: p[0], hasta: p[1] },
    totales: totales.rows[0],
    matriculas_por_curso: matriculasPorCurso.rows,
    ingresos_por_mes: ingresosPorMes.rows,
    asistencia_por_curso: asistenciaPorCurso.rows,
    saldos_pendientes: saldos.rows,
  });
});

const csvCelda = (v) => {
  let s = String(v ?? '');
  // Evita inyección de fórmulas al abrir en hojas de cálculo
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

router.get('/pagos.csv', validate(periodoSchema, 'query'), async (req, res) => {
  const { desde, hasta } = req.valid.query;
  const { rows } = await query(
    `SELECT p.fecha, e.nombre AS estudiante, c.nombre AS curso, p.monto, p.metodo, COALESCE(p.concepto,'') AS concepto
     FROM pagos p JOIN matriculas m ON m.id = p.matricula_id
     JOIN estudiantes e ON e.id = m.estudiante_id JOIN cursos c ON c.id = m.curso_id
     WHERE ($1::date IS NULL OR p.fecha >= $1) AND ($2::date IS NULL OR p.fecha <= $2)
     ORDER BY p.fecha, p.id`,
    [desde ?? null, hasta ?? null],
  );
  const cab = ['fecha', 'estudiante', 'curso', 'monto', 'metodo', 'concepto'];
  const csv = [cab.join(','), ...rows.map((r) => cab.map((k) => csvCelda(r[k])).join(','))].join('\n');
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="pagos.csv"');
  res.send('\uFEFF' + csv);
});

export default router;
