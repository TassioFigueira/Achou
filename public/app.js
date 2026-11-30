// Interface do Achou! (JavaScript puro). O texto dos usuários é sempre
// inserido como texto, nunca como HTML, o que evita injeção de código.
const tela = document.querySelector('#tela');
const aviso = document.querySelector('#aviso');
let usuario = null;
let opcoes = null;
let destinoAposLogin = '#/';

// Cria elementos: h('p', { class: 'x' }, 'texto', outroElemento)
function h(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (nome.startsWith('on')) e.addEventListener(nome.slice(2), valor);
    else if (valor !== false && valor != null) e.setAttribute(nome, valor === true ? '' : valor);
  }
  e.append(...filhos.flat().filter((f) => f !== null && f !== false && f !== undefined));
  return e;
}

async function api(caminho, metodo = 'GET', corpo) {
  const r = await fetch(`/api${caminho}`, {
    method: metodo,
    headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: metodo === 'GET' ? undefined : JSON.stringify(corpo || {}),
  });
  const dados = await r.json();
  if (!r.ok) throw new Error(dados.erro || 'Não foi possível concluir.');
  return dados;
}

function mostrarAviso(mensagem, sucesso = false) {
  aviso.textContent = mensagem;
  aviso.className = sucesso ? 'sucesso' : '';
  aviso.hidden = !mensagem;
  if (mensagem) aviso.scrollIntoView({ block: 'nearest' });
}

// Formulário que bloqueia o botão durante o envio (evita envio duplicado).
function formulario(campos, rotuloBotao, enviar) {
  const botao = h('button', { type: 'submit' }, rotuloBotao);
  const f = h('form', { novalidate: true }, campos, botao);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    botao.disabled = true;
    mostrarAviso('');
    try { await enviar(Object.fromEntries(new FormData(f)), f); }
    catch (erro) { mostrarAviso(erro.message); botao.disabled = false; }
  });
  return f;
}

const campo = (rotulo, controle, ajuda) => h('label', {}, rotulo, ajuda && h('span', { class: 'ajuda' }, ajuda), controle);
const seletor = (nome, lista, vazio) => h('select', { name: nome, 'aria-label': vazio },
  h('option', { value: '' }, vazio), lista.map((o) => h('option', { value: o.id }, o.nome)));
const dataBr = (d) => d.split('-').reverse().join('/');
const rotuloTipo = (t) => (t === 'perdido' ? 'Perdido' : 'Encontrado');
const rotuloStatus = { aberto: 'Aberto', em_contato: 'Em contato', devolvido: 'Devolvido' };
const rotuloPedido = { pendente: 'Aguardando resposta', aceito: 'Aceita', recusado: 'Recusada', encerrado: 'Encerrada' };
const selo = (tipo) => h('span', { class: `selo ${tipo}` }, rotuloTipo(tipo));

function cartaoItem(item, extra) {
  return h('a', { class: 'cartao', href: `#/item/${item.id}` },
    item.foto ? h('img', { class: 'miniatura', src: item.foto, alt: '' }) : h('span', { class: 'miniatura' }, 'sem foto'),
    h('span', {}, h('strong', {}, item.titulo), h('br'), `${item.local} · ${dataBr(item.data)}`, h('br'),
      selo(item.tipo), item.status !== 'aberto' && h('span', { class: 'selo neutro' }, rotuloStatus[item.status]),
      extra && h('span', {}, h('br'), extra)));
}

function pedirLogin(mensagem) {
  destinoAposLogin = location.hash || '#/';
  return h('div', { class: 'caixa' }, h('p', {}, mensagem), h('a', { class: 'botao', href: '#/entrar' }, 'Entrar ou criar conta'));
}

async function telaInicial() {
  const lista = h('div', { 'aria-live': 'polite' });
  const filtros = h('form', {},
    h('input', { name: 'texto', type: 'search', placeholder: 'Buscar por objeto, cor, marca...', 'aria-label': 'Buscar' }),
    h('div', { class: 'escolhas' }, [['', 'Todos'], ['perdido', 'Perdidos'], ['encontrado', 'Encontrados']].map(([v, r]) =>
      h('label', {}, h('input', { type: 'radio', name: 'tipo', value: v, checked: v === '' }), r))),
    h('div', { class: 'filtros' }, seletor('categoria', opcoes.categorias, 'Todas as categorias'),
      seletor('local', opcoes.locais, 'Todos os locais'), h('input', { type: 'date', name: 'data', 'aria-label': 'Data' })),
    h('div', { class: 'escolhas' }, h('label', {}, h('input', { type: 'checkbox', name: 'status', value: 'devolvido' }), 'Ver itens já devolvidos')));
  let pedido = 0;
  async function atualizar() {
    const numero = ++pedido;
    const parametros = new URLSearchParams([...new FormData(filtros)].filter(([, v]) => v));
    const { itens } = await api(`/itens?${parametros}`);
    if (numero !== pedido) return; // ignora respostas antigas
    lista.replaceChildren(...(itens.length ? itens.map((i) => cartaoItem(i)) : [h('p', {}, 'Nenhum item encontrado com esses filtros.')]));
  }
  filtros.addEventListener('input', () => atualizar().catch((e) => mostrarAviso(e.message)));
  filtros.addEventListener('submit', (e) => e.preventDefault());
  tela.replaceChildren(h('h1', {}, 'Achados e perdidos da universidade'),
    h('p', {}, 'Procure um objeto ou registre o que você perdeu ou encontrou.'),
    h('p', {}, h('a', { class: 'botao', href: '#/registrar' }, '+ Registrar item')), filtros, h('h2', {}, 'Registros'), lista);
  await atualizar();
}

function telaEntrar() {
  const concluir = (r) => { usuario = r.usuario; const d = destinoAposLogin; destinoAposLogin = '#/'; location.hash = d === '#/entrar' ? '#/' : d; };
  const senha = (auto) => h('input', { name: 'senha', type: 'password', autocomplete: auto });
  const email = () => h('input', { name: 'email', type: 'email', autocomplete: 'email' });
  tela.replaceChildren(h('h1', {}, 'Entrar'),
    formulario([campo('E-mail', email()), campo('Senha', senha('current-password'))], 'Entrar',
      async (d) => concluir(await api('/sessoes', 'POST', d))),
    h('h2', {}, 'Criar conta'),
    formulario([campo('Nome', h('input', { name: 'nome', autocomplete: 'name' })), campo('E-mail', email()),
      campo('Senha', senha('new-password'), 'Use ao menos 8 caracteres. Seu e-mail não é mostrado a outras pessoas.')],
    'Criar conta', async (d) => concluir(await api('/usuarios', 'POST', d))));
}

const lerArquivo = (arquivo) => new Promise((ok, falha) => {
  const leitor = new FileReader();
  leitor.onload = () => ok(leitor.result);
  leitor.onerror = () => falha(new Error('Não foi possível ler a foto.'));
  leitor.readAsDataURL(arquivo);
});

function telaRegistrar() {
  if (!usuario) return tela.replaceChildren(h('h1', {}, 'Novo registro'), pedirLogin('Para registrar um item, entre na sua conta.'));
  const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  // Nenhuma opção vem marcada: a pessoa precisa escolher.
  const tipo = h('fieldset', {}, h('legend', {}, 'O que aconteceu?'), h('div', { class: 'escolhas' },
    [['perdido', 'Perdi um item'], ['encontrado', 'Encontrei um item']].map(([v, r]) =>
      h('label', {}, h('input', { type: 'radio', name: 'tipo', value: v }), r))));
  const soAchado = h('div', { hidden: true },
    campo('Onde o objeto está guardado agora?', h('input', { name: 'localGuarda', maxlength: 120 }),
      'Só será mostrado à pessoa cuja solicitação você aceitar.'),
    h('p'),
    campo('Detalhe reservado (opcional)', h('input', { name: 'detalheReservado', maxlength: 200 }),
      'Característica que só o dono conhece. Apenas você verá, para comparar com a resposta de quem pedir o item.'));
  tipo.addEventListener('change', (e) => { soAchado.hidden = e.target.value !== 'encontrado'; });
  tela.replaceChildren(h('h1', {}, 'Novo registro'), formulario([
    tipo,
    campo('Título', h('input', { name: 'titulo', maxlength: 80, placeholder: 'Ex.: Carteira de couro marrom' })),
    campo('Categoria', seletor('categoria', opcoes.categorias, 'Escolha a categoria'), 'Fotos de documentos não são exibidas publicamente.'),
    campo('Local', seletor('local', opcoes.locais, 'Escolha o local')),
    campo('Data', h('input', { name: 'data', type: 'date', max: hoje, value: hoje })),
    campo('Horário aproximado (opcional)', h('input', { name: 'hora', type: 'time' })),
    campo('Descrição', h('textarea', { name: 'descricao', maxlength: 600 }), 'Cor, marca e outras características visíveis.'),
    campo('Foto (opcional)', h('input', { name: 'arquivo', type: 'file', accept: 'image/png,image/jpeg' }), 'JPG ou PNG, até 5 MB.'),
    soAchado,
  ], 'Publicar item', async (dados, f) => {
    const arquivo = f.elements.arquivo.files[0];
    delete dados.arquivo;
    if (arquivo && arquivo.size > 5 * 1024 * 1024) throw new Error('A foto deve ter no máximo 5 MB.');
    if (arquivo) dados.foto = await lerArquivo(arquivo);
    const item = await api('/itens', 'POST', dados);
    location.hash = `#/publicado/${item.id}`;
  }));
}

async function telaPublicado(id) {
  const item = await api(`/itens/${id}`);
  tela.replaceChildren(h('h1', {}, 'Item publicado'), cartaoItem(item),
    h('div', { class: 'caixa' }, h('strong', {}, 'O que acontece agora?'),
      h('p', {}, 'Seu registro já aparece na busca. Quando alguém enviar uma solicitação, ela aparecerá em Meus itens, onde você poderá aceitar ou recusar.'),
      h('p', {}, item.sugestoes.length ? `Encontramos ${item.sugestoes.length} item(ns) parecido(s). Abra seu registro para conferir.` : 'Ainda não há itens parecidos.')),
    h('div', { class: 'acoes' }, h('a', { class: 'botao', href: `#/item/${item.id}` }, 'Ver meu registro'),
      h('a', { class: 'botao secundario', href: '#/meus' }, 'Ir para Meus itens')));
}

function respostaContato(contato) {
  const orientacao = h('textarea', { name: 'resposta', maxlength: 400, 'aria-label': 'Orientação para a pessoa' });
  async function decidir(decisao) {
    try {
      await api(`/contatos/${contato.id}`, 'PATCH', { decisao, resposta: orientacao.value });
      await desenhar();
      mostrarAviso('Resposta enviada.', true);
    } catch (e) { mostrarAviso(e.message); }
  }
  return h('div', {}, campo('Orientação para a pessoa', orientacao, 'Ao aceitar, explique como e quando será a retirada ou a entrega.'),
    h('div', { class: 'acoes' }, h('button', { type: 'button', onclick: () => decidir('aceito') }, 'Aceitar'),
      h('button', { type: 'button', class: 'secundario', onclick: () => decidir('recusado') }, 'Recusar')));
}

// Fica separada dos cartões e pede confirmação, para evitar toque acidental.
function areaDevolucao(item) {
  const area = h('div', { class: 'area-devolucao' });
  const inicial = () => area.replaceChildren(h('p', { class: 'ajuda' }, 'O objeto já voltou ao dono?'),
    h('button', { type: 'button', class: 'secundario', onclick: confirmar }, 'Marcar como devolvido'));
  const confirmar = () => area.replaceChildren(h('p', {}, 'Confirma a devolução? O registro será encerrado.'),
    h('div', { class: 'acoes' }, h('button', {
      type: 'button',
      onclick: async () => {
        try { await api(`/itens/${item.id}/devolucao`, 'POST'); await desenhar(); mostrarAviso('Item marcado como devolvido.', true); }
        catch (e) { mostrarAviso(e.message); }
      },
    }, 'Sim, foi devolvido'), h('button', { type: 'button', class: 'secundario', onclick: inicial }, 'Cancelar')));
  inicial();
  return area;
}

function blocoSolicitacao(item) {
  if (item.status === 'devolvido') return h('div', { class: 'caixa' }, 'Este item já foi devolvido.');
  const achado = item.tipo === 'encontrado';
  if (!usuario) return pedirLogin(achado ? 'Este item é seu? Entre para solicitar.' : 'Encontrou este objeto? Entre para avisar.');
  const pedido = item.minhaSolicitacao;
  if (pedido) {
    return h('div', { class: 'caixa' }, h('strong', {}, `Solicitação enviada: ${rotuloPedido[pedido.status].toLowerCase()}`),
      pedido.status === 'pendente' && h('p', {}, 'Quem registrou o item vai analisar. A resposta aparece aqui e em Meus itens.'),
      pedido.resposta && h('p', {}, `Orientação: ${pedido.resposta}`),
      pedido.localGuarda && h('p', {}, `Local onde o objeto está: ${pedido.localGuarda}`),
      h('div', { class: 'acoes' }, h('button', { type: 'button', disabled: true }, 'Solicitação enviada')));
  }
  const abrir = h('button', { type: 'button' }, achado ? 'Este item é meu' : 'Encontrei este objeto');
  const bloco = h('div', {}, abrir);
  abrir.addEventListener('click', () => bloco.replaceChildren(h('div', { class: 'caixa' },
    h('p', {}, 'O contato é feito pelo Achou!. Seu e-mail não é compartilhado. Quem registrou o item verá seu primeiro nome e a mensagem abaixo.'),
    achado && h('p', {}, 'O local de retirada é informado somente se a solicitação for aceita.'),
    formulario([campo(achado ? 'Como você comprova que é seu?' : 'Conte onde o objeto está e como combinar a entrega',
      h('textarea', { name: 'mensagem', maxlength: 400 }),
      achado ? 'Cite uma característica que não aparece no anúncio.' : 'Não inclua dados pessoais desnecessários.')],
    'Enviar solicitação', async (d) => {
      await api(`/itens/${item.id}/contatos`, 'POST', d);
      await desenhar();
      mostrarAviso('Solicitação enviada. Acompanhe a resposta aqui ou em Meus itens.', true);
    }))));
  return bloco;
}

async function telaItem(id) {
  const item = await api(`/itens/${id}`);
  const partes = [
    item.foto && h('img', { class: 'grande', src: item.foto, alt: `Foto de ${item.titulo}` }),
    h('h1', {}, item.titulo), h('p', {}, selo(item.tipo), h('span', { class: 'selo neutro' }, rotuloStatus[item.status])),
    h('p', {}, `Categoria: ${item.categoria}`, h('br'), `Local: ${item.local}`, h('br'), `Data: ${dataBr(item.data)}${item.hora ? ` às ${item.hora}` : ''}`),
    h('p', {}, item.descricao),
  ];
  if (item.dono) {
    partes.push(item.tipo === 'encontrado' && h('div', { class: 'caixa' }, h('strong', {}, 'Visível somente para você'),
      h('p', {}, `Detalhe reservado: ${item.detalheReservado || 'não informado'}`),
      h('p', {}, `Guardado em: ${item.localGuarda}`)),
    h('h2', {}, 'Solicitações recebidas'),
    item.contatos.length ? item.contatos.map((c) => h('div', { class: 'cartao' },
      h('strong', {}, c.nome), ` · ${rotuloPedido[c.status]}`, h('p', {}, c.mensagem),
      c.resposta && h('p', {}, `Sua orientação: ${c.resposta}`),
      c.status === 'pendente' && item.status !== 'devolvido' && respostaContato(c)))
      : h('p', {}, 'Nenhuma solicitação até agora.'));
  } else partes.push(blocoSolicitacao(item));
  if (item.sugestoes.length) {
    partes.push(h('h2', {}, 'Itens parecidos'), item.sugestoes.map((s) => h('a', { class: 'cartao', href: `#/item/${s.id}` },
      h('span', {}, h('strong', {}, s.titulo), h('br'), selo(s.tipo), `Compatibilidade ${s.compatibilidade}`))));
  }
  if (item.dono && item.status !== 'devolvido') partes.push(areaDevolucao(item));
  tela.replaceChildren(...partes.flat().filter(Boolean));
}

async function telaMeus(aba = 'abertos') {
  if (!usuario) return tela.replaceChildren(h('h1', {}, 'Meus itens'), pedirLogin('Entre para acompanhar seus registros.'));
  const { itens, solicitacoes } = await api('/meus');
  const devolvidos = aba === 'devolvidos';
  const lista = itens.filter((i) => (i.status === 'devolvido') === devolvidos);
  const resumo = (i) => {
    if (i.oculto) return 'Ocultado pela moderação.';
    if (i.status === 'devolvido') return 'Registro encerrado.';
    if (i.pendentes) return `Ação necessária: responder ${i.pendentes} solicitação(ões).`;
    const s = i.sugestoes ? `Há ${i.sugestoes} item(ns) parecido(s) para conferir.` : 'Ainda não há itens parecidos.';
    return `${s} ${i.status === 'em_contato' ? 'Combine a entrega e depois encerre o registro.' : 'Nenhuma solicitação recebida.'}`;
  };
  tela.replaceChildren(h('h1', {}, 'Meus itens'),
    h('div', { class: 'acoes' }, h('a', { class: `botao ${devolvidos ? 'secundario' : ''}`, href: '#/meus' }, 'Abertos'),
      h('a', { class: `botao ${devolvidos ? '' : 'secundario'}`, href: '#/meus/devolvidos' }, 'Devolvidos')), h('p'),
    ...(lista.length ? lista.map((i) => cartaoItem(i, resumo(i))) : [h('p', {}, 'Nenhum registro nesta lista.')]),
    h('h2', {}, 'Solicitações que enviei'),
    ...(solicitacoes.length ? solicitacoes.map((s) => h('div', { class: 'cartao' },
      h('a', { href: `#/item/${s.itemId}` }, s.titulo), ` · ${rotuloPedido[s.status]}`,
      s.resposta && h('p', {}, `Orientação: ${s.resposta}`), s.localGuarda && h('p', {}, `Local onde o objeto está: ${s.localGuarda}`)))
      : [h('p', {}, 'Você ainda não enviou solicitações.')]));
}

async function telaModeracao() {
  const { itens } = await api('/admin/itens');
  const agir = async (acao) => { try { await acao(); await desenhar(); } catch (e) { mostrarAviso(e.message); } };
  tela.replaceChildren(h('h1', {}, 'Moderação'), ...itens.map((i) => {
    const remover = h('button', { type: 'button', class: 'perigo' }, 'Remover');
    remover.addEventListener('click', () => {
      if (remover.dataset.confirmar) agir(() => api(`/admin/itens/${i.id}`, 'DELETE'));
      else { remover.dataset.confirmar = '1'; remover.textContent = 'Confirmar remoção definitiva'; }
    });
    return h('div', { class: 'cartao' }, h('strong', {}, i.titulo), h('br'), selo(i.tipo),
      `${rotuloStatus[i.status]} · por ${i.autor}${i.oculto ? ' · OCULTO' : ''}`,
      h('div', { class: 'acoes' }, h('button', {
        type: 'button', class: 'secundario', onclick: () => agir(() => api(`/admin/itens/${i.id}`, 'PATCH', { oculto: !i.oculto })),
      }, i.oculto ? 'Reexibir' : 'Ocultar'), remover));
  }));
}

function menu() {
  document.querySelector('#menu').replaceChildren(...[
    h('a', { href: '#/' }, 'Buscar'), h('a', { href: '#/registrar' }, 'Registrar item'), h('a', { href: '#/meus' }, 'Meus itens'),
    usuario?.papel === 'admin' && h('a', { href: '#/moderacao' }, 'Moderação'),
    usuario ? h('button', {
      type: 'button', class: 'link',
      onclick: async () => { await api('/sessoes', 'DELETE'); usuario = null; if (location.hash === '#/') desenhar(); else location.hash = '#/'; },
    }, `Sair (${usuario.nome.split(' ')[0]})`) : h('a', { href: '#/entrar' }, 'Entrar'),
  ].filter(Boolean));
}

async function desenhar() {
  const [, pagina = '', parametro] = location.hash.split('/');
  mostrarAviso('');
  menu();
  const paginas = {
    '': telaInicial, entrar: telaEntrar, registrar: telaRegistrar, publicado: () => telaPublicado(Number(parametro)),
    item: () => telaItem(Number(parametro)), meus: () => telaMeus(parametro), moderacao: telaModeracao,
  };
  try { await (paginas[pagina] || telaInicial)(); }
  catch (e) { tela.replaceChildren(); mostrarAviso(e.message); }
}

window.addEventListener('hashchange', () => { desenhar(); window.scrollTo(0, 0); });
[{ usuario }, opcoes] = await Promise.all([api('/eu'), api('/opcoes')]);
await desenhar();
