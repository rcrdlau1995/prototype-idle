// Mostra, por imagem, as faixas de linhas que têm conteúdo (depois de tirar o fundo claro).
// Serve pra escolher onde fica o monstro, o selo do elemento e o nome.
import fs from 'node:fs';
import { removeBackground, read } from './lib.mjs';

const dir = new URL('./raw/', import.meta.url);
for (const f of fs.readdirSync(dir)) {
  const img = read(new URL(f, dir));
  const alpha = removeBackground(img);
  const runs = [];
  let start = -1;
  for (let y = 0; y < img.height; y++) {
    let n = 0;
    for (let x = 0; x < img.width; x++) if (alpha[y * img.width + x] > 128) n++;
    const on = n > 0;
    if (on && start < 0) start = y;
    if (!on && start >= 0) {
      runs.push(`${start}-${y - 1}`);
      start = -1;
    }
  }
  if (start >= 0) runs.push(`${start}-${img.height - 1}`);
  console.log(f.padEnd(26), `${img.width}x${img.height}`, runs.join('  '));
}
