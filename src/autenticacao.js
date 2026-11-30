// Cadastro, login e sessões. Senhas são guardadas com hash (scrypt).
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { ErroHttp, texto } from './http.js';

const DIAS_SESSAO = 7;

export function gerarHash(senha) {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${scryptSync(senha, sal, 64).toString('hex')}`;
}

export function conferirSenha(senha, guardado) {
  const [sal, hash] = guardado.split(':');
  return timingSafeEqual(scryptSync(senha, Buffer.from(sal, 'hex'), 64), Buffer.from(hash, 'hex'));
}

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function lerToken(req) {
  const achado = /(?:^|;\s*)sessao=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  return achado ? achado[1] : null;
}

export function usuarioDaRequisicao(db, req) {
  const token = lerToken(req);
  if (!token) return null;
  return db.prepare(`SELECT u.id, u.nome, u.email, u.papel FROM sessao s
    JOIN usuario u ON u.id = s.usuario_id
    WHERE s.token_hash = ? AND s.expira_em > datetime('now')`).get(hashToken(token)) || null;
}

export function exigirLogin(usuario) {
  if (!usuario) throw new ErroHttp(401, 'Entre na sua conta para continuar.');
  return usuario;
}

function cookie(valor, segundos, seguro) {
  return `sessao=${valor}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${segundos}${seguro ? '; Secure' : ''}`;
}

export function criarSessao(db, usuarioId, config) {
  const token = randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO sessao (token_hash, usuario_id, expira_em)
    VALUES (?, ?, datetime('now', '+${DIAS_SESSAO} days'))`).run(hashToken(token), usuarioId);
  return cookie(token, DIAS_SESSAO * 86400, config.cookieSeguro);
}

export function encerrarSessao(db, req, config) {
  const token = lerToken(req);
  if (token) db.prepare('DELETE FROM sessao WHERE token_hash = ?').run(hashToken(token));
  return cookie('', 0, config.cookieSeguro);
}

export function cadastrar(db, dados, papel = 'usuario') {
  const nome = texto(dados.nome, 'Nome', { min: 2, max: 80 });
  const email = texto(dados.email, 'E-mail', { max: 120 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroHttp(400, 'Informe um e-mail válido.');
  const senha = typeof dados.senha === 'string' ? dados.senha : '';
  if (senha.length < 8 || senha.length > 100) throw new ErroHttp(400, 'A senha deve ter de 8 a 100 caracteres.');
  if (db.prepare('SELECT 1 FROM usuario WHERE email = ?').get(email)) {
    throw new ErroHttp(409, 'Este e-mail já está cadastrado.');
  }
  const r = db.prepare('INSERT INTO usuario (nome, email, senha_hash, papel) VALUES (?, ?, ?, ?)')
    .run(nome, email, gerarHash(senha), papel);
  return { id: Number(r.lastInsertRowid), nome, email, papel };
}

export function entrar(db, dados) {
  const email = String(dados.email || '').trim().toLowerCase();
  const u = db.prepare('SELECT * FROM usuario WHERE email = ?').get(email);
  if (!u || !conferirSenha(String(dados.senha || ''), u.senha_hash)) {
    throw new ErroHttp(401, 'E-mail ou senha incorretos.');
  }
  return { id: u.id, nome: u.nome, email: u.email, papel: u.papel };
}
