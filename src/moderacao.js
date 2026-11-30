// Ações do administrador: listar, ocultar, reexibir e remover registros.
import { ErroHttp } from './http.js';
import { buscarItem } from './itens.js';
import { apagarFoto } from './fotos.js';

export function exigirAdmin(usuario) {
  if (usuario.papel !== 'admin') throw new ErroHttp(403, 'Acesso restrito ao administrador.');
}

export function listarTodos(db) {
  return db.prepare(`SELECT i.id, i.titulo, i.tipo, i.status, i.oculto, u.nome AS autor
    FROM item i JOIN usuario u ON u.id = i.usuario_id ORDER BY i.id DESC`).all()
    .map((i) => ({ ...i, oculto: !!i.oculto }));
}

export function ocultarItem(db, id, oculto) {
  const item = buscarItem(db, id);
  if (typeof oculto !== 'boolean') throw new ErroHttp(400, 'Informe se o item deve ficar oculto.');
  db.prepare('UPDATE item SET oculto = ? WHERE id = ?').run(oculto ? 1 : 0, item.id);
  return { id: item.id, oculto };
}

export function removerItem(db, id, config) {
  const item = buscarItem(db, id);
  db.prepare('DELETE FROM busca WHERE rowid = ?').run(item.id);
  db.prepare('DELETE FROM item WHERE id = ?').run(item.id);
  if (item.foto_caminho) apagarFoto(config.pastaFotos, item.foto_caminho);
  return { removido: item.id };
}
