import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  resetDb, sesiones, crearUsuario, login, cerrarPool, estudianteValido, cursoValido,
} from './helpers.js';

describe('Cursos, matrículas, asistencia, pagos y reportes', () => {
  let s;
  beforeEach(async () => {
    await resetDb();
    s = await sesiones();
  });
  after(cerrarPool);

  const crearEst = async (n) => (await s.recepcion.post('/api/estudiantes').send(estudianteValido(n))).body;
  const crearCurso = async (extra) => (await s.admin.post('/api/cursos').send(cursoValido(extra))).body;

  describe('RF-03 Cursos y docentes', () => {
    it('crea un docente con usuario, asigna curso y valida fechas', async () => {
      const doc = await s.admin.post('/api/docentes').send({
        nombre: 'Laura Gómez', correo: 'laura@test.com', telefono: '3001234567', password: 'Docente123',
      });
      assert.equal(doc.status, 201);
      assert.ok(doc.body.usuario_id);

      const curso = await s.admin.post('/api/cursos').send(cursoValido({ docente_id: doc.body.id }));
      assert.equal(curso.status, 201);
      assert.equal(curso.body.docente_nombre, 'Laura Gómez');

      const fechasMal = await s.admin.post('/api/cursos').send(cursoValido({ fecha_fin: '2025-01-01' }));
      assert.equal(fechasMal.status, 400);
    });

    it('solo el administrador crea cursos', async () => {
      assert.equal((await s.recepcion.post('/api/cursos').send(cursoValido())).status, 403);
      assert.equal((await s.directivo.post('/api/cursos').send(cursoValido())).status, 403);
    });
  });

  describe('RF-04 Matrículas', () => {
    it('matricula y rechaza la doble matrícula en el mismo curso (regla de negocio)', async () => {
      const e = await crearEst(1);
      const c = await crearCurso();
      const ok = await s.recepcion.post('/api/matriculas').send({ estudiante_id: e.id, curso_id: c.id });
      assert.equal(ok.status, 201);
      const dup = await s.recepcion.post('/api/matriculas').send({ estudiante_id: e.id, curso_id: c.id });
      assert.equal(dup.status, 409);
      assert.match(dup.body.error, /ya está matriculado/);
    });

    it('respeta el cupo y permite reactivar solo si hay espacio', async () => {
      const c = await crearCurso({ cupo: 1 });
      const [e1, e2] = [await crearEst(1), await crearEst(2)];
      const m1 = (await s.recepcion.post('/api/matriculas').send({ estudiante_id: e1.id, curso_id: c.id })).body;
      const lleno = await s.recepcion.post('/api/matriculas').send({ estudiante_id: e2.id, curso_id: c.id });
      assert.equal(lleno.status, 409);

      await s.recepcion.patch(`/api/matriculas/${m1.id}`).send({ estado: 'retirada' });
      const m2 = await s.recepcion.post('/api/matriculas').send({ estudiante_id: e2.id, curso_id: c.id });
      assert.equal(m2.status, 201);
      const reactivar = await s.recepcion.patch(`/api/matriculas/${m1.id}`).send({ estado: 'activa' });
      assert.equal(reactivar.status, 409);
    });

    it('no matricula estudiantes desactivados', async () => {
      const e = await crearEst(1);
      const c = await crearCurso();
      await s.admin.delete(`/api/estudiantes/${e.id}`);
      const res = await s.admin.post('/api/matriculas').send({ estudiante_id: e.id, curso_id: c.id });
      assert.equal(res.status, 409);
    });
  });

  describe('RF-05 Asistencia (por sesión y por docente propietario)', () => {
    it('el docente registra asistencia en su curso y no en cursos ajenos', async () => {
      const uDoc = await crearUsuario('docente', 'doc@test.com');
      const uOtro = await crearUsuario('docente', 'otro@test.com');
      const d1 = (await s.admin.post('/api/docentes').send({ nombre: 'Doc Uno', correo: 'd1@test.com' })).body;
      const d2 = (await s.admin.post('/api/docentes').send({ nombre: 'Doc Dos', correo: 'd2@test.com' })).body;
      // Vincula usuarios existentes a los docentes
      const { query } = await import('../src/db.js');
      await query('UPDATE docentes SET usuario_id=$1 WHERE id=$2', [uDoc, d1.id]);
      await query('UPDATE docentes SET usuario_id=$1 WHERE id=$2', [uOtro, d2.id]);

      const curso = await crearCurso({ docente_id: d1.id });
      const e = await crearEst(1);
      const mat = (await s.recepcion.post('/api/matriculas').send({ estudiante_id: e.id, curso_id: curso.id })).body;

      const docente = await login('doc@test.com');
      const otro = await login('otro@test.com');

      const guardar = await docente.put('/api/asistencia').send({
        curso_id: curso.id, fecha: '2026-03-02', registros: [{ matricula_id: mat.id, estado: 'presente' }],
      });
      assert.equal(guardar.status, 200);

      // Editar la misma sesión actualiza, no duplica
      await docente.put('/api/asistencia').send({
        curso_id: curso.id, fecha: '2026-03-02', registros: [{ matricula_id: mat.id, estado: 'tarde', observacion: 'Bus' }],
      });
      const lista = await docente.get(`/api/asistencia?curso_id=${curso.id}&fecha=2026-03-02`);
      assert.equal(lista.body.length, 1);
      assert.equal(lista.body[0].estado, 'tarde');

      const ajeno = await otro.get(`/api/asistencia?curso_id=${curso.id}&fecha=2026-03-02`);
      assert.equal(ajeno.status, 403);
      assert.equal((await docente.get('/api/cursos')).body.length, 1);
      assert.equal((await otro.get('/api/cursos')).body.length, 0);
      assert.equal((await otro.get(`/api/cursos/${curso.id}`)).status, 403);

      const invalido = await docente.put('/api/asistencia').send({
        curso_id: curso.id, fecha: '2026-03-02', registros: [{ matricula_id: mat.id, estado: 'volando' }],
      });
      assert.equal(invalido.status, 400);

      assert.equal((await s.recepcion.get(`/api/asistencia?curso_id=${curso.id}&fecha=2026-03-02`)).status, 403);
    });
  });

  describe('RF-06 Pagos y saldos', () => {
    let mat;
    beforeEach(async () => {
      const e = await crearEst(1);
      const c = await crearCurso({ precio: 1000 });
      mat = (await s.recepcion.post('/api/matriculas').send({ estudiante_id: e.id, curso_id: c.id })).body;
    });

    it('registra pagos y calcula saldos', async () => {
      const p = await s.recepcion.post('/api/pagos').send({ matricula_id: mat.id, monto: 400.5, metodo: 'transferencia' });
      assert.equal(p.status, 201);
      assert.equal(p.body.monto, 400.5);
      const saldos = await s.directivo.get('/api/pagos/saldos');
      assert.equal(saldos.body[0].pagado, 400.5);
      assert.equal(saldos.body[0].saldo, 599.5);
    });

    it('rechaza montos inválidos o que excedan el saldo', async () => {
      assert.equal((await s.admin.post('/api/pagos').send({ matricula_id: mat.id, monto: 0 })).status, 400);
      assert.equal((await s.admin.post('/api/pagos').send({ matricula_id: mat.id, monto: -5 })).status, 400);
      assert.equal((await s.admin.post('/api/pagos').send({ matricula_id: mat.id, monto: 1000.01 })).status, 422);
      assert.equal((await s.admin.post('/api/pagos').send({ matricula_id: mat.id, monto: 1000 })).status, 201);
      assert.equal((await s.admin.post('/api/pagos').send({ matricula_id: mat.id, monto: 1 })).status, 422);
    });

    it('pagos concurrentes no superan el saldo', async () => {
      const resultados = await Promise.all(
        [0, 1, 2].map(() => s.recepcion.post('/api/pagos').send({ matricula_id: mat.id, monto: 600 })),
      );
      assert.equal(resultados.filter((r) => r.status === 201).length, 1);
    });

    it('solo roles autorizados modifican pagos (recepción registra; admin edita/anula)', async () => {
      const p = (await s.recepcion.post('/api/pagos').send({ matricula_id: mat.id, monto: 100 })).body;
      assert.equal((await s.recepcion.put(`/api/pagos/${p.id}`).send({ monto: 200 })).status, 403);
      assert.equal((await s.recepcion.delete(`/api/pagos/${p.id}`)).status, 403);
      assert.equal((await s.directivo.post('/api/pagos').send({ matricula_id: mat.id, monto: 10 })).status, 403);
      assert.equal((await s.admin.put(`/api/pagos/${p.id}`).send({ monto: 200, metodo: 'efectivo' })).body.monto, 200);
      assert.equal((await s.admin.delete(`/api/pagos/${p.id}`)).status, 204);
    });

    it('no admite pagos en matrículas retiradas', async () => {
      await s.recepcion.patch(`/api/matriculas/${mat.id}`).send({ estado: 'retirada' });
      assert.equal((await s.admin.post('/api/pagos').send({ matricula_id: mat.id, monto: 10 })).status, 409);
    });
  });

  describe('RF-07 Reportes', () => {
    it('genera resumen por periodo y CSV; restringido a admin y directivo', async () => {
      const e = await crearEst(1);
      const c = await crearCurso({ precio: 1000 });
      const m = (await s.recepcion.post('/api/matriculas').send({ estudiante_id: e.id, curso_id: c.id })).body;
      await s.admin.post('/api/pagos').send({ matricula_id: m.id, monto: 300, fecha: '2026-02-10' });
      await s.admin.post('/api/pagos').send({ matricula_id: m.id, monto: 200, fecha: '2026-03-05' });
      await s.admin.put('/api/asistencia').send({
        curso_id: c.id, fecha: '2026-03-02', registros: [{ matricula_id: m.id, estado: 'presente' }],
      });

      const todo = await s.directivo.get('/api/reportes/resumen');
      assert.equal(todo.status, 200);
      assert.equal(todo.body.totales.ingresos_periodo, 500);
      assert.equal(todo.body.totales.estudiantes_activos, 1);
      assert.equal(todo.body.totales.saldo_pendiente_total, 500);
      assert.equal(todo.body.asistencia_por_curso[0].porcentaje, 100);
      assert.equal(todo.body.saldos_pendientes[0].saldo, 500);

      const marzo = await s.directivo.get('/api/reportes/resumen?desde=2026-03-01&hasta=2026-03-31');
      assert.equal(marzo.body.totales.ingresos_periodo, 200);
      assert.deepEqual(marzo.body.ingresos_por_mes, [{ mes: '2026-03', total: 200 }]);

      const malo = await s.directivo.get('/api/reportes/resumen?desde=2026-03-31&hasta=2026-03-01');
      assert.equal(malo.status, 400);

      const csv = await s.admin.get('/api/reportes/pagos.csv');
      assert.match(csv.headers['content-type'], /text\/csv/);
      assert.match(csv.text, /Estudiante 1/);

      assert.equal((await s.recepcion.get('/api/reportes/resumen')).status, 403);
    });
  });
});
