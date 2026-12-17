import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDb, sesiones, cerrarPool, estudianteValido } from './helpers.js';

describe('US-01 · Registro de estudiantes (criterios de aceptación)', () => {
  let s;
  beforeEach(async () => {
    await resetDb();
    s = await sesiones();
  });
  after(cerrarPool);

  it('CA1/CA4/CA5: guarda con nombre, correo y teléfono y aparece en el listado', async () => {
    const res = await s.recepcion.post('/api/estudiantes').send(estudianteValido());
    assert.equal(res.status, 201);
    assert.equal(res.body.activo, true);
    const lista = await s.recepcion.get('/api/estudiantes');
    assert.equal(lista.body.length, 1);
    assert.equal(lista.body[0].correo, 'est1@correo.com');
  });

  it('CA2: no permite guardar si falta un campo obligatorio', async () => {
    for (const campo of ['nombre', 'correo', 'telefono']) {
      const datos = estudianteValido();
      delete datos[campo];
      const res = await s.admin.post('/api/estudiantes').send(datos);
      assert.equal(res.status, 400, `debe exigir ${campo}`);
    }
    const vacio = await s.admin.post('/api/estudiantes').send({ ...estudianteValido(), nombre: '   ' });
    assert.equal(vacio.status, 400);
  });

  it('CA2: rechaza correo con formato inválido', async () => {
    const res = await s.admin.post('/api/estudiantes').send({ ...estudianteValido(), correo: 'no-es-correo' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /formato/);
  });

  it('CA3: rechaza un correo ya registrado (sin distinguir mayúsculas)', async () => {
    await s.admin.post('/api/estudiantes').send(estudianteValido());
    const res = await s.admin.post('/api/estudiantes').send({ ...estudianteValido(2), correo: 'EST1@correo.com' });
    assert.equal(res.status, 409);
    assert.match(res.body.error, /ya está registrado/);
  });

  it('RF-02: edita y desactiva (baja lógica) estudiantes', async () => {
    const { body } = await s.admin.post('/api/estudiantes').send(estudianteValido());
    const ed = await s.admin.put(`/api/estudiantes/${body.id}`).send({ ...estudianteValido(), nombre: 'Nombre Editado' });
    assert.equal(ed.body.nombre, 'Nombre Editado');
    const del = await s.admin.delete(`/api/estudiantes/${body.id}`);
    assert.equal(del.body.activo, false);
    const activos = await s.admin.get('/api/estudiantes?activo=true');
    assert.equal(activos.body.length, 0);
    const todos = await s.admin.get('/api/estudiantes');
    assert.equal(todos.body.length, 1);
  });

  it('busca por nombre o correo', async () => {
    await s.admin.post('/api/estudiantes').send(estudianteValido(1));
    await s.admin.post('/api/estudiantes').send({ ...estudianteValido(2), nombre: 'Zulema Ruiz' });
    const res = await s.admin.get('/api/estudiantes?q=zule');
    assert.deepEqual(res.body.map((e) => e.nombre), ['Zulema Ruiz']);
  });

  it('RNF-02: el directivo consulta pero no modifica', async () => {
    assert.equal((await s.directivo.get('/api/estudiantes')).status, 200);
    assert.equal((await s.directivo.post('/api/estudiantes').send(estudianteValido())).status, 403);
  });
});
