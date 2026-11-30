// Ponto de entrada da aplicação.
import { config } from './config.js';
import { abrirBanco } from './banco.js';
import { criarApp } from './app.js';

const db = abrirBanco(config.caminhoBanco);
criarApp(db, config).listen(config.porta, () => {
  console.log(`Achou! disponível em http://localhost:${config.porta}`);
});
