// Testes automatizados da API, seguindo o plano de testes do relatório (CT01 a CT12).
// CT10 (usabilidade com usuários reais) não pode ser automatizado.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBanco } from '../src/banco.js';
import { criarApp } from '../src/app.js';
import { cadastrar } from '../src/autenticacao.js';

const pasta = mkdtempSync(join(tmpdir(), 'achou-'));
const db = abrirBanco(':memory:');
const servidor = criarApp(db, { pastaFotos: pasta, cookieSeguro: false });
let base;
const SENHA = 'senha-de-teste-123';
const cookies = {};

async function chamar(caminho, { metodo = 'GET', corpo, quem } = {}) {
  const headers = {};
  if (metodo !== 'GET') headers['Content-Type'] = 'application/json';
  if (quem) headers.Cookie = cookies[quem];
  const r = await fetch(base + caminho, { method: metodo, headers, body: metodo === 'GET' ? undefined : JSON.stringify(corpo || {}) });
  const tipo = r.headers.get('content-type') || '';
  return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0], dados: tipo.includes('json') ? await r.json() : null };
}

const png = (bytes) => {
  const b = Buffer.alloc(bytes);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  return `data:image/png;base64,${b.toString('base64')}`;
};
const ontem = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
const mochila = (tipo, extra = {}) => ({
  tipo, titulo: 'Mochila preta', descricao: 'Mochila preta com zíper azul', categoria: 1, local: 3, data: ontem,
  ...(tipo === 'encontrado' ? { localGuarda: 'Balcão da biblioteca' } : {}), ...extra,
});

describe('API do Achou!', () => {
  let encontrado;
  let perdido;

  before(async () => {
    await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${servidor.address().port}`;
    cadastrar(db, { nome: 'Admin Teste', email: 'admin@teste.test', senha: SENHA }, 'admin');
    cookies.admin = (await chamar('/api/sessoes', { metodo: 'POST', corpo: { email: 'admin@teste.test', senha: SENHA } })).cookie;
  });
  after(() => { servidor.close(); rmSync(pasta, { recursive: true, force: true }); });

  it('CT01 cadastro com e-mail e senha válidos autentica o usuário', async () => {
    for (const quem of ['ana', 'bruno']) {
      const r = await chamar('/api/usuarios', { metodo: 'POST', corpo: { nome: quem, email: `${quem}@teste.test`, senha: SENHA } });
      assert.equal(r.status, 201);
      cookies[quem] = r.cookie;
    }
    assert.equal((await chamar('/api/eu', { quem: 'ana' })).dados.usuario.email, 'ana@teste.test');
    assert.notEqual(db.prepare("SELECT senha_hash h FROM usuario WHERE email = 'ana@teste.test'").get().h, SENHA);
  });

  it('CT02 e-mail repetido gera erro e não duplica a conta', async () => {
    const r = await chamar('/api/usuarios', { metodo: 'POST', corpo: { nome: 'Outra', email: 'ANA@teste.test', senha: SENHA } });
    assert.equal(r.status, 409);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM usuario WHERE email = 'ana@teste.test'").get().n, 1);
  });

  it('CT03 registra item com foto de 2 MB e exibe a foto', async () => {
    const r = await chamar('/api/itens', { metodo: 'POST', quem: 'bruno', corpo: mochila('encontrado', { foto: png(2 * 1024 * 1024) }) });
    assert.equal(r.status, 201);
    encontrado = r.dados.id;
    assert.equal((await fetch(base + r.dados.foto)).status, 200);
  });

  it('CT04 recusa foto acima de 5 MB ou em formato inválido', async () => {
    for (const foto of [png(5 * 1024 * 1024 + 1), png(7 * 1024 * 1024), 'data:image/gif;base64,R0lGOD', `data:image/png;base64,${Buffer.from('texto').toString('base64')}`]) {
      const r = await chamar('/api/itens', { metodo: 'POST', quem: 'bruno', corpo: mochila('encontrado', { foto }) });
      assert.ok([400, 413].includes(r.status), `status ${r.status}`);
      assert.match(r.dados.erro, /foto/i);
    }
  });

  it('CT05 busca por texto combinada com filtro de local', async () => {
    await chamar('/api/itens', { metodo: 'POST', quem: 'ana', corpo: mochila('perdido', { titulo: 'Garrafa térmica', descricao: 'Garrafa térmica de aço', categoria: 2, local: 1 }) });
    assert.deepEqual((await chamar('/api/itens?texto=mochi&local=3')).dados.itens.map((i) => i.id), [encontrado]);
    assert.equal((await chamar('/api/itens?texto=mochila&local=1')).dados.itens.length, 0);
    assert.equal((await chamar('/api/itens?texto=termica')).dados.itens.length, 1);
    assert.equal((await chamar('/api/itens?texto=%22%29%2A')).status, 200);
  });

  it('CT09 sugere o item correspondente, ordenado por pontuação', async () => {
    perdido = (await chamar('/api/itens', { metodo: 'POST', quem: 'ana', corpo: mochila('perdido') })).dados.id;
    const s = (await chamar(`/api/itens/${perdido}`)).dados.sugestoes;
    assert.equal(s[0].id, encontrado);
    assert.deepEqual(s.map((x) => x.pontuacao), s.map((x) => x.pontuacao).sort((a, b) => b - a));
  });

  it('CT12 detalhe reservado e local de guarda não aparecem publicamente', async () => {
    const r = await chamar('/api/itens', { metodo: 'POST', quem: 'bruno', corpo: mochila('encontrado', { titulo: 'Carteira', detalheReservado: 'segredo-xyz' }) });
    for (const quem of [undefined, 'ana']) {
      const d = JSON.stringify((await chamar(`/api/itens/${r.dados.id}`, { quem })).dados);
      assert.ok(!d.includes('segredo-xyz') && !d.includes('Balcão'));
    }
    assert.equal((await chamar(`/api/itens/${r.dados.id}`, { quem: 'bruno' })).dados.detalheReservado, 'segredo-xyz');
    assert.equal((await chamar('/api/itens?texto=segredo')).dados.itens.length, 0);
  });

  it('CT07 rotas restritas negam acesso sem autenticação ou permissão', async () => {
    assert.equal((await chamar('/api/itens', { metodo: 'POST', corpo: mochila('perdido') })).status, 401);
    assert.equal((await chamar('/api/meus')).status, 401);
    assert.equal((await chamar('/api/admin/itens', { quem: 'ana' })).status, 403);
    assert.equal((await chamar(`/api/itens/${encontrado}/devolucao`, { metodo: 'POST', quem: 'ana' })).status, 403);
  });

  it('CT06 contato mediado exige comprovação, não duplica e não expõe dados', async () => {
    const url = `/api/itens/${encontrado}/contatos`;
    assert.equal((await chamar(url, { metodo: 'POST', quem: 'ana', corpo: { mensagem: '' } })).status, 400);
    const corpo = { mensagem: 'Tem um chaveiro vermelho no bolso' };
    assert.equal((await chamar(url, { metodo: 'POST', quem: 'ana', corpo })).status, 201);
    assert.equal((await chamar(url, { metodo: 'POST', quem: 'ana', corpo })).status, 409);
    const visaoDono = (await chamar(`/api/itens/${encontrado}`, { quem: 'bruno' })).dados;
    assert.ok(!JSON.stringify(visaoDono).includes('@teste.test'));
    const id = visaoDono.contatos[0].id;
    assert.equal((await chamar(`/api/contatos/${id}`, { metodo: 'PATCH', quem: 'ana', corpo: { decisao: 'aceito', resposta: 'ok, combinado' } })).status, 403);
    assert.equal((await chamar(`/api/contatos/${id}`, { metodo: 'PATCH', quem: 'bruno', corpo: { decisao: 'aceito', resposta: 'Retire no balcão às 18h' } })).status, 200);
    const visaoAna = (await chamar(`/api/itens/${encontrado}`, { quem: 'ana' })).dados;
    assert.equal(visaoAna.minhaSolicitacao.localGuarda, 'Balcão da biblioteca');
  });

  it('CT08 item devolvido sai dos abertos e entra no histórico', async () => {
    assert.equal((await chamar(`/api/itens/${encontrado}/devolucao`, { metodo: 'POST', quem: 'bruno' })).status, 200);
    const abertos = (await chamar('/api/itens')).dados.itens.map((i) => i.id);
    const historico = (await chamar('/api/itens?status=devolvido')).dados.itens.map((i) => i.id);
    assert.ok(!abertos.includes(encontrado) && historico.includes(encontrado));
  });

  it('CT11 administrador oculta, reexibe e remove um registro', async () => {
    const url = `/api/admin/itens/${perdido}`;
    await chamar(url, { metodo: 'PATCH', quem: 'admin', corpo: { oculto: true } });
    assert.equal((await chamar(`/api/itens/${perdido}`)).status, 404);
    assert.ok(!(await chamar('/api/itens')).dados.itens.some((i) => i.id === perdido));
    await chamar(url, { metodo: 'PATCH', quem: 'admin', corpo: { oculto: false } });
    assert.equal((await chamar(`/api/itens/${perdido}`)).status, 200);
    assert.equal((await chamar(url, { metodo: 'DELETE', quem: 'admin' })).status, 200);
    assert.equal((await chamar(`/api/itens/${perdido}`)).status, 404);
  });

  it('foto de documento não é exibida a visitantes', async () => {
    const r = await chamar('/api/itens', { metodo: 'POST', quem: 'bruno', corpo: mochila('encontrado', { titulo: 'Documento', categoria: 6, foto: png(100) }) });
    const dono = (await chamar(`/api/itens/${r.dados.id}`, { quem: 'bruno' })).dados.foto;
    assert.equal((await chamar(`/api/itens/${r.dados.id}`)).dados.foto, null);
    assert.equal((await fetch(base + dono)).status, 404);
  });
});
