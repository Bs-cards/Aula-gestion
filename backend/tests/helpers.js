import './env.js';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool, query } from '../src/db.js';
import { migrate } from '../scripts/migrate.js';

export const app = createApp();
export const PASS = 'Clave12345';

export async function resetDb() {
  await migrate();
  await query(
    'TRUNCATE pagos, asistencias, matriculas, cursos, docentes, estudiantes, usuarios RESTART IDENTITY CASCADE',
  );
}

export async function crearUsuario(rol, correo = `${rol}@test.com`, nombre = `Usuario ${rol}`) {
  const hash = await bcrypt.hash(PASS, 4);
  const { rows } = await query(
    'INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES ($1,$2,$3,$4) RETURNING id',
    [nombre, correo, hash, rol],
  );
  return rows[0].id;
}

/** Devuelve un agente supertest con la sesión (cookie) iniciada. */
export async function login(correo) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ correo, password: PASS });
  if (res.status !== 200) throw new Error(`Login falló (${res.status}): ${JSON.stringify(res.body)}`);
  return agent;
}

export async function sesiones() {
  await crearUsuario('admin');
  await crearUsuario('recepcion');
  await crearUsuario('directivo');
  return {
    admin: await login('admin@test.com'),
    recepcion: await login('recepcion@test.com'),
    directivo: await login('directivo@test.com'),
  };
}

export const anonimo = () => request(app);
export const cerrarPool = () => pool.end();

export const estudianteValido = (n = 1) => ({
  nombre: `Estudiante ${n}`,
  correo: `est${n}@correo.com`,
  telefono: '3101234567',
});
export const cursoValido = (extra = {}) => ({
  nombre: 'Inglés B1',
  cupo: 2,
  precio: 1000,
  fecha_inicio: '2026-01-10',
  fecha_fin: '2026-06-30',
  ...extra,
});
