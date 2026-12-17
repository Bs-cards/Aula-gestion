import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db.js';
import { migrate } from './migrate.js';

const DEMO = process.argv.includes('--demo');

async function crearUsuario(nombre, correo, password, rol) {
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    `INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES ($1,$2,$3,$4)
     ON CONFLICT (lower(correo)) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id`,
    [nombre, correo, hash, rol],
  );
  return rows[0].id;
}

async function seed() {
  await migrate();

  const adminCorreo = process.env.ADMIN_EMAIL || 'admin@aulagestion.local';
  const adminPass = process.env.ADMIN_PASSWORD || 'Admin12345!';
  await crearUsuario(process.env.ADMIN_NOMBRE || 'Administrador', adminCorreo, adminPass, 'admin');
  console.log(`Administrador listo: ${adminCorreo}`);

  if (!DEMO) return;

  // Datos de demostración (contraseña de todos los usuarios demo: Demo12345!)
  const pass = 'Demo12345!';
  await crearUsuario('Rosa Recepción', 'recepcion@aulagestion.local', pass, 'recepcion');
  await crearUsuario('Daniel Director', 'directivo@aulagestion.local', pass, 'directivo');
  const docUsuario = await crearUsuario('Laura Docente', 'docente@aulagestion.local', pass, 'docente');

  const { rows: d } = await pool.query(
    `INSERT INTO docentes (usuario_id, nombre, correo, telefono) VALUES ($1,'Laura Docente','docente@aulagestion.local','3001112233')
     ON CONFLICT (lower(correo)) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id`,
    [docUsuario],
  );
  const { rows: d2 } = await pool.query(
    `INSERT INTO docentes (nombre, correo, telefono) VALUES ('Carlos Mejía','carlos.mejia@aulagestion.local','3004445566')
     ON CONFLICT (lower(correo)) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id`,
  );

  const hoy = new Date();
  const iso = (offsetDias) => new Date(hoy.getTime() + offsetDias * 864e5).toISOString().slice(0, 10);
  const cursos = [
    ['Inglés B1', 'Nivel intermedio de inglés', d[0].id, 20, 350000],
    ['Matemáticas Preuniversitario', 'Refuerzo para ingreso a la universidad', d[0].id, 15, 280000],
    ['Programación Básica', 'Introducción a la lógica de programación', d2[0].id, 12, 420000],
  ];
  const cursoIds = [];
  for (const [nombre, desc, doc, cupo, precio] of cursos) {
    const { rows } = await pool.query(
      `INSERT INTO cursos (nombre, descripcion, docente_id, cupo, precio, fecha_inicio, fecha_fin)
       SELECT $1::text, $2::text, $3::int, $4::int, $5::numeric, $6::date, $7::date
       WHERE NOT EXISTS (SELECT 1 FROM cursos WHERE nombre = $1::text)
       RETURNING id`,
      [nombre, desc, doc, cupo, precio, iso(-30), iso(60)],
    );
    if (rows[0]) cursoIds.push({ id: rows[0].id, precio });
  }

  const estudiantes = [
    ['Ana Torres', 'ana.torres@correo.com', '3101230001'],
    ['Luis Pérez', 'luis.perez@correo.com', '3101230002'],
    ['María Gómez', 'maria.gomez@correo.com', '3101230003'],
    ['Jorge Ríos', 'jorge.rios@correo.com', '3101230004'],
    ['Sofía Herrera', 'sofia.herrera@correo.com', '3101230005'],
  ];
  const estIds = [];
  for (const [n, c, t] of estudiantes) {
    const { rows } = await pool.query(
      `INSERT INTO estudiantes (nombre, correo, telefono) VALUES ($1,$2,$3)
       ON CONFLICT (lower(correo)) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id`,
      [n, c, t],
    );
    estIds.push(rows[0].id);
  }

  if (cursoIds.length) {
    for (const [i, est] of estIds.entries()) {
      const curso = cursoIds[i % cursoIds.length];
      const { rows } = await pool.query(
        `INSERT INTO matriculas (estudiante_id, curso_id) VALUES ($1,$2)
         ON CONFLICT DO NOTHING RETURNING id`,
        [est, curso.id],
      );
      if (rows[0]) {
        await pool.query(
          `INSERT INTO pagos (matricula_id, monto, fecha, metodo, concepto) VALUES ($1,$2,$3,'transferencia','Primera cuota')`,
          [rows[0].id, Math.round(curso.precio * (0.3 + 0.2 * (i % 3))), iso(-10 + i)],
        );
        for (const dia of [-14, -7, -1]) {
          await pool.query(
            `INSERT INTO asistencias (matricula_id, fecha, estado) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
            [rows[0].id, iso(dia), ['presente', 'presente', 'tarde', 'ausente'][(i + dia + 20) % 4]],
          );
        }
      }
    }
  }
  console.log('Datos de demostración cargados (usuarios demo con contraseña Demo12345!).');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed()
    .catch((e) => {
      console.error('Error en seed:', e.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
