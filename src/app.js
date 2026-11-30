// Servidor HTTP: rotas da API REST e arquivos da interface.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroHttp, lerJson, responder } from './http.js';
import * as auth from './autenticacao.js';
import * as itens from './itens.js';
import { solicitarContato, responderContato } from './contatos.js';
import * as moderacao from './moderacao.js';

const PUBLICO = fileURLToPath(new URL('../public/', import.meta.url));
// Lista fechada de arquivos da interface, o que evita acesso a outras pastas.
const ARQUIVOS = { '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/estilo.css': 'estilo.css' };
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };

export function criarApp(db, config) {
  const rotas = [];
  const rota = (metodo, padrao, acao) => rotas.push({ metodo, padrao, acao });
  const logado = (ctx) => auth.exigirLogin(ctx.usuario);
  const admin = (ctx) => moderacao.exigirAdmin(logado(ctx));

  rota('GET', /^\/api\/opcoes$/, () => ({
    categorias: db.prepare('SELECT id, nome FROM categoria ORDER BY id').all(),
    locais: db.prepare('SELECT id, nome FROM local ORDER BY id').all(),
  }));
  rota('GET', /^\/api\/eu$/, (ctx) => ({ usuario: ctx.usuario }));
  rota('POST', /^\/api\/usuarios$/, async (ctx) => {
    const usuario = auth.cadastrar(db, await ctx.corpo());
    return { status: 201, cookie: auth.criarSessao(db, usuario.id, config), dados: { usuario } };
  });
  rota('POST', /^\/api\/sessoes$/, async (ctx) => {
    const usuario = auth.entrar(db, await ctx.corpo());
    return { status: 201, cookie: auth.criarSessao(db, usuario.id, config), dados: { usuario } };
  });
  rota('DELETE', /^\/api\/sessoes$/, (ctx) => ({ cookie: auth.encerrarSessao(db, ctx.req, config), dados: {} }));

  rota('GET', /^\/api\/itens$/, (ctx) => ({ itens: itens.listarItens(db, ctx.url.searchParams) }));
  rota('POST', /^\/api\/itens$/, async (ctx) => {
    const usuario = logado(ctx);
    return { status: 201, dados: itens.registrarItem(db, usuario, await ctx.corpo(), config) };
  });
  rota('GET', /^\/api\/itens\/(\d+)$/, (ctx, id) => itens.detalharItem(db, id, ctx.usuario));
  rota('POST', /^\/api\/itens\/(\d+)\/contatos$/, async (ctx, id) => {
    const usuario = logado(ctx);
    const dados = await ctx.corpo();
    return { status: 201, dados: solicitarContato(db, itens.buscarItem(db, id), usuario, dados) };
  });
  rota('PATCH', /^\/api\/contatos\/(\d+)$/, async (ctx, id) => {
    const usuario = logado(ctx);
    return responderContato(db, id, usuario, await ctx.corpo());
  });
  rota('POST', /^\/api\/itens\/(\d+)\/devolucao$/, async (ctx, id) => {
    const usuario = logado(ctx);
    await ctx.corpo();
    return itens.devolverItem(db, id, usuario);
  });
  rota('GET', /^\/api\/meus$/, (ctx) => itens.meusItens(db, logado(ctx)));

  rota('GET', /^\/api\/admin\/itens$/, (ctx) => { admin(ctx); return { itens: moderacao.listarTodos(db) }; });
  rota('PATCH', /^\/api\/admin\/itens\/(\d+)$/, async (ctx, id) => {
    admin(ctx);
    return moderacao.ocultarItem(db, id, (await ctx.corpo()).oculto);
  });
  rota('DELETE', /^\/api\/admin\/itens\/(\d+)$/, (ctx, id) => { admin(ctx); return moderacao.removerItem(db, id, config); });

  async function enviarArquivo(res, caminho) {
    const conteudo = await readFile(caminho);
    res.writeHead(200, { 'Content-Type': `${TIPOS[extname(caminho)]}; charset=utf-8` });
    res.end(conteudo);
  }

  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');
    try {
      const url = new URL(req.url, 'http://localhost');
      const usuario = auth.usuarioDaRequisicao(db, req);

      const foto = /^\/fotos\/(\d+)$/.exec(url.pathname);
      if (foto && req.method === 'GET') {
        const registro = db.prepare('SELECT item_id, caminho FROM foto WHERE id = ?').get(foto[1]);
        const item = registro && itens.buscarItem(db, registro.item_id);
        if (!item || !itens.podeVerFoto(item, usuario)) throw new ErroHttp(404, 'Foto não disponível.');
        return await enviarArquivo(res, join(config.pastaFotos, registro.caminho));
      }
      if (req.method === 'GET' && Object.hasOwn(ARQUIVOS, url.pathname)) {
        return await enviarArquivo(res, join(PUBLICO, ARQUIVOS[url.pathname]));
      }
      for (const r of rotas) {
        const achado = r.metodo === req.method && r.padrao.exec(url.pathname);
        if (!achado) continue;
        const ctx = { req, url, usuario, corpo: () => lerJson(req) };
        const saida = await r.acao(ctx, ...achado.slice(1).map(Number));
        if (saida.dados !== undefined) {
          return responder(res, saida.status || 200, saida.dados, saida.cookie ? { 'Set-Cookie': saida.cookie } : {});
        }
        return responder(res, 200, saida);
      }
      throw new ErroHttp(404, 'Página não encontrada.');
    } catch (erro) {
      if (!(erro instanceof ErroHttp)) console.error(erro);
      const status = erro instanceof ErroHttp ? erro.status : 500;
      responder(res, status, { erro: status === 500 ? 'Erro interno. Tente novamente.' : erro.message });
    }
  });
}
