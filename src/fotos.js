// Recebe a foto em base64, confere o tipo real e o tamanho, e grava em disco.
import { randomUUID } from 'node:crypto';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ErroHttp } from './http.js';

export const TAMANHO_MAXIMO = 5 * 1024 * 1024;

export function lerFoto(dataUrl) {
  if (!dataUrl) return null;
  const partes = /^data:image\/(?:png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!partes) throw new ErroHttp(400, 'A foto deve estar no formato JPG ou PNG.');
  const bytes = Buffer.from(partes[1], 'base64');
  if (bytes.length > TAMANHO_MAXIMO) throw new ErroHttp(413, 'A foto deve ter no máximo 5 MB.');
  // Confere a assinatura do arquivo, e não apenas o nome ou o tipo informado.
  const png = bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const jpg = bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (!png && !jpg) throw new ErroHttp(400, 'A foto deve estar no formato JPG ou PNG.');
  return { bytes, extensao: png ? 'png' : 'jpg' };
}

export function salvarFoto(pasta, foto) {
  mkdirSync(pasta, { recursive: true });
  const nome = `${randomUUID()}.${foto.extensao}`;
  writeFileSync(join(pasta, nome), foto.bytes);
  return nome;
}

export function apagarFoto(pasta, nome) {
  rmSync(join(pasta, nome), { force: true });
}
