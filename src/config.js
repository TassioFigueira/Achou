// Configuração lida das variáveis de ambiente (arquivo .env opcional).
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const raiz = fileURLToPath(new URL('../', import.meta.url));
try { process.loadEnvFile(resolve(raiz, '.env')); } catch { /* sem .env: usa os padrões */ }

export const config = {
  porta: Number(process.env.PORTA) || 3000,
  caminhoBanco: resolve(raiz, process.env.CAMINHO_BANCO || 'dados/achou.db'),
  pastaFotos: resolve(raiz, process.env.PASTA_FOTOS || 'dados/fotos'),
  cookieSeguro: process.env.COOKIE_SEGURO === '1',
};
