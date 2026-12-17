# Arquitectura de AulaGestión

```
 Usuarios (Administrador · Recepción · Docente · Directivo)
        │  navegador (computador o celular)
        ▼
 ┌───────────────────────┐   /api (JSON, cookie httpOnly)   ┌──────────────────────────┐   SQL   ┌────────────┐
 │ Interfaz web          │ ───────────────────────────────▶ │ Backend / API            │ ──────▶ │ PostgreSQL │
 │ React + Vite          │                                  │ Node.js + Express        │         │            │
 │ Diseño adaptable      │ ◀─────────────────────────────── │ Reglas de negocio,       │ ◀────── │ Estudiantes│
 └───────────────────────┘                                  │ autenticación, permisos  │         │ Cursos ... │
                                                            └──────────────────────────┘         └────────────┘
```

## Tecnologías (según la presentación)

| Capa | Tecnología |
|---|---|
| Frontend | React 18, React Router, Vite, CSS adaptable (móvil y escritorio) |
| Backend | Node.js 20+, Express 5, validación con Zod |
| Base de datos | PostgreSQL 16 (driver `pg`, SQL parametrizado) |
| Seguridad | Contraseñas con bcrypt, sesión en cookie `httpOnly` + `SameSite=Lax` (JWT firmado), permisos por rol, `helmet`, límite de intentos de login |
| Pruebas | `node:test` + Supertest (API contra PostgreSQL real) y Vitest (frontend) |
| Despliegue | Docker / Docker Compose, script de respaldo con `pg_dump` |

## Estructura del repositorio

```
aulagestion/
├── backend/
│   ├── db/schema.sql          Esquema PostgreSQL
│   ├── scripts/               migrate.js · seed.js · backup.sh
│   ├── src/
│   │   ├── app.js, server.js, config.js, db.js, schemas.js, errors.js
│   │   ├── middleware/        auth (sesión y roles), validate, errorHandler
│   │   └── routes/            un módulo por recurso (auth, estudiantes, cursos, ...)
│   └── tests/                 pruebas unitarias e de integración
├── frontend/
│   └── src/
│       ├── pages/             una pantalla por módulo
│       ├── components/        Layout, ui (Modal, Tabla, Campo...), Barras
│       └── lib/               validaciones, formato, permisos
└── docs/                      ERD, arquitectura, plan Scrum
```

## Permisos por rol (RNF-02)

| Módulo | Administrador | Recepción | Docente | Directivo |
|---|:-:|:-:|:-:|:-:|
| Usuarios | CRUD | — | — | — |
| Estudiantes | CRUD | CRUD | — | Consulta |
| Docentes | CRUD | Consulta | — | Consulta |
| Cursos | CRUD | Consulta | Solo sus cursos | Consulta |
| Matrículas | Gestiona | Gestiona | Las de sus cursos | Consulta |
| Asistencia | Registra | — | Registra (sus cursos) | — |
| Pagos | Registra, edita y anula | Registra | — | Consulta |
| Reportes | Sí | — | — | Sí |

El frontend solo adapta la interfaz; **el backend hace cumplir cada permiso** en cada endpoint y recarga el usuario desde la base de datos en cada petición, de modo que una cuenta desactivada pierde el acceso al instante.

## API REST

Todas las rutas cuelgan de `/api`, usan JSON y exigen sesión (salvo `/auth/login` y `/health`). Errores: `{ "error": "mensaje", "detalles": [{ "campo", "mensaje" }] }` con códigos 400 (validación), 401, 403, 404, 409 (duplicado/regla de negocio) y 422 (monto excede saldo).

| Método y ruta | Descripción | Req. |
|---|---|---|
| `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` | Sesión | RF-01 |
| `GET/POST /estudiantes` · `GET/PUT/DELETE /estudiantes/:id` | Estudiantes (`?q=&activo=`); `DELETE` desactiva | RF-02 |
| `GET/POST /docentes` · `PUT/DELETE /docentes/:id` | Docentes (opcionalmente crea su usuario) | RF-03 |
| `GET/POST /cursos` · `GET/PUT/DELETE /cursos/:id` | Cursos y docente asignado | RF-03 |
| `GET/POST /matriculas` · `PATCH /matriculas/:id` | Matricular, retirar, reactivar (valida cupo y duplicados) | RF-04 |
| `GET /asistencia?curso_id&fecha` · `PUT /asistencia` · `GET /asistencia/resumen?curso_id` | Asistencia por sesión | RF-05 |
| `GET/POST /pagos` · `PUT/DELETE /pagos/:id` · `GET /pagos/saldos` | Pagos y saldos | RF-06 |
| `GET /reportes/resumen?desde&hasta` · `GET /reportes/pagos.csv` | Reportes por periodo | RF-07 |
| `GET/POST /usuarios` · `PUT/DELETE /usuarios/:id` | Administración de cuentas | RF-01 |

## Requerimientos no funcionales

| Req. | Cómo se cubre |
|---|---|
| RNF-01 Adaptable | Diseño responsivo: menú lateral→hamburguesa, tablas→tarjetas en móvil |
| RNF-02 Roles | Middleware `requireRole` por endpoint |
| RNF-03 Contraseñas | bcrypt (nunca texto plano), política mínima de 8 caracteres con letra y número |
| RNF-04 Respuesta ágil | Índices en llaves foráneas y fechas; consultas agregadas en SQL |
| RNF-05 Copias de seguridad | `backend/scripts/backup.sh` (pg_dump + rotación), programable con cron |
| RNF-06 Código modular | Un módulo por recurso, esquemas de validación compartidos, documentación en `docs/` |
