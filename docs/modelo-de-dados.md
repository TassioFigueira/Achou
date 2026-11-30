# Modelo de dados

O script completo está em [`banco/esquema.sql`](../banco/esquema.sql).

```mermaid
erDiagram
  USUARIO ||--o{ ITEM : registra
  USUARIO ||--o{ SESSAO : possui
  USUARIO ||--o{ CONTATO : solicita
  CATEGORIA ||--o{ ITEM : classifica
  LOCAL ||--o{ ITEM : situa
  ITEM ||--o{ FOTO : tem
  ITEM ||--o{ CONTATO : recebe
  ITEM ||--o{ SUGESTAO : "perdido em"
  ITEM ||--o{ SUGESTAO : "encontrado em"
```

Diferenças em relação ao diagrama da Entrega 1:

- tabela `sessao`, para o login;
- no item: `local_guarda`, `hora_ocorrencia`, `oculto` e `atualizado_em`;
- no contato: `resposta`;
- tabela virtual `busca`, para a pesquisa textual (FTS5).
