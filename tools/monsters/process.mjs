// Gera as imagens dos monstros a partir das artes originais (tools/monsters/raw/*.png):
//   src/assets/monsters/<id>-full.png  → o monstro inteiro, sem fundo, sem selo e sem nome
//   src/assets/monsters/<id>-face.png  → recorte quadrado do rosto (pra moldura da lista)
// Uso: node tools/monsters/process.mjs
import fs from 'node:fs';
import { PNG } from 'pngjs';
import { bbox, crop, read, removeBackground, write } from './lib.mjs';

// band: linhas da imagem onde está o monstro (fora o selo do elemento e o nome)
// face: centro (x, y) e lado do quadrado do rosto, na imagem original
const MONSTERS = {
  'bode-chamas': { band: [75, 354], face: [122, 176, 112] },
  'caramujo-gosma': { band: [128, 337], face: [158, 272, 104] },
  'panda-bambu': { band: [95, 354], face: [120, 158, 124] },
  'tigre-eletrico': { band: [91, 351], face: [128, 172, 116] },
  'macaco-lutador': { band: [94, 357], face: [116, 152, 112] },
  'caranguejo-coral': { band: [24, 269], face: [142, 150, 120] },
  'pedra-misteriosa': { band: [24, 264], face: [122, 128, 150] },
  'flor-planta': { band: [10, 153], face: [41, 70, 50] },
  'cachorrinho-eletrico': { band: [31, 282], face: [140, 108, 136] },
  'lagarto-escapamento': { band: [61, 251], face: [80, 110, 100] },
};

const raw = new URL('./raw/', import.meta.url);
const out = new URL('../../src/assets/monsters/', import.meta.url);
fs.mkdirSync(out, { recursive: true });

const faces = [];
for (const [id, m] of Object.entries(MONSTERS)) {
  const img = read(new URL(`${id}.png`, raw));
  const alpha = removeBackground(img);
  const b = bbox(img, alpha, m.band[0], m.band[1]);
  const pad = 2;
  write(new URL(`${id}-full.png`, out), crop(img, alpha, b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2));
  // rosto: com o fundo original (fica dentro da moldura), quadrado
  const [cx, cy, s] = m.face;
  const face = crop(img, null, Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
  write(new URL(`${id}-face.png`, out), face);
  faces.push(face);
  console.log(id.padEnd(22), 'full', `${b.w}x${b.h}`, 'face', s);
}

// folha de conferência com todos os rostos (tools/monsters/faces-sheet.png, não vai pro git)
const cell = 128;
const sheet = new PNG({ width: cell * 5, height: cell * 2 });
sheet.data.fill(255);
faces.forEach((f, k) => {
  const ox = (k % 5) * cell;
  const oy = Math.floor(k / 5) * cell;
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
    const sx = Math.floor((x / cell) * f.width);
    const sy = Math.floor((y / cell) * f.height);
    const si = (sy * f.width + sx) * 4;
    const di = ((oy + y) * sheet.width + ox + x) * 4;
    for (let c = 0; c < 4; c++) sheet.data[di + c] = f.data[si + c];
  }
});
write(new URL('./faces-sheet.png', import.meta.url), sheet);
