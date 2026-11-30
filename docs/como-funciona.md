# Como o código funciona

Guia curto para estudar e apresentar o projeto.

## O caminho de uma requisição

1. A tela (`public/app.js`) chama a função `api()`, que envia a requisição ao servidor.
2. `src/app.js` identifica o usuário pelo cookie e procura a rota correspondente.
3. A rota chama a função do módulo responsável, que valida os dados e acessa o banco.
4. O servidor responde em JSON e a tela é redesenhada.

## Perguntas prováveis

**Como a senha é protegida?** Com `scrypt` e um sal aleatório por usuário (`autenticacao.js`). A senha original não é gravada.

**Como o login é mantido?** Um token aleatório vai em um cookie `HttpOnly`; o banco guarda só o hash do token, com validade de 7 dias.

**Como se evita injeção de SQL?** Os valores digitados entram nas consultas por parâmetros (`?`). Na busca textual, só letras e números são aproveitados.

**Como se evita injeção de código na tela?** O conteúdo é inserido como texto, nunca como HTML, e há uma política de segurança de conteúdo (CSP).

**Como funciona a sugestão?** `correspondencia.js` compara registros de tipos opostos e mesma categoria: 50% similaridade das palavras (Jaccard), 20% categoria, 20% local e 10% datas com até 7 dias. Sugere a partir de 0,3 ponto.

**Como a foto é validada?** `fotos.js` confere o tamanho (até 5 MB) e os primeiros bytes do arquivo, que identificam PNG ou JPG.

**Como o contato preserva a privacidade?** O autor do registro vê apenas o primeiro nome e a mensagem. O local de guarda só é revelado após o aceite.

**O que os testes cobrem?** Os casos do plano de testes, exceto o de usabilidade com usuários reais (`testes/api.test.js`).
