import { z } from 'zod';

const obligatorio = (campo) => ({ required_error: `${campo} es obligatorio`, invalid_type_error: `${campo} no es válido` });

export const texto = (campo, { min = 1, max = 120 } = {}) =>
  z
    .string(obligatorio(campo))
    .trim()
    .min(min, min <= 1 ? `${campo} es obligatorio` : `${campo} debe tener al menos ${min} caracteres`)
    .max(max, `${campo} no puede superar ${max} caracteres`);

export const nombre = texto('El nombre', { min: 2 });

export const correo = z
  .string(obligatorio('El correo'))
  .trim()
  .toLowerCase()
  .min(1, 'El correo es obligatorio')
  .max(160, 'El correo es demasiado largo')
  .email('El correo tiene un formato inválido');

export const telefono = z
  .string(obligatorio('El teléfono'))
  .trim()
  .min(1, 'El teléfono es obligatorio')
  .regex(/^[0-9+()\-\s]{7,20}$/, 'El teléfono debe tener entre 7 y 20 dígitos (se permiten + - ( ) y espacios)');

export const password = z
  .string(obligatorio('La contraseña'))
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72, 'La contraseña no puede superar 72 caracteres')
  .regex(/[A-Za-z]/, 'La contraseña debe incluir al menos una letra')
  .regex(/[0-9]/, 'La contraseña debe incluir al menos un número');

export const fecha = (campo = 'La fecha') =>
  z
    .string(obligatorio(campo))
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${campo} debe tener formato AAAA-MM-DD`)
    .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v, `${campo} no es válida`);

export const idNum = (campo = 'El identificador') =>
  z.coerce.number(obligatorio(campo)).int(`${campo} no es válido`).positive(`${campo} no es válido`);

export const idParam = z.object({ id: idNum() });

export const dinero = (campo = 'El monto') =>
  z.coerce
    .number(obligatorio(campo))
    .finite(`${campo} no es válido`)
    .refine((v) => Math.round(v * 100) / 100 === v, `${campo} admite máximo 2 decimales`);

/** 'true'/'false' en query string -> boolean | undefined */
export const boolQuery = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true'));
