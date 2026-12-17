import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function migrate() {
  const sql = fs.readFileSync(path.resolve(__dirname, '../db/schema.sql'), 'utf8');
  await pool.query(sql);
}

// Ejecución directa: npm run migrate
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate()
    .then(() => console.log('Esquema de base de datos aplicado.'))
    .catch((e) => {
      console.error('Error al aplicar el esquema:', e.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
