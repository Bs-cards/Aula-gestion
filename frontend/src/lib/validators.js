// Validaciones de formulario (espejo de las reglas del backend). RF-02 / criterios de aceptación de US-01.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TELEFONO = /^[0-9+()\-\s]{7,20}$/;

export function validarEstudiante({ nombre = '', correo = '', telefono = '' }) {
  const e = {};
  if (!nombre.trim()) e.nombre = 'El nombre es obligatorio';
  else if (nombre.trim().length < 2) e.nombre = 'El nombre debe tener al menos 2 caracteres';
  if (!correo.trim()) e.correo = 'El correo es obligatorio';
  else if (!EMAIL.test(correo.trim())) e.correo = 'El correo tiene un formato inválido';
  if (!telefono.trim()) e.telefono = 'El teléfono es obligatorio';
  else if (!TELEFONO.test(telefono.trim())) e.telefono = 'El teléfono debe tener entre 7 y 20 dígitos';
  return e;
}

export function validarPassword(valor = '', { obligatoria = true } = {}) {
  if (!valor) return obligatoria ? 'La contraseña es obligatoria' : null;
  if (valor.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (!/[A-Za-z]/.test(valor)) return 'La contraseña debe incluir al menos una letra';
  if (!/[0-9]/.test(valor)) return 'La contraseña debe incluir al menos un número';
  return null;
}

export function validarCurso(c) {
  const e = {};
  if (!c.nombre?.trim() || c.nombre.trim().length < 2) e.nombre = 'El nombre del curso es obligatorio';
  if (!Number.isInteger(Number(c.cupo)) || Number(c.cupo) < 1) e.cupo = 'El cupo debe ser un entero mayor a 0';
  if (c.precio === '' || Number(c.precio) < 0 || Number.isNaN(Number(c.precio))) e.precio = 'El precio no es válido';
  if (!c.fecha_inicio) e.fecha_inicio = 'La fecha de inicio es obligatoria';
  if (!c.fecha_fin) e.fecha_fin = 'La fecha de fin es obligatoria';
  else if (c.fecha_inicio && c.fecha_fin < c.fecha_inicio) e.fecha_fin = 'La fecha de fin no puede ser anterior a la de inicio';
  return e;
}

export function validarPago({ matricula_id, monto }, saldo) {
  const e = {};
  if (!matricula_id) e.matricula_id = 'Selecciona una matrícula';
  const m = Number(monto);
  if (!monto || Number.isNaN(m) || m <= 0) e.monto = 'El monto debe ser mayor a cero';
  else if (saldo != null && m > saldo) e.monto = `El monto excede el saldo pendiente (${saldo})`;
  return e;
}

export const hayErrores = (e) => Object.keys(e).length > 0;
