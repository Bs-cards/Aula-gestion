# Plan Scrum, backlog y Definition of Done

## Product Backlog y estado de implementación

| ID | Elemento | Prioridad | Esfuerzo | Estado |
|---|---|---|---|---|
| US-01 | Registro de estudiantes | Alta | 5 | ✅ Implementado y probado |
| US-02 | Inicio de sesión y roles | Alta | 5 | ✅ Implementado y probado |
| US-03 | Cursos y docentes | Alta | 8 | ✅ Implementado y probado |
| US-04 | Matrículas | Alta | 8 | ✅ Implementado y probado |
| US-05 | Control de asistencia | Media | 5 | ✅ Implementado y probado |
| US-06 | Registro de pagos | Media | 8 | ✅ Implementado y probado |
| US-07 | Panel y reportes | Baja | 5 | ✅ Implementado y probado |

## Criterios de aceptación de US-01 y su prueba automática

| Criterio | Prueba (`backend/tests/estudiantes.test.js`) |
|---|---|
| 1. El formulario solicita nombre, correo y teléfono | «CA1/CA4/CA5…» y «CA2: no permite guardar si falta un campo obligatorio» |
| 2. No guarda con campos faltantes o correo inválido | «CA2: rechaza correo con formato inválido» (+ `frontend/src/lib/validators.test.js`) |
| 3. Rechaza un correo ya registrado | «CA3: rechaza un correo ya registrado» |
| 4. Muestra mensaje de éxito | Aviso «Estudiante guardado correctamente.» en la interfaz |
| 5. El estudiante aparece en el listado | «CA1/CA4/CA5…» |

## Sprints propuestos (dos semanas)

| Sprint | Alcance |
|---|---|
| 1 | Repositorio, estructura, acceso y roles |
| 2 | Estudiantes, cursos y docentes |
| 3 | Matrículas y control de asistencia |
| 4 | Pagos, panel y reportes básicos |
| Cierre | Pruebas integrales, correcciones, documentación y entrega |

## Definition of Done

- [ ] Funcionalidad implementada según la historia de usuario.
- [ ] Validaciones de datos y permisos verificadas.
- [ ] Casos principales probados (`npm test` en `backend/` y `frontend/`) con resultado satisfactorio.
- [ ] Sin errores conocidos que bloqueen el uso.
- [ ] Código revisado e integrado en el repositorio Git.
- [ ] Documentación técnica o de usuario actualizada.

## Estrategia de pruebas

| Tipo | Dónde |
|---|---|
| Unitarias (funciones y validaciones) | `backend/tests/schemas.test.js`, `frontend/src/lib/validators.test.js` |
| Integración (API + base de datos) | `backend/tests/auth.test.js`, `estudiantes.test.js`, `flujo.test.js` |
| Funcionales (flujos de usuario) | Cubiertas en `flujo.test.js` (matrícula → asistencia → pago → reporte) |
| Interfaz móvil y escritorio | Revisión manual; la interfaz es responsiva (ver README) |

## Herramientas del equipo (según la presentación)

Jira o GitHub Projects (backlog y Sprints) · Figma (wireframes) · Draw.io (diagramas) · Notion (documentación) · GitHub (control de versiones). Este repositorio incluye el ERD en Mermaid (`docs/ERD.md`) para importarlo o redibujarlo en Draw.io.
