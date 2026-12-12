import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from './db.js';

const projectRoot = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

export const initializeSchema = async () => {
  const schemaPath = path.join(projectRoot, 'database', 'schema.sql');
  const schema = await readFile(schemaPath, 'utf8');
  const statements = schema
    .replace(/^\s*CREATE\s+DATABASE\b[^;]*;\s*/gim, '')
    .replace(/^\s*USE\s+[^;]+;\s*/gim, '')
    .replace(/^\s*--.*$/gm, '')
    .split(';')
    .map(statement => statement.trim())
    .filter(statement => /^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\b/i.test(statement));

  for (const statement of statements) await query(statement);
  console.log(`[MySQL] Schema ready (${statements.length} tables checked).`);
};
