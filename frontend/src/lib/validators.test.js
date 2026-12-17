import { describe, it, expect } from 'vitest';
import { validarEstudiante, validarPassword, validarCurso, validarPago, hayErrores } from './validators.js';
import { formatoMoneda, hoyISO } from './format.js';

describe('validarEstudiante (criterios de aceptación US-01)', () => {
  it('acepta datos completos y válidos', () => {
    const e = validarEstudiante({ nombre: 'Ana Torres', correo: 'ana@correo.com', telefono: '3101234567' });
    expect(hayErrores(e)).toBe(false);
  });
  it('exige nombre, correo y teléfono', () => {
    const e = validarEstudiante({});
    expect(Object.keys(e).sort()).toEqual(['correo', 'nombre', 'telefono']);
  });
  it('rechaza correo con formato inválido', () => {
    expect(validarEstudiante({ nombre: 'Ana', correo: 'ana@', telefono: '3101234567' }).correo).toMatch(/formato/);
  });
});

describe('otras validaciones', () => {
  it('contraseña segura', () => {
    expect(validarPassword('Segura123')).toBeNull();
    expect(validarPassword('corta1')).toMatch(/8 caracteres/);
    expect(validarPassword('', { obligatoria: false })).toBeNull();
  });
  it('curso: fechas coherentes', () => {
    const base = { nombre: 'Inglés', cupo: 10, precio: 100, fecha_inicio: '2026-03-01', fecha_fin: '2026-02-01' };
    expect(validarCurso(base).fecha_fin).toBeDefined();
    expect(hayErrores(validarCurso({ ...base, fecha_fin: '2026-04-01' }))).toBe(false);
  });
  it('pago: no excede el saldo', () => {
    expect(validarPago({ matricula_id: 1, monto: '500' }, 400).monto).toMatch(/excede/);
    expect(hayErrores(validarPago({ matricula_id: 1, monto: '300' }, 400))).toBe(false);
  });
});

describe('formato', () => {
  it('formatea moneda sin decimales innecesarios', () => {
    expect(formatoMoneda(350000)).toContain('350.000');
  });
  it('hoyISO devuelve AAAA-MM-DD', () => {
    expect(hoyISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
