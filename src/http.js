// Funções auxiliares para requisições, respostas e validação.
export class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

const LIMITE_CORPO = 8 * 1024 * 1024;

export async function lerJson(req) {
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) {
    throw new ErroHttp(415, 'Envie os dados em formato JSON.');
  }
  const partes = [];
  let tamanho = 0;
  for await (const parte of req) {
    tamanho += parte.length;
    // Continua lendo (sem guardar) para conseguir responder com o aviso.
    if (tamanho <= LIMITE_CORPO) partes.push(parte);
  }
  if (tamanho > LIMITE_CORPO) throw new ErroHttp(413, 'A foto deve ter no máximo 5 MB.');
  try {
    const corpo = JSON.parse(Buffer.concat(partes).toString('utf8') || '{}');
    if (corpo === null || typeof corpo !== 'object') throw new Error();
    return corpo;
  } catch {
    throw new ErroHttp(400, 'JSON inválido.');
  }
}

export function responder(res, status, dados, cabecalhos = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...cabecalhos });
  res.end(JSON.stringify(dados));
}

// Valida um campo de texto e devolve o valor sem espaços nas pontas.
export function texto(valor, nome, { min = 1, max = 200, opcional = false } = {}) {
  const v = typeof valor === 'string' ? valor.trim() : '';
  if (!v && opcional) return null;
  if (v.length < min) {
    throw new ErroHttp(400, min > 1 ? `${nome}: escreva ao menos ${min} caracteres.` : `${nome} é obrigatório.`);
  }
  if (v.length > max) throw new ErroHttp(400, `${nome}: use no máximo ${max} caracteres.`);
  return v;
}
