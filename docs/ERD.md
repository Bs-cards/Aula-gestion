# Modelo entidad-relación (ERD)

Entidades principales definidas en la planificación: **Usuario, Estudiante, Docente, Curso, Matrícula, Asistencia y Pago**.
El esquema ejecutable está en [`backend/db/schema.sql`](../backend/db/schema.sql). El diagrama se visualiza en GitHub, GitLab, Notion o <https://mermaid.live>.

```mermaid
erDiagram
    USUARIOS ||--o| DOCENTES : "acceso opcional"
    DOCENTES ||--o{ CURSOS : "imparte"
    ESTUDIANTES ||--o{ MATRICULAS : "se inscribe"
    CURSOS ||--o{ MATRICULAS : "recibe"
    MATRICULAS ||--o{ ASISTENCIAS : "registra"
    MATRICULAS ||--o{ PAGOS : "genera"
    USUARIOS ||--o{ ASISTENCIAS : "registrado_por"
    USUARIOS ||--o{ PAGOS : "registrado_por"

    USUARIOS {
        int id PK
        varchar nombre
        varchar correo UK "único, sin distinguir mayúsculas"
        text password_hash "bcrypt"
        varchar rol "admin|recepcion|docente|directivo"
        boolean activo
    }
    ESTUDIANTES {
        int id PK
        varchar nombre
        varchar correo UK
        varchar telefono
        boolean activo
    }
    DOCENTES {
        int id PK
        int usuario_id FK "opcional, único"
        varchar nombre
        varchar correo UK
        varchar telefono
        boolean activo
    }
    CURSOS {
        int id PK
        varchar nombre
        text descripcion
        int docente_id FK
        int cupo "> 0"
        numeric precio ">= 0"
        date fecha_inicio
        date fecha_fin ">= fecha_inicio"
        boolean activo
    }
    MATRICULAS {
        int id PK
        int estudiante_id FK
        int curso_id FK
        date fecha
        varchar estado "activa|retirada"
    }
    ASISTENCIAS {
        int id PK
        int matricula_id FK
        date fecha "sesión"
        varchar estado "presente|ausente|tarde|justificado"
        varchar observacion
        int registrado_por FK
    }
    PAGOS {
        int id PK
        int matricula_id FK
        numeric monto "> 0"
        date fecha
        varchar metodo "efectivo|transferencia|tarjeta|otro"
        varchar concepto
        int registrado_por FK
    }
```

## Reglas de negocio reflejadas en la base de datos

| Regla | Implementación |
|---|---|
| Un estudiante no se matricula dos veces en el mismo curso | `UNIQUE (estudiante_id, curso_id)` en `matriculas` |
| Correo único por estudiante / usuario / docente | Índice único sobre `lower(correo)` |
| Una sola asistencia por estudiante y sesión | `UNIQUE (matricula_id, fecha)` en `asistencias` |
| Fechas coherentes del curso | `CHECK (fecha_fin >= fecha_inicio)` |
| Montos y cupos válidos | `CHECK (monto > 0)`, `CHECK (cupo > 0)`, `CHECK (precio >= 0)` |
| Los pagos no superan el saldo | Validado en la API dentro de una transacción con bloqueo de la matrícula (evita condiciones de carrera) |
| Bajas lógicas | Estudiantes, docentes, cursos y usuarios se desactivan (`activo = false`); se conserva el historial |
