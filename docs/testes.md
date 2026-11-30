# Plano de testes e resultados

| Caso | Cenário | Resultado em 29/11/2026 |
|---|---|---|
| CT01 | Cadastro válido | Aprovado |
| CT02 | E-mail já existente | Aprovado |
| CT03 | Registro com foto de 2 MB | Aprovado |
| CT04 | Foto acima de 5 MB ou formato inválido | Aprovado |
| CT05 | Busca por texto com filtro de local | Aprovado |
| CT06 | Solicitação de contato sem expor dados | Aprovado |
| CT07 | Rota restrita sem autenticação | Aprovado |
| CT08 | Marcação como devolvido | Aprovado |
| CT09 | Sugestões ordenadas por pontuação | Aprovado |
| CT10 | Tarefas com usuários reais e SUS | Não executado |
| CT11 | Ocultação pelo administrador | Aprovado |
| CT12 | Detalhe reservado não público | Aprovado |

Há um teste adicional para a ocultação de fotos de documentos. Para reproduzir: `npm test`.

## Saída da execução

```
▶ API do Achou!
  ✔ CT01 cadastro com e-mail e senha válidos autentica o usuário (77.73944ms)
  ✔ CT02 e-mail repetido gera erro e não duplica a conta (3.897084ms)
  ✔ CT03 registra item com foto de 2 MB e exibe a foto (48.249432ms)
  ✔ CT04 recusa foto acima de 5 MB ou em formato inválido (151.263859ms)
  ✔ CT05 busca por texto combinada com filtro de local (10.624088ms)
  ✔ CT09 sugere o item correspondente, ordenado por pontuação (5.673663ms)
  ✔ CT12 detalhe reservado e local de guarda não aparecem publicamente (9.127433ms)
  ✔ CT07 rotas restritas negam acesso sem autenticação ou permissão (6.499357ms)
  ✔ CT06 contato mediado exige comprovação, não duplica e não expõe dados (12.617518ms)
  ✔ CT08 item devolvido sai dos abertos e entra no histórico (4.024869ms)
  ✔ CT11 administrador oculta, reexibe e remove um registro (9.255962ms)
  ✔ foto de documento não é exibida a visitantes (5.912351ms)
✔ API do Achou! (452.445867ms)
ℹ tests 12
ℹ suites 1
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 534.759342
```
