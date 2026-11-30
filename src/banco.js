// Abre o banco SQLite e aplica o esquema.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const esquema = readFileSync(new URL('../banco/esquema.sql', import.meta.url), 'utf8');

export function abrirBanco(caminho = ':memory:') {
  if (caminho !== ':memory:') mkdirSync(dirname(caminho), { recursive: true });
  const db = new DatabaseSync(caminho);
  db.exec(esquema);
  return db;
}
