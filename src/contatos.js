// Contato mediado: as partes conversam pela plataforma, sem expor e-mail ou telefone.
import { ErroHttp, texto } from './http.js';

const primeiroNome = (nome) => nome.split(' ')[0];

export function contatosDoItem(db, itemId) {
  return db.prepare(`SELECT c.id, c.mensagem, c.resposta, c.status, c.criado_em AS criadoEm, u.nome
    FROM contato c JOIN usuario u ON u.id = c.solicitante_id
    WHERE c.item_id = ? ORDER BY c.id`).all(itemId)
    .map((c) => ({ ...c, nome: primeiroNome(c.nome) }));
}

// O local de guarda só é revelado depois que a solicitação é aceita.
export function contatoDoUsuario(db, item, usuarioId) {
  const c = db.prepare('SELECT status, resposta FROM contato WHERE item_id = ? AND solicitante_id = ?')
    .get(item.id, usuarioId);
  if (!c) return null;
  return { ...c, localGuarda: c.status === 'aceito' ? item.local_guarda : null };
}

export function solicitarContato(db, item, usuario, dados) {
  if (item.oculto) throw new ErroHttp(404, 'Item não encontrado.');
  if (item.usuario_id === usuario.id) throw new ErroHttp(400, 'Este registro é seu.');
  if (item.status === 'devolvido') throw new ErroHttp(409, 'Este item já foi devolvido.');
  const nomeCampo = item.tipo === 'encontrado' ? 'Comprovação' : 'Mensagem';
  const mensagem = texto(dados.mensagem, nomeCampo, { min: 10, max: 400 });
  if (db.prepare('SELECT 1 FROM contato WHERE item_id = ? AND solicitante_id = ?').get(item.id, usuario.id)) {
    throw new ErroHttp(409, 'Você já enviou uma solicitação para este item.');
  }
  db.prepare('INSERT INTO contato (item_id, solicitante_id, mensagem) VALUES (?, ?, ?)')
    .run(item.id, usuario.id, mensagem);
  db.prepare("UPDATE item SET status = 'em_contato', atualizado_em = datetime('now') WHERE id = ?").run(item.id);
  return { status: 'pendente' };
}

export function responderContato(db, contatoId, usuario, dados) {
  const c = db.prepare(`SELECT c.*, i.usuario_id AS dono, i.status AS status_item
    FROM contato c JOIN item i ON i.id = c.item_id WHERE c.id = ?`).get(contatoId);
  if (!c) throw new ErroHttp(404, 'Solicitação não encontrada.');
  if (c.dono !== usuario.id) throw new ErroHttp(403, 'Somente quem registrou o item pode responder.');
  if (c.status !== 'pendente' || c.status_item === 'devolvido') {
    throw new ErroHttp(409, 'Esta solicitação já foi encerrada.');
  }
  if (!['aceito', 'recusado'].includes(dados.decisao)) throw new ErroHttp(400, 'Decisão inválida.');
  const aceito = dados.decisao === 'aceito';
  const resposta = texto(dados.resposta, 'Orientação para a pessoa', { opcional: !aceito, min: 5, max: 400 });
  db.prepare('UPDATE contato SET status = ?, resposta = ? WHERE id = ?').run(dados.decisao, resposta, c.id);
  // Sem solicitações ativas, o item volta a ficar aberto.
  const ativos = db.prepare("SELECT COUNT(*) n FROM contato WHERE item_id = ? AND status IN ('pendente','aceito')")
    .get(c.item_id).n;
  db.prepare("UPDATE item SET status = ?, atualizado_em = datetime('now') WHERE id = ?")
    .run(ativos ? 'em_contato' : 'aberto', c.item_id);
  return { status: dados.decisao };
}
