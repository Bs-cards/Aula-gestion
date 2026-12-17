// Debe importarse primero: fija el entorno de pruebas antes de cargar la app.
// Las pruebas usan SIEMPRE una base distinta (se vacía en cada prueba).
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgres://aula:aula@localhost:5432/aulagestion_test';
process.env.JWT_SECRET = 'secreto-de-pruebas';
