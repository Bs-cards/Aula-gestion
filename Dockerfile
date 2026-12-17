# Imagen única: compila el frontend (React) y lo sirve desde la API (Express)
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist
USER node
EXPOSE 3000
# Aplica el esquema, crea el administrador inicial (si no existe) y arranca
CMD ["sh", "-c", "node scripts/migrate.js && node scripts/seed.js && node src/server.js"]
