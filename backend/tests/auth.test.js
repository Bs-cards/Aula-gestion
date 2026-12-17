import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDb, crearUsuario, login, anonimo, cerrarPool, PASS } from './helpers.js';
import { query } from '../src/db.js';

describe('Autenticación y roles (RF-01, RNF-02, RNF-03)', () => {
  beforeEach(resetDb);
  after(cerrarPool);

  it('inicia sesión con credenciales válidas y entrega cookie httpOnly', async () => {
    await crearUsuario('admin');
    const res = await anonimo().post('/api/auth/login').send({ correo: 'ADMIN@test.com', password: PASS });
    assert.equal(res.status, 200);
    assert.equal(res.body.usuario.rol, 'admin');
    assert.equal(res.body.usuario.password_hash, undefined);
    const cookie = res.headers['set-cookie'][0];
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
  });

  it('rechaza contraseña incorrecta o usuario inexistente con el mismo mensaje', async () => {
    await crearUsuario('admin');
    const a = await anonimo().post('/api/auth/login').send({ correo: 'admin@test.com', password: 'otra' });
    const b = await anonimo().post('/api/auth/login').send({ correo: 'no@existe.com', password: PASS });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.body.error, b.body.error);
  });

  it('guarda la contraseña cifrada (bcrypt), nunca en texto plano', async () => {
    await crearUsuario('admin');
    const { rows } = await query('SELECT password_hash FROM usuarios');
    assert.notEqual(rows[0].password_hash, PASS);
    assert.match(rows[0].password_hash, /^\$2[aby]\$/);
  });

  it('bloquea el acceso sin sesión', async () => {
    const res = await anonimo().get('/api/estudiantes');
    assert.equal(res.status, 401);
  });

  it('cierra sesión (logout) y la cookie deja de servir', async () => {
    await crearUsuario('admin');
    const agent = await login('admin@test.com');
    assert.equal((await agent.get('/api/auth/me')).status, 200);
    assert.equal((await agent.post('/api/auth/logout')).status, 204);
    assert.equal((await agent.get('/api/auth/me')).status, 401);
  });

  it('un usuario desactivado pierde el acceso de inmediato', async () => {
    const id = await crearUsuario('recepcion');
    const agent = await login('recepcion@test.com');
    await query('UPDATE usuarios SET activo = FALSE WHERE id = $1', [id]);
    assert.equal((await agent.get('/api/auth/me')).status, 401);
    const res = await anonimo().post('/api/auth/login').send({ correo: 'recepcion@test.com', password: PASS });
    assert.equal(res.status, 401);
  });

  it('solo el administrador gestiona usuarios; valida contraseña segura', async () => {
    await crearUsuario('admin');
    await crearUsuario('recepcion');
    const admin = await login('admin@test.com');
    const rec = await login('recepcion@test.com');

    assert.equal((await rec.get('/api/usuarios')).status, 403);

    const debil = await admin.post('/api/usuarios').send({ nombre: 'X Y', correo: 'x@y.com', password: 'corta', rol: 'docente' });
    assert.equal(debil.status, 400);

    const ok = await admin.post('/api/usuarios').send({ nombre: 'Nuevo Doc', correo: 'nuevo@y.com', password: 'Segura123', rol: 'docente' });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.password_hash, undefined);

    const yo = (await admin.get('/api/auth/me')).body.usuario;
    assert.equal((await admin.delete(`/api/usuarios/${yo.id}`)).status, 409);
  });
});
