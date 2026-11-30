// Cria contas e registros de DEMONSTRAÇÃO (dados fictícios). Não use em produção.
import { config } from './config.js';
import { abrirBanco } from './banco.js';
import { cadastrar } from './autenticacao.js';
import { registrarItem } from './itens.js';

const db = abrirBanco(config.caminhoBanco);
if (db.prepare('SELECT COUNT(*) n FROM usuario').get().n > 0) {
  console.log('O banco já possui dados. Nada foi alterado.');
  process.exit(0);
}

const SENHA = 'demo-achou-2026';
cadastrar(db, { nome: 'Administrador Demo', email: 'admin@achou.test', senha: SENHA }, 'admin');
const ana = cadastrar(db, { nome: 'Ana Demo', email: 'ana@achou.test', senha: SENHA });
const bruno = cadastrar(db, { nome: 'Bruno Demo', email: 'bruno@achou.test', senha: SENHA });

const id = (tabela, nome) => db.prepare(`SELECT id FROM ${tabela} WHERE nome = ?`).get(nome).id;
const dia = (atras) => new Date(Date.now() - (atras + 1) * 86400000).toISOString().slice(0, 10);
const novo = (autor, tipo, titulo, categoria, local, atras, descricao, extra = {}) => registrarItem(db, autor, {
  tipo, titulo, descricao, categoria: id('categoria', categoria), local: id('local', local), data: dia(atras), ...extra,
}, config);

novo(bruno, 'encontrado', 'Mochila preta', 'Mochila e bolsa', 'Biblioteca', 1,
  'Mochila preta com zíper azul, deixada sobre uma mesa.',
  { localGuarda: 'Balcão de atendimento da biblioteca', detalheReservado: 'Há um chaveiro vermelho no bolso interno' });
novo(ana, 'perdido', 'Mochila preta com zíper azul', 'Mochila e bolsa', 'Biblioteca', 1,
  'Perdi uma mochila preta com zíper azul na área de estudos.');
novo(ana, 'perdido', 'Garrafa térmica', 'Garrafa', 'Bloco A', 2, 'Garrafa térmica de aço, com um adesivo na lateral.');
novo(bruno, 'encontrado', 'Chaveiro com chaves', 'Chaves', 'Cantina', 3,
  'Chaveiro de borracha com três chaves.', { localGuarda: 'Portaria principal' });

console.log('Dados de demonstração criados. Contas e senha estão em docs/guia-de-operacao.md');
