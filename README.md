# AulaGestión

Sistema web para administrar una academia educativa: **estudiantes, cursos, docentes, matrículas, asistencia, pagos y reportes**, con acceso por roles. Implementa el MVP definido en la presentación *AulaGestión · Planificación profesional de software*.

**Stack:** React (Vite) · Node.js + Express · PostgreSQL · contraseñas cifradas con bcrypt · sesiones por cookie `httpOnly` · permisos por rol.

## Inicio rápido (desarrollo)

Requisitos: Node.js 20+ y PostgreSQL 14+.

```bash
# 1) Base de datos (una vez)
createdb aulagestion        # o:  psql -c "CREATE DATABASE aulagestion"

# 2) Backend  → http://localhost:3000
cd backend
cp .env.example .env        # ajusta DATABASE_URL y JWT_SECRET
npm install
npm run seed                # crea las tablas y el administrador inicial
# npm run seed:demo         # (opcional) usuarios y datos de demostración
npm run dev

# 3) Frontend → http://localhost:5173  (en otra terminal)
cd frontend
npm install
npm run dev
```

Administrador inicial (de `.env`): `admin@aulagestion.local` / `Admin12345!` — **cámbiala** en cuanto entres.

Con `npm run seed:demo` también se crean estos usuarios (contraseña `Demo12345!`): `recepcion@aulagestion.local`, `docente@aulagestion.local`, `directivo@aulagestion.local`, además de 3 cursos, 5 estudiantes, matrículas, pagos y asistencia de ejemplo.

## Docker (producción / demo)

```bash
cp .env.example .env        # define DB_PASSWORD, JWT_SECRET y ADMIN_PASSWORD
docker compose up --build   # http://localhost:3000 (API + interfaz en una sola imagen)
```

Si publicas con HTTPS, pon `COOKIE_SECURE=true`.

## Pruebas

```bash
cd backend  && npm test     # 31 pruebas (unitarias + integración contra PostgreSQL)
cd frontend && npm test     # 8 pruebas de validaciones
```

Las pruebas del backend usan **otra base** (`aulagestion_test`, configurable con `TEST_DATABASE_URL`) y la vacían en cada prueba; créala antes: `createdb aulagestion_test`. Nunca toca la base de desarrollo.

## Funcionalidades (MVP)

| Req. | Qué incluye |
|---|---|
| RF-01 | Inicio/cierre de sesión, gestión de usuarios (solo administrador) |
| RF-02 | Estudiantes: registrar, consultar, buscar, editar y desactivar |
| RF-03 | Cursos con docente, cupo, precio y fechas; docentes (con acceso opcional al sistema) |
| RF-04 | Matrículas con control de cupo y **sin doble matrícula** en el mismo curso |
| RF-05 | Asistencia por sesión (presente / tarde / ausente / justificado) y resumen por curso |
| RF-06 | Pagos, saldos por matrícula; el pago no puede exceder el saldo; solo el administrador edita o anula |
| RF-07 | Panel y reportes por periodo (ocupación, asistencia, ingresos por mes, saldos) + exportación CSV |

Roles: **Administrador, Recepción, Docente, Directivo** — matriz completa en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

## Copias de seguridad (RNF-05)

```bash
cd backend
DATABASE_URL=postgres://... ./scripts/backup.sh /var/backups/aulagestion 14
# cron diario 2:00 a. m.:  0 2 * * *  cd /ruta/aulagestion/backend && ./scripts/backup.sh /var/backups/aulagestion 14
```

## Documentación

- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) — capas, permisos por rol, endpoints de la API.
- [`docs/ERD.md`](docs/ERD.md) — modelo entidad-relación (Mermaid) y reglas en la base de datos.
- [`docs/PLAN_SCRUM.md`](docs/PLAN_SCRUM.md) — backlog, criterios de aceptación, sprints, Definition of Done y estrategia de pruebas.

## Fuera del alcance de esta versión

App móvil nativa, clases virtuales, pasarela de pagos en línea, nómina/contabilidad, integraciones externas e inteligencia artificial (según el alcance de la presentación). Tampoco incluye aún recuperación de contraseña por correo: el administrador restablece contraseñas desde *Usuarios*.
