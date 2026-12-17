import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import './env.js';
import { correo, telefono, password, fecha, dinero } from '../src/schemas.js';

// Pruebas unitarias de las validaciones
describe('Validaciones (unitarias)', () => {
  it('correo: normaliza y valida formato', () => {
    assert.equal(correo.parse('  Ana@Correo.COM '), 'ana@correo.com');
    assert.equal(correo.safeParse('ana@').success, false);
    assert.equal(correo.safeParse('').success, false);
  });
  it('teléfono: acepta formatos comunes y rechaza texto', () => {
    assert.equal(telefono.safeParse('+57 (300) 123-4567').success, true);
    assert.equal(telefono.safeParse('abc').success, false);
    assert.equal(telefono.safeParse('123').success, false);
  });
  it('contraseña: mínimo 8, letra y número', () => {
    assert.equal(password.safeParse('Segura123').success, true);
    assert.equal(password.safeParse('corta1').success, false);
    assert.equal(password.safeParse('sololetrasaqui').success, false);
    assert.equal(password.safeParse('123456789').success, false);
  });
  it('fecha: exige AAAA-MM-DD real', () => {
    assert.equal(fecha().safeParse('2026-02-28').success, true);
    assert.equal(fecha().safeParse('2026-02-30').success, false);
    assert.equal(fecha().safeParse('28/02/2026').success, false);
  });
  it('dinero: máximo dos decimales', () => {
    assert.equal(dinero().safeParse('10.25').success, true);
    assert.equal(dinero().safeParse(10.256).success, false);
  });
});
