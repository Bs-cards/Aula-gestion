import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import usuariosRoutes from './routes/usuarios.js';
import estudiantesRoutes from './routes/estudiantes.js';
import docentesRoutes from './routes/docentes.js';
import cursosRoutes from './routes/cursos.js';
import matriculasRoutes from './routes/matriculas.js';
import asistenciaRoutes from './routes/asistencia.js';
import pagosRoutes from './routes/pagos.js';
import reportesRoutes from './routes/reportes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  if (config.corsOrigin) app.use(cors({ origin: config.corsOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.get('/health', (_req, res) => res.json({ estado: 'ok' }));
  api.use('/auth', authRoutes);
  // Todo lo demás exige sesión; cada ruta define además los roles permitidos
  api.use(requireAuth);
  api.use('/usuarios', usuariosRoutes);
  api.use('/estudiantes', estudiantesRoutes);
  api.use('/docentes', docentesRoutes);
  api.use('/cursos', cursosRoutes);
  api.use('/matriculas', matriculasRoutes);
  api.use('/asistencia', asistenciaRoutes);
  api.use('/pagos', pagosRoutes);
  api.use('/reportes', reportesRoutes);
  api.use(notFoundHandler);
  app.use('/api', api);

  // En producción, sirve el frontend compilado (frontend/dist) si existe
  const dist = process.env.FRONTEND_DIST || path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
