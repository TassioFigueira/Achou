# Guia de operação

## Instalação

1. Instale o Node.js 22.13 ou superior (`node --version` confirma).
2. Baixe o repositório (botão **Code > Download ZIP**) e extraia.
3. Na pasta, execute `npm run seed` (opcional, dados de demonstração) e `npm start`.
4. Acesse <http://localhost:3000>.

## Contas de demonstração

Criadas somente por `npm run seed`. São fictícias e **não devem ser usadas em um site publicado**.

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@achou.test | demo-achou-2026 |
| Usuária | ana@achou.test | demo-achou-2026 |
| Usuário | bruno@achou.test | demo-achou-2026 |

## Roteiro de demonstração

1. Entre como Ana, abra "Mochila preta" (encontrado) e envie a solicitação com a comprovação.
2. Saia, entre como Bruno, vá em **Meus itens**, abra a mochila e aceite, informando como retirar.
3. Entre como Ana e veja a orientação e o local de guarda.
4. Entre como Bruno e marque o item como devolvido.
5. Entre como administrador e abra **Moderação**.

## Configuração (opcional)

Copie `.env.example` para `.env`.

| Variável | Padrão | Uso |
|---|---|---|
| PORTA | 3000 | porta do servidor |
| CAMINHO_BANCO | dados/achou.db | arquivo do banco |
| PASTA_FOTOS | dados/fotos | fotos enviadas |
| COOKIE_SEGURO | 0 | use 1 quando houver HTTPS |

## Cópia de segurança e reinício

Os dados ficam na pasta `dados/`. Com o servidor parado, copie a pasta para fazer backup ou apague-a para começar do zero.

## Publicação

O servidor responde em HTTP. Para publicar, use uma hospedagem ou proxy com HTTPS, defina `COOKIE_SEGURO=1` e não execute o seed.

## Limitações conhecidas

- Não há aviso por e-mail nem recuperação de senha.
- Não há limite de tentativas de login.
- O administrador é criado apenas pelo seed.
- Registros sem movimentação por 90 dias deixam de aparecer na busca.
