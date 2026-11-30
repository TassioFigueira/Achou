// Registro, busca, detalhe e devolução de itens.
import { ErroHttp, texto } from './http.js';
import { lerFoto, salvarFoto, apagarFoto } from './fotos.js';
import { gerarSugestoes, listarSugestoes } from './correspondencia.js';
import { contatosDoItem, contatoDoUsuario } from './contatos.js';

const DIAS_ARQUIVAMENTO = 90;
export const CATEGORIA_SEM_FOTO_PUBLICA = 'Documentos';

const SELECAO = `SELECT i.*, c.nome AS categoria, l.nome AS local, f.id AS foto_id, f.caminho AS foto_caminho
  FROM item i
  JOIN categoria c ON c.id = i.categoria_id
  JOIN local l ON l.id = i.local_id
  LEFT JOIN foto f ON f.item_id = i.id AND f.ordem = 1`;

const ehDono = (item, usuario) => !!usuario && item.usuario_id === usuario.id;
const ehAdmin = (usuario) => usuario?.papel === 'admin';

export function podeVerFoto(item, usuario) {
  if (ehDono(item, usuario) || ehAdmin(usuario)) return true;
  return !item.oculto && item.categoria !== CATEGORIA_SEM_FOTO_PUBLICA;
}

// Somente os campos que qualquer visitante pode ver.
export function publico(item, usuario = null) {
  return {
    id: item.id, tipo: item.tipo, titulo: item.titulo, descricao: item.descricao,
    categoria: item.categoria, local: item.local, data: item.data_ocorrencia,
    hora: item.hora_ocorrencia, status: item.status,
    foto: item.foto_id && podeVerFoto(item, usuario) ? `/fotos/${item.foto_id}` : null,
  };
}

export function buscarItem(db, id) {
  const item = db.prepare(`${SELECAO} WHERE i.id = ?`).get(id);
  if (!item) throw new ErroHttp(404, 'Item não encontrado.');
  return item;
}

export function listarItens(db, filtros) {
  const condicoes = ['i.oculto = 0'];
  const valores = [];
  if (filtros.get('status') === 'devolvido') {
    condicoes.push("i.status = 'devolvido'");
  } else {
    condicoes.push("i.status <> 'devolvido'");
    condicoes.push(`i.atualizado_em >= datetime('now', '-${DIAS_ARQUIVAMENTO} days')`);
  }
  const tipo = filtros.get('tipo');
  if (tipo) { condicoes.push('i.tipo = ?'); valores.push(tipo); }
  for (const [nome, coluna] of [['categoria', 'i.categoria_id'], ['local', 'i.local_id']]) {
    if (filtros.get(nome)) { condicoes.push(`${coluna} = ?`); valores.push(Number(filtros.get(nome)) || 0); }
  }
  if (filtros.get('data')) { condicoes.push('i.data_ocorrencia = ?'); valores.push(filtros.get('data')); }
  const termo = (filtros.get('texto') || '').trim();
  if (termo) {
    // Só letras e números entram na consulta; cada palavra busca por prefixo.
    const partes = termo.match(/[\p{L}\p{N}]+/gu) || [];
    if (!partes.length) return [];
    condicoes.push('i.id IN (SELECT rowid FROM busca WHERE busca MATCH ?)');
    valores.push(partes.map((p) => `"${p}"*`).join(' '));
  }
  return db.prepare(`${SELECAO} WHERE ${condicoes.join(' AND ')}
    ORDER BY i.data_ocorrencia DESC, i.id DESC LIMIT 100`).all(...valores).map((i) => publico(i));
}

function validarData(valor) {
  const data = texto(valor, 'Data', { max: 10 });
  const d = new Date(`${data}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== data) {
    throw new ErroHttp(400, 'Informe uma data válida.');
  }
  const agora = new Date();
  const hoje = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (data > hoje) throw new ErroHttp(400, 'A data não pode estar no futuro.');
  return data;
}

export function registrarItem(db, usuario, dados, config) {
  if (!['perdido', 'encontrado'].includes(dados.tipo)) {
    throw new ErroHttp(400, 'Escolha se você perdeu ou encontrou o objeto.');
  }
  const achado = dados.tipo === 'encontrado';
  const titulo = texto(dados.titulo, 'Título', { min: 3, max: 80 });
  const descricao = texto(dados.descricao, 'Descrição', { min: 10, max: 600 });
  const categoria = db.prepare('SELECT id FROM categoria WHERE id = ?').get(Number(dados.categoria) || 0);
  const local = db.prepare('SELECT id FROM local WHERE id = ?').get(Number(dados.local) || 0);
  if (!categoria) throw new ErroHttp(400, 'Escolha uma categoria.');
  if (!local) throw new ErroHttp(400, 'Escolha um local.');
  const data = validarData(dados.data);
  const hora = texto(dados.hora, 'Horário', { opcional: true, max: 5 });
  if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new ErroHttp(400, 'Informe um horário válido.');
  const guarda = achado ? texto(dados.localGuarda, 'Onde o objeto está guardado', { min: 3, max: 120 }) : null;
  const reservado = achado ? texto(dados.detalheReservado, 'Detalhe reservado', { opcional: true, max: 200 }) : null;
  const foto = lerFoto(dados.foto);

  const nomeFoto = foto ? salvarFoto(config.pastaFotos, foto) : null;
  db.exec('BEGIN');
  try {
    const r = db.prepare(`INSERT INTO item (usuario_id, categoria_id, local_id, tipo, titulo, descricao,
      detalhe_reservado, local_guarda, data_ocorrencia, hora_ocorrencia) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .run(usuario.id, categoria.id, local.id, dados.tipo, titulo, descricao, reservado, guarda, data, hora);
    const id = Number(r.lastInsertRowid);
    db.prepare('INSERT INTO busca (rowid, titulo, descricao) VALUES (?, ?, ?)').run(id, titulo, descricao);
    if (nomeFoto) db.prepare('INSERT INTO foto (item_id, caminho) VALUES (?, ?)').run(id, nomeFoto);
    gerarSugestoes(db, id);
    db.exec('COMMIT');
    return publico(buscarItem(db, id), usuario);
  } catch (erro) {
    db.exec('ROLLBACK');
    if (nomeFoto) apagarFoto(config.pastaFotos, nomeFoto);
    throw erro;
  }
}

export function detalharItem(db, id, usuario) {
  const item = buscarItem(db, id);
  const dono = ehDono(item, usuario);
  if (item.oculto && !dono && !ehAdmin(usuario)) throw new ErroHttp(404, 'Item não encontrado.');
  const resposta = { ...publico(item, usuario), dono, sugestoes: listarSugestoes(db, item) };
  if (dono) {
    resposta.detalheReservado = item.detalhe_reservado;
    resposta.localGuarda = item.local_guarda;
    resposta.contatos = contatosDoItem(db, item.id);
  } else if (usuario) {
    resposta.minhaSolicitacao = contatoDoUsuario(db, item, usuario.id);
  }
  return resposta;
}

export function devolverItem(db, id, usuario) {
  const item = buscarItem(db, id);
  if (!ehDono(item, usuario) && !ehAdmin(usuario)) {
    throw new ErroHttp(403, 'Somente quem registrou o item pode encerrá-lo.');
  }
  if (item.status === 'devolvido') throw new ErroHttp(409, 'Este item já foi marcado como devolvido.');
  db.prepare("UPDATE item SET status = 'devolvido', atualizado_em = datetime('now') WHERE id = ?").run(item.id);
  db.prepare("UPDATE contato SET status = 'encerrado' WHERE item_id = ? AND status = 'pendente'").run(item.id);
  return publico(buscarItem(db, item.id), usuario);
}

export function meusItens(db, usuario) {
  const itens = db.prepare(`${SELECAO} WHERE i.usuario_id = ? ORDER BY i.id DESC`).all(usuario.id)
    .map((i) => ({
      ...publico(i, usuario),
      oculto: !!i.oculto,
      sugestoes: listarSugestoes(db, i).length,
      pendentes: db.prepare("SELECT COUNT(*) n FROM contato WHERE item_id = ? AND status = 'pendente'").get(i.id).n,
    }));
  const solicitacoes = db.prepare(`SELECT c.item_id AS itemId, i.titulo, c.status, c.resposta,
      CASE WHEN c.status = 'aceito' THEN i.local_guarda END AS localGuarda
    FROM contato c JOIN item i ON i.id = c.item_id
    WHERE c.solicitante_id = ? ORDER BY c.id DESC`).all(usuario.id);
  return { itens, solicitacoes };
}
