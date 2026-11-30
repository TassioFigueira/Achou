# Achou!

Sistema web de achados e perdidos para a comunidade universitária. MVP desenvolvido na disciplina Hands On Work X (Análise e Desenvolvimento de Sistemas, UNIVALI, 2026).

![Página inicial](docs/imagens/01-inicio.png)

## Como executar

Requisito: [Node.js](https://nodejs.org) 22.13 ou superior. **Não há dependências para instalar.**

| Sistema | Com dados de demonstração | Banco vazio |
|---|---|---|
| Windows | duplo clique em `demonstracao.bat` | `iniciar.bat` |
| Linux ou macOS | `sh demonstracao.sh` | `sh iniciar.sh` |
| Terminal (qualquer sistema) | `npm run seed` e depois `npm start` | `npm start` |

Depois, abra <http://localhost:3000>. As contas de demonstração estão no [guia de operação](docs/guia-de-operacao.md).

## Funcionalidades

- Cadastro e login, com senha armazenada em hash
- Registro de objetos perdidos e encontrados, com foto
- Busca por texto e filtros de tipo, categoria, local e data
- Contato mediado, sem exibir e-mail ou telefone
- Detalhe reservado e local de guarda protegidos
- Sugestão de itens correspondentes
- Marcação de devolução e histórico
- Moderação por administrador

Não implementado: aviso por e-mail (prioridade desejável no backlog).

## Testes

```
npm test        # testes automatizados da API
npm run poc     # prova de conceito
```

## Estrutura

```
banco/     script do banco de dados (esquema.sql)
src/       servidor e API (Node.js)
public/    interface web (HTML, CSS e JavaScript)
testes/    testes automatizados
poc/       prova de conceito
docs/      guia de operação, arquitetura, modelo de dados, testes e imagens
```

## Documentação

- [Guia de operação](docs/guia-de-operacao.md)
- [Arquitetura](docs/arquitetura.md)
- [Modelo de dados](docs/modelo-de-dados.md)
- [Plano de testes e resultados](docs/testes.md)
- [Como o código funciona](docs/como-funciona.md)

## Autores

Tássio Figueira Pettirini, Emir Eugenio Carara, Ricardo da Silva e Filipe Magalhães Constantino da Silva.
