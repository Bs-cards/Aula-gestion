import 'dotenv/config';

const env = process.env.NODE_ENV || 'development';

if (env === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET es obligatorio en producción y debe tener al menos 32 caracteres.');
}

export const config = {
  env,
  port: Number(process.env.PORT || 3000),
  databaseUrl:
    process.env.DATABASE_URL || 'postgres://aula:aula@localhost:5432/aulagestion',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-solo-para-desarrollo',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  corsOrigin: process.env.CORS_ORIGIN || null,
  cookieName: 'aulagestion_token',
  // Los tests desactivan el límite de intentos de login
  loginRateLimit: process.env.NODE_ENV === 'test' ? 0 : 20,
};

export const ROLES = ['admin', 'recepcion', 'docente', 'directivo'];
