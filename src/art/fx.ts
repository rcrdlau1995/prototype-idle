import Phaser from 'phaser';
import { PixelArt } from './pixel';

// Efeitos de habilidade em pixel art: bola de fogo (cometa com cauda de chamas)
// e a cabeça de dragão de fogo da ultimate. Todos viram pra direita.

const OUT = 0x6e1406;
const RED = 0xe53a16;
const RED_D = 0xb02208;
const ORG = 0xff7a1a;
const ORG_L = 0xffa53a;
const YEL = 0xffd166;
const YEL_L = 0xfff1b0;
const WHITE = 0xffffff;
const HORN = 0xf4e6c8;
const HORN_S = 0xb09468;
const INK = 0x1c0a06;

function tube(a: PixelArt, pts: [number, number, number][], c: number) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, r0] = pts[i];
    const [x1, y1, r1] = pts[i + 1];
    const n = Math.max(6, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let t = 0; t <= n; t++) {
      const k = t / n;
      const r = r0 + (r1 - r0) * k;
      a.ellipse(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r, r, c);
    }
  }
}

/** Uma língua de fogo (3 camadas) saindo de (x,y) pra trás (esquerda) até (tx,ty). */
function tongue(a: PixelArt, x: number, y: number, tx: number, ty: number, w: number) {
  a.polygon([[x, y - w], [(x + tx) / 2, (y + ty) / 2 - w * 0.9], [tx, ty], [(x + tx) / 2 + 2, (y + ty) / 2 + w * 0.5], [x, y + w]], RED);
  a.polygon([[x, y - w * 0.6], [(x + tx) / 2 + 2, (y + ty) / 2 - w * 0.4], [tx + 5, ty + (y - ty) * 0.12], [(x + tx) / 2 + 3, (y + ty) / 2 + w * 0.2], [x, y + w * 0.6]], ORG);
  a.polygon([[x, y - w * 0.28], [(x + tx) / 2 + 6, (y + ty) / 2], [x, y + w * 0.28]], YEL);
}

// ---------------------------------------------------------------------
//  bola de fogo: cabeça redonda à direita, cauda de chamas atrás
// ---------------------------------------------------------------------
function fireball(frame: number): PixelArt {
  const a = new PixelArt(34, 18);
  const f = frame === 0 ? 0 : 1;
  // cauda: 3 línguas que tremem
  tongue(a, 20, 5, 2 + f * 2, 2 + f * 2, 2.2);
  tongue(a, 21, 9, 0 + f * 3, 9 - f, 2.8);
  tongue(a, 20, 13, 3 + f * 2, 15 - f * 2, 2.2);
  // cabeça
  a.ellipse(24, 9, 7.2, 7.2, RED);
  a.ellipse(24.6, 9, 5.6, 5.8, ORG);
  a.ellipse(25.4, 8.6, 3.8, 4, YEL);
  a.ellipse(26, 8, 1.8, 2, YEL_L);
  a.set(27, 6, WHITE);
  a.outline(OUT);
  return a;
}

// ---------------------------------------------------------------------
//  ultimate: cabeça de dragão de fogo, boca aberta, chifre, olho bravo, juba de chamas
// ---------------------------------------------------------------------
function ultimate(frame: number): PixelArt {
  const a = new PixelArt(64, 40);
  const f = frame === 0 ? 0 : 1;
  const jaw = 1 + f; // a mandíbula respira
  // juba/cauda de chamas atrás da cabeça
  tongue(a, 34, 10, 4 + f * 3, 3 + f * 2, 3);
  tongue(a, 33, 16, 0 + f * 3, 14 - f * 2, 3.6);
  tongue(a, 33, 22, 2 + f * 2, 24 + f, 3.4);
  tongue(a, 34, 27, 6 + f * 2, 33 - f * 2, 3);
  // mandíbula de baixo
  a.polygon([[33, 22], [46, 21 + jaw], [58, 27 + jaw], [57, 31 + jaw], [46, 31 + jaw], [35, 29]], RED);
  a.polygon([[36, 24], [46, 23 + jaw], [55, 28 + jaw], [46, 29 + jaw], [37, 27]], ORG);
  // interior da boca (brasa)
  a.polygon([[34, 18], [49, 17], [57, 24 + jaw], [46, 21 + jaw], [34, 22]], YEL);
  a.polygon([[38, 19], [48, 18], [53, 22 + jaw], [46, 21 + jaw]], YEL_L);
  // crânio + focinho de cima
  a.polygon([[28, 8], [36, 5], [47, 7], [58, 12], [60, 16], [58, 18], [46, 17], [35, 20], [28, 18]], RED);
  a.polygon([[32, 9], [40, 7], [50, 10], [57, 13], [46, 14], [34, 16]], ORG);
  a.polygon([[38, 8], [47, 9], [54, 12], [46, 12]], YEL);
  a.ellipse(31, 13, 5.5, 6.5, RED);
  a.ellipse(32, 12.5, 3.6, 4.6, ORG);
  // dentes (grandes)
  for (const x of [41, 46, 51, 56]) {
    a.polygon([[x - 1.6, 17], [x + 1.6, 17], [x, 21.4]], WHITE);
  }
  for (const x of [44, 49, 54]) {
    a.polygon([[x - 1.6, 25 + jaw], [x + 1.6, 25 + jaw], [x, 21.4 + jaw * 0.4]], WHITE);
  }
  // chifre grande curvando pra trás e outro menor
  tube(a, [[31, 8, 2.4], [26, 5.5, 2], [21, 2.5, 1.3], [18, 3, 0.7]], HORN);
  a.set(27, 6, HORN_S); a.set(23, 4, HORN_S);
  tube(a, [[36, 6, 1.4], [37, 2, 0.8]], HORN);
  // espinho da bochecha
  a.polygon([[30, 19], [24, 23], [32, 23]], RED_D);
  // olho bravo
  a.polygon([[34, 9], [41, 10], [40, 13], [35, 12.5]], WHITE);
  a.rect(37, 10, 3, 3, ORG_L);
  a.rect(38, 10, 1, 3, INK);
  a.line(33, 7, 42, 10.5, INK);
  a.line(33, 8, 42, 11.5, RED_D);
  // narina
  a.set(57, 13, INK);
  a.set(58, 14, INK);
  a.outline(OUT);
  return a;
}

export function createFxTextures(scene: Phaser.Scene) {
  fireball(0).toTexture(scene, 'fireball-a');
  fireball(1).toTexture(scene, 'fireball-b');
  ultimate(0).toTexture(scene, 'ult-a');
  ultimate(1).toTexture(scene, 'ult-b');
}

export const FX_RENDER = { fireball, ultimate };
