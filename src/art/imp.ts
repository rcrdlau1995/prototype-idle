import Phaser from 'phaser';
import { PixelArt } from './pixel';

// =====================================================================
//  DIABINHO — bebê diabinho rosa e gordinho que voa. Chifrinhos, rabo
//  com ponta de flecha, fralda e um tridentinho. Virado pra esquerda.
//  Grade 24×22, escala 2.
// =====================================================================

const PINK = 0xff8fc8;
const PINK_S = 0xe0609f;
const PINK_L = 0xffc2e2;
const LINE = 0x6b1d45;
const HORN = 0xfff0d6;
const HORN_S = 0xe8c99a;
const WING = 0xb0306f;
const WING_L = 0xd94f93;
const DIAPER = 0xffffff;
const DIAPER_S = 0xd5dbe3;
const PIN = 0xfacc15;
const INK = 0x2a1020;
const BLUSH = 0xff5fa2;
const TONGUE = 0xff4d6d;
const TEAR = 0x60a5fa;
const TRIDENT = 0xff4fb8;
const TRIDENT_L = 0xffc2e8;

type Face = 'happy' | 'angry' | 'cry';

/**
 * O tridente (o mesmo desenho na mão e no arremesso).
 * Desenhado apontando pra esquerda; com upright=true, apontando pra cima.
 */
function trident(a: PixelArt, ox: number, oy: number, upright: boolean) {
  const set = (x: number, y: number, c: number) => (upright ? a.set(ox + y, oy + x, c) : a.set(ox + x, oy + y, c));
  for (let x = 0; x <= 13; x++) set(x, 3, TRIDENT);
  for (const [x, y] of [[1, 1], [2, 1], [3, 1], [3, 2], [1, 5], [2, 5], [3, 5], [3, 4]]) set(x, y, TRIDENT);
  for (const [x, y] of [[0, 3], [1, 1], [1, 5]]) set(x, y, TRIDENT_L);
}

function draw(face: Face, wingsUp: boolean) {
  const a = new PixelArt(24, 22);
  // asinha (atrás)
  if (wingsUp) {
    a.triangle(17, 9, 23, 2, 23, 10, WING);
    a.triangle(18, 9, 22, 4, 22, 9, WING_L);
  } else {
    a.triangle(17, 10, 23, 16, 23, 9, WING);
    a.triangle(18, 10, 22, 14, 22, 10, WING_L);
  }
  // rabinho com ponta de flecha
  a.line(17, 15, 21, 18, PINK_S);
  a.triangle(20, 20, 23, 17, 23, 21, PINK_S);
  // corpo gordinho
  a.ellipse(12, 11.5, 7.5, 7, PINK_S);
  a.ellipse(11.6, 11, 7, 6.5, PINK);
  a.ellipse(10.5, 12.3, 3.2, 1.6, PINK_L);
  // chifrinhos
  a.dots([[8, 4], [7, 3], [7, 2], [14, 4], [15, 3], [15, 2]], HORN);
  a.dots([[8, 5], [14, 5]], HORN_S);
  // fralda
  a.rect(6, 15, 12, 3, DIAPER);
  a.rect(6, 17, 12, 1, DIAPER_S);
  a.set(16, 15, PIN);
  // pezinhos
  a.dots([[8, 19], [9, 19], [13, 19], [14, 19]], PINK_S);
  // tridentinho na mão da frente (o mesmo que ele arremessa)
  trident(a, 0, 3, true);
  a.dots([[4, 12], [5, 12]], PINK);
  // rosto
  if (face === 'happy') {
    a.dots([[7, 9], [8, 9], [7, 10], [8, 10], [11, 9], [12, 9], [11, 10], [12, 10]], INK);
    a.dots([[7, 9], [11, 9]], 0xffffff);
    a.dots([[8, 13], [10, 13], [9, 14]], INK);
    a.set(9, 13, TONGUE);
    a.dots([[5, 12], [6, 12], [13, 12], [14, 12]], BLUSH);
  } else if (face === 'angry') {
    a.dots([[6, 7], [7, 8], [8, 8], [13, 7], [12, 8], [11, 8]], INK);
    a.dots([[7, 9], [8, 9], [7, 10], [8, 10], [11, 9], [12, 9], [11, 10], [12, 10]], INK);
    a.dots([[8, 14], [9, 13], [10, 14]], INK);
  } else {
    a.dots([[7, 10], [8, 10], [11, 10], [12, 10]], INK); // olhos fechados
    a.dots([[7, 11], [7, 12], [7, 13], [12, 11], [12, 12], [12, 13]], TEAR); // lágrimas
    a.rect(8, 13, 3, 2, INK); // boca berrando
    a.set(9, 14, TONGUE);
  }
  a.outline(LINE);
  return a;
}

const GOLD_MAP = {
  [PINK]: 0xffd23f, [PINK_S]: 0xd99a00, [PINK_L]: 0xfff3a0, [LINE]: 0x6b4a00,
  [WING]: 0xb88400, [WING_L]: 0xe0aa1a, [TRIDENT]: 0xffb000, [TRIDENT_L]: 0xfff3a0,
};
const SPARKLES: [number, number][] = [[20, 1], [1, 20], [22, 13], [10, 2]];

function golden(a: PixelArt) {
  const g = a.clone();
  g.recolor(GOLD_MAP);
  g.dots(SPARKLES, 0xffffff);
  return g;
}

export function createImpTextures(scene: Phaser.Scene) {
  const frames: [string, PixelArt][] = [
    ['fly1', draw('happy', true)],
    ['fly2', draw('happy', false)],
    ['angry', draw('angry', true)],
    ['cry', draw('cry', false)],
  ];
  for (const [n, a] of frames) {
    a.toTexture(scene, `imp-${n}`);
    golden(a).toTexture(scene, `imp-gold-${n}`);
  }

  // tridente arremessado, apontando pra esquerda (mesmo desenho da mão)
  const t = new PixelArt(15, 7);
  trident(t, 0, 0, false);
  t.outline(LINE);
  t.toTexture(scene, 'imp-trident');
  const tg = t.clone();
  tg.recolor(GOLD_MAP);
  tg.toTexture(scene, 'imp-gold-trident');

  // pilar de fogo rosa (especial do chefe)
  const f = new PixelArt(9, 12);
  f.triangle(0, 11, 4.5, 0, 9, 11, TRIDENT);
  f.triangle(2, 11, 4.5, 3, 7, 11, TRIDENT_L);
  f.ellipse(4.5, 9.5, 2, 1.6, 0xffffff);
  f.toTexture(scene, 'pink-flame');

  // lágrima
  const d = new PixelArt(3, 4);
  d.dots([[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], TEAR);
  d.toTexture(scene, 'tear');
}
