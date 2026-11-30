// Sugestão de itens correspondentes: mesma regra validada na prova de conceito.
// 50% similaridade textual + 20% categoria + 20% local + 10% datas próximas.
const IGNORADAS = ['perto', 'perdi', 'perdido', 'perdida', 'achei', 'encontrado', 'encontrada', 'esquecido', 'esquecida', 'com', 'uma', 'que', 'das', 'dos'];
export const PONTUACAO_MINIMA = 0.3;

export function palavras(frase) {
  return new Set(
    String(frase).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .split(/\W+/).filter((p) => p.length > 2 && !IGNORADAS.includes(p)),
  );
}

export function jaccard(a, b) {
  const comuns = [...a].filter((x) => b.has(x)).length;
  return comuns / (a.size + b.size - comuns || 1);
}

export function pontuar(perdido, encontrado) {
  const dias = Math.abs(new Date(perdido.data_ocorrencia) - new Date(encontrado.data_ocorrencia)) / 86400000;
  const similaridade = jaccard(
    palavras(`${perdido.titulo} ${perdido.descricao}`),
    palavras(`${encontrado.titulo} ${encontrado.descricao}`),
  );
  return 0.5 * similaridade
    + 0.2 * (perdido.categoria_id === encontrado.categoria_id)
    + 0.2 * (perdido.local_id === encontrado.local_id)
    + 0.1 * (dias <= 7);
}

// Calcula e grava as sugestões de um item recém-registrado.
export function gerarSugestoes(db, itemId) {
  const item = db.prepare('SELECT * FROM item WHERE id = ?').get(itemId);
  const oposto = item.tipo === 'perdido' ? 'encontrado' : 'perdido';
  const candidatos = db.prepare(`SELECT * FROM item WHERE tipo = ? AND categoria_id = ?
    AND status <> 'devolvido' AND oculto = 0`).all(oposto, item.categoria_id);
  const gravar = db.prepare(`INSERT OR REPLACE INTO sugestao
    (item_perdido_id, item_encontrado_id, pontuacao) VALUES (?, ?, ?)`);
  for (const outro of candidatos) {
    const [p, e] = item.tipo === 'perdido' ? [item, outro] : [outro, item];
    const pontos = pontuar(p, e);
    if (pontos >= PONTUACAO_MINIMA) gravar.run(p.id, e.id, pontos);
  }
}

export function listarSugestoes(db, item, limite = 3) {
  const [meu, outro] = item.tipo === 'perdido'
    ? ['item_perdido_id', 'item_encontrado_id'] : ['item_encontrado_id', 'item_perdido_id'];
  return db.prepare(`SELECT i.id, i.titulo, i.tipo, s.pontuacao FROM sugestao s
    JOIN item i ON i.id = s.${outro}
    WHERE s.${meu} = ? AND i.oculto = 0 AND i.status <> 'devolvido'
    ORDER BY s.pontuacao DESC LIMIT ?`).all(item.id, limite)
    .map((s) => ({ ...s, compatibilidade: s.pontuacao >= 0.6 ? 'alta' : 'média' }));
}
