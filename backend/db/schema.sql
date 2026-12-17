-- AulaGestión · Esquema PostgreSQL (idempotente)
-- Entidades: Usuario, Estudiante, Docente, Curso, Matrícula, Asistencia y Pago

CREATE TABLE IF NOT EXISTS usuarios (
  id            SERIAL PRIMARY KEY,
  nombre        VARCHAR(120) NOT NULL,
  correo        VARCHAR(160) NOT NULL,
  password_hash TEXT         NOT NULL,
  rol           VARCHAR(20)  NOT NULL CHECK (rol IN ('admin','recepcion','docente','directivo')),
  activo        BOOLEAN      NOT NULL DEFAULT TRUE,
  creado_en     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_correo_uq ON usuarios (lower(correo));

CREATE TABLE IF NOT EXISTS estudiantes (
  id        SERIAL PRIMARY KEY,
  nombre    VARCHAR(120) NOT NULL,
  correo    VARCHAR(160) NOT NULL,
  telefono  VARCHAR(20)  NOT NULL,
  activo    BOOLEAN      NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS estudiantes_correo_uq ON estudiantes (lower(correo));

CREATE TABLE IF NOT EXISTS docentes (
  id         SERIAL PRIMARY KEY,
  usuario_id INTEGER UNIQUE REFERENCES usuarios(id) ON DELETE SET NULL,
  nombre     VARCHAR(120) NOT NULL,
  correo     VARCHAR(160) NOT NULL,
  telefono   VARCHAR(20),
  activo     BOOLEAN      NOT NULL DEFAULT TRUE,
  creado_en  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS docentes_correo_uq ON docentes (lower(correo));

CREATE TABLE IF NOT EXISTS cursos (
  id           SERIAL PRIMARY KEY,
  nombre       VARCHAR(120)  NOT NULL,
  descripcion  TEXT,
  docente_id   INTEGER REFERENCES docentes(id) ON DELETE SET NULL,
  cupo         INTEGER       NOT NULL CHECK (cupo > 0),
  precio       NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (precio >= 0),
  fecha_inicio DATE          NOT NULL,
  fecha_fin    DATE          NOT NULL,
  activo       BOOLEAN       NOT NULL DEFAULT TRUE,
  creado_en    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT cursos_fechas_ck CHECK (fecha_fin >= fecha_inicio)
);
CREATE INDEX IF NOT EXISTS cursos_docente_idx ON cursos (docente_id);

CREATE TABLE IF NOT EXISTS matriculas (
  id            SERIAL PRIMARY KEY,
  estudiante_id INTEGER NOT NULL REFERENCES estudiantes(id),
  curso_id      INTEGER NOT NULL REFERENCES cursos(id),
  fecha         DATE    NOT NULL DEFAULT CURRENT_DATE,
  estado        VARCHAR(10) NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa','retirada')),
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Regla de negocio: un estudiante no se matricula dos veces en el mismo curso
  CONSTRAINT matriculas_estudiante_curso_uq UNIQUE (estudiante_id, curso_id)
);
CREATE INDEX IF NOT EXISTS matriculas_curso_idx ON matriculas (curso_id);

CREATE TABLE IF NOT EXISTS asistencias (
  id            SERIAL PRIMARY KEY,
  matricula_id  INTEGER NOT NULL REFERENCES matriculas(id) ON DELETE CASCADE,
  fecha         DATE    NOT NULL,
  estado        VARCHAR(12) NOT NULL CHECK (estado IN ('presente','ausente','tarde','justificado')),
  observacion   VARCHAR(255),
  registrado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asistencias_matricula_fecha_uq UNIQUE (matricula_id, fecha)
);

CREATE TABLE IF NOT EXISTS pagos (
  id            SERIAL PRIMARY KEY,
  matricula_id  INTEGER NOT NULL REFERENCES matriculas(id),
  monto         NUMERIC(12,2) NOT NULL CHECK (monto > 0),
  fecha         DATE NOT NULL DEFAULT CURRENT_DATE,
  metodo        VARCHAR(15) NOT NULL DEFAULT 'efectivo' CHECK (metodo IN ('efectivo','transferencia','tarjeta','otro')),
  concepto      VARCHAR(255),
  registrado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pagos_matricula_idx ON pagos (matricula_id);
CREATE INDEX IF NOT EXISTS pagos_fecha_idx ON pagos (fecha);
