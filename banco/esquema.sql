-- Esquema do banco de dados do Achou! (SQLite)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS usuario (
  id          INTEGER PRIMARY KEY,
  nome        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  senha_hash  TEXT NOT NULL,
  papel       TEXT NOT NULL DEFAULT 'usuario' CHECK (papel IN ('usuario','admin')),
  criado_em   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sessões de login: guarda apenas o hash do token.
CREATE TABLE IF NOT EXISTS sessao (
  token_hash  TEXT PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  expira_em   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categoria (
  id    INTEGER PRIMARY KEY,
  nome  TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS local (
  id      INTEGER PRIMARY KEY,
  nome    TEXT NOT NULL UNIQUE,
  campus  TEXT NOT NULL DEFAULT 'Itajaí'
);

CREATE TABLE IF NOT EXISTS item (
  id                 INTEGER PRIMARY KEY,
  usuario_id         INTEGER NOT NULL REFERENCES usuario(id),
  categoria_id       INTEGER NOT NULL REFERENCES categoria(id),
  local_id           INTEGER NOT NULL REFERENCES local(id),
  tipo               TEXT NOT NULL CHECK (tipo IN ('perdido','encontrado')),
  titulo             TEXT NOT NULL,
  descricao          TEXT NOT NULL,
  detalhe_reservado  TEXT,           -- nunca aparece na página pública
  local_guarda       TEXT,           -- onde o objeto encontrado está guardado
  data_ocorrencia    TEXT NOT NULL,
  hora_ocorrencia    TEXT,
  status             TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','em_contato','devolvido')),
  oculto             INTEGER NOT NULL DEFAULT 0,
  criado_em          TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_item ON item(tipo, categoria_id, local_id);

-- Busca textual (FTS5) sobre título e descrição, ignorando acentos.
CREATE VIRTUAL TABLE IF NOT EXISTS busca USING fts5(
  titulo, descricao, tokenize = "unicode61 remove_diacritics 2"
);

CREATE TABLE IF NOT EXISTS foto (
  id       INTEGER PRIMARY KEY,
  item_id  INTEGER NOT NULL REFERENCES item(id) ON DELETE CASCADE,
  caminho  TEXT NOT NULL,
  ordem    INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS contato (
  id              INTEGER PRIMARY KEY,
  item_id         INTEGER NOT NULL REFERENCES item(id) ON DELETE CASCADE,
  solicitante_id  INTEGER NOT NULL REFERENCES usuario(id),
  mensagem        TEXT NOT NULL,     -- comprovação ou informação de quem solicita
  resposta        TEXT,              -- orientação de quem registrou o item
  status          TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aceito','recusado','encerrado')),
  criado_em       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (item_id, solicitante_id)
);

CREATE TABLE IF NOT EXISTS sugestao (
  id                  INTEGER PRIMARY KEY,
  item_perdido_id     INTEGER NOT NULL REFERENCES item(id) ON DELETE CASCADE,
  item_encontrado_id  INTEGER NOT NULL REFERENCES item(id) ON DELETE CASCADE,
  pontuacao           REAL NOT NULL,
  UNIQUE (item_perdido_id, item_encontrado_id)
);

INSERT OR IGNORE INTO categoria (nome) VALUES
  ('Mochila e bolsa'), ('Garrafa'), ('Chaves'), ('Eletrônicos'), ('Carteira'),
  ('Documentos'), ('Material de estudo'), ('Vestuário'), ('Outros');

INSERT OR IGNORE INTO local (nome) VALUES
  ('Bloco A'), ('Bloco B'), ('Biblioteca'), ('Cantina'), ('Estacionamento'),
  ('Laboratório'), ('Quadra'), ('Outro local');
