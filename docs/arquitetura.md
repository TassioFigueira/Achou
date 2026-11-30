# Arquitetura

Aplicação cliente-servidor com API REST.

```mermaid
flowchart TD
  U([Usuário no navegador]) --> W[Interface web: HTML, CSS e JavaScript]
  W -->|API REST em JSON| A[Rotas: app.js]
  subgraph Servidor Node.js
    A --> AU[autenticacao.js]
    A --> I[itens.js]
    A --> C[contatos.js]
    A --> M[moderacao.js]
    I --> S[correspondencia.js]
    I --> F[fotos.js]
  end
  AU --> DB[(SQLite)]
  I --> DB
  C --> DB
  M --> DB
  S --> DB
  F --> D[(Pasta de fotos)]
```

## Rotas da API

| Método e rota | Função | Acesso |
|---|---|---|
| GET /api/opcoes | categorias e locais | público |
| POST /api/usuarios | criar conta | público |
| POST e DELETE /api/sessoes | entrar e sair | público |
| GET /api/eu | usuário atual | público |
| GET /api/itens | busca com filtros | público |
| POST /api/itens | registrar item | usuário |
| GET /api/itens/:id | detalhe e sugestões | público |
| POST /api/itens/:id/contatos | solicitar contato | usuário |
| PATCH /api/contatos/:id | aceitar ou recusar | autor do registro |
| POST /api/itens/:id/devolucao | marcar devolução | autor ou administrador |
| GET /api/meus | meus itens e solicitações | usuário |
| GET /api/admin/itens | listar tudo | administrador |
| PATCH e DELETE /api/admin/itens/:id | ocultar ou remover | administrador |

## Mudança em relação à proposta da Entrega 1

A proposta previa React, TypeScript e PostgreSQL. O MVP usa Node.js com JavaScript, SQLite (módulo `node:sqlite`) e interface sem framework. A troca elimina a instalação de dependências e de um servidor de banco, o que simplifica a execução e a avaliação. A migração para PostgreSQL continua sendo uma evolução possível.
