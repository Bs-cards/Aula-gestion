import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { query } from '../db.js';
import { HttpError } from '../errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Hash ficticio: iguala el tiempo de respuesta cuando el correo no existe
const DUMMY_HASH = bcrypt.hashSync('no-existe', 10);

const loginSchema = z.object({
  correo: z.string({ required_error: 'El correo es obligatorio' }).trim().toLowerCase().min(1, 'El correo es obligatorio'),
  password: z.string({ required_error: 'La contraseña es obligatoria' }).min(1, 'La contraseña es obligatoria'),
});

const limiter = config.loginRateLimit
  ? rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: config.loginRateLimit,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Demasiados intentos de inicio de sesión. Intenta de nuevo más tarde.' },
    })
  : (_req, _res, next) => next();

const cookieOptions = {
  httpOnly: true, // no accesible desde JavaScript (mitiga XSS)
  sameSite: 'lax', // mitiga CSRF
  secure: config.cookieSecure,
  path: '/',
};

// RF-01: iniciar sesión
router.post('/login', limiter, validate(loginSchema), async (req, res) => {
  const { correo, password } = req.valid.body;
  const { rows } = await query(
    'SELECT id, nombre, correo, rol, activo, password_hash FROM usuarios WHERE lower(correo) = $1',
    [correo],
  );
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok || !user.activo) throw new HttpError(401, 'Correo o contraseña incorrectos');

  const token = jwt.sign({ sub: user.id, rol: user.rol }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  res.cookie(config.cookieName, token, { ...cookieOptions, maxAge: 8 * 60 * 60 * 1000 });
  const { password_hash, activo, ...publico } = user;
  res.json({ usuario: publico });
});

// RF-01: cerrar sesión
router.post('/logout', (_req, res) => {
  res.clearCookie(config.cookieName, cookieOptions);
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  const { id, nombre, correo, rol } = req.user;
  res.json({ usuario: { id, nombre, correo, rol } });
});

export default router;
