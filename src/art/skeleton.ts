import Phaser from 'phaser';
import { PixelArt } from './pixel';

// =====================================================================
//  ESQUELETO — baixinho e fofo, cabeção, shorts rasgado, osso na mão.
//  Virado pra esquerda (3/4). Grade 18×24, escala 2.
// =====================================================================

const BONE = 0xf1efe4;
const BONE_S = 0xc9c4b2;
const LINE = 0x3b3a36;
const SOCKET = 0x24222b;
const JEANS = 0x4f7cac;
const JEANS_D = 0x3a5d85;
const PATCH = 0xd4a373;
const RED = 0xff4d4d;

type Eyes = 'front' | 'down' | 'angry';

function draw(eyes: Eyes, step: 0 | 1) {
  const a = new PixelArt(18, 24);
  // braço de trás
  a.dots([[12, 15], [13, 16], [13, 17]], BONE_S);
  // pernas (2 passos)
  if (step === 0) a.dots([[7, 22], [6, 23], [5, 23], [11, 22], [11, 23], [12, 23]], BONE);
  else a.dots([[8, 22], [8, 23], [7, 23], [10, 22], [10, 23], [11, 23]], BONE);
  // shorts rasgado
  a.rect(6, 18, 7, 3, JEANS);
  a.rect(6, 18, 7, 1, JEANS_D);
  a.dots([[6, 21], [8, 21], [10, 21], [12, 21]], JEANS); // barra rasgada
  a.set(10, 19, LINE); // furinho
  a.set(7, 20, PATCH); // remendo
  // costelas e coluna
  a.rect(7, 15, 5, 1, BONE);
  a.rect(9, 14, 1, 4, BONE);
  a.rect(7, 17, 5, 1, BONE_S);
  // braço da frente segurando o osso
  a.dots([[6, 15], [5, 16], [4, 17]], BONE);
  // cabeção
  a.ellipse(9, 7.5, 6.5, 6, BONE_S);
  a.ellipse(8.6, 7, 6, 5.5, BONE);
  a.rect(5, 12, 7, 2, BONE); // mandíbula
  a.dots([[7, 12], [9, 12]], LINE); // dentes
  a.set(8, 11, SOCKET); // nariz
  // órbitas grandes (fofas)
  a.ellipse(6, 8, 1.8, 2.1, SOCKET);
  a.ellipse(10.5, 8, 1.6, 2, SOCKET);
  if (eyes === 'front') a.dots([[5, 7], [10, 7]], 0xffffff);
  if (eyes === 'down') a.dots([[5, 9], [10, 9]], 0xffffff);
  if (eyes === 'angry') {
    a.dots([[6, 8], [11, 8]], RED);
    a.dots([[4, 5], [5, 5], [6, 6], [12, 5], [11, 5], [10, 6]], LINE);
  }
  // o corpo vai 3 pixels pra direita, abrindo espaço pro osso
  const b = new PixelArt(21, 24);
  b.blit(a, 3, 0);
  // osso a 45°, afastado do corpo, igual ao que ele arremessa
  b.line(2, 11, 7, 16, BONE);
  b.dots([[1, 11], [2, 10], [3, 10], [1, 12]], BONE); // ponta de cima
  b.dots([[8, 16], [7, 17], [8, 17], [6, 17]], BONE); // ponta de baixo (na mão)
  b.outline(LINE);
  return b;
}

const GOLD_MAP = { [BONE]: 0xffe680, [BONE_S]: 0xd9a400, [LINE]: 0x6b4a00, [JEANS]: 0xb8860b, [JEANS_D]: 0x8a6508 };
const SPARKLES: [number, number][] = [[17, 2], [19, 13], [2, 21], [16, 19]];

/** Versão dourada brilhante. */
function golden(a: PixelArt) {
  const g = a.clone();
  g.recolor(GOLD_MAP);
  g.dots(SPARKLES, 0xffffff);
  return g;
}

export function createSkeletonTextures(scene: Phaser.Scene) {
  const frames: [string, PixelArt][] = [
    ['walk1', draw('front', 0)],
    ['walk2', draw('down', 1)],
    ['angry', draw('angry', 0)],
  ];
  for (const [n, a] of frames) {
    a.toTexture(scene, `skel-${n}`);
    golden(a).toTexture(scene, `skel-gold-${n}`);
  }

  // pedaços pra quando ele se desmonta
  const skull = new PixelArt(14, 14);
  skull.ellipse(7, 6.5, 6.5, 6, BONE_S);
  skull.ellipse(6.6, 6, 6, 5.5, BONE);
  skull.rect(3, 11, 7, 2, BONE);
  skull.dots([[5, 11], [7, 11]], LINE);
  skull.ellipse(4, 7, 1.8, 2.1, SOCKET);
  skull.ellipse(8.5, 7, 1.6, 2, SOCKET);
  skull.dots([[4, 7], [9, 7]], 0x8a8a8a);
  skull.outline(LINE);
  skull.toTexture(scene, 'skel-skull');

  const bone = new PixelArt(9, 5);
  bone.rect(2, 2, 5, 1, BONE);
  bone.dots([[1, 1], [1, 3], [7, 1], [7, 3]], BONE);
  bone.outline(LINE);
  bone.toTexture(scene, 'skel-bone');

  const ribs = new PixelArt(9, 7);
  ribs.rect(2, 2, 5, 1, BONE);
  ribs.rect(4, 1, 1, 5, BONE);
  ribs.rect(2, 4, 5, 1, BONE_S);
  ribs.outline(LINE);
  ribs.toTexture(scene, 'skel-ribs');

  const shorts = new PixelArt(9, 6);
  shorts.rect(1, 1, 7, 3, JEANS);
  shorts.rect(1, 1, 7, 1, JEANS_D);
  shorts.dots([[1, 4], [3, 4], [5, 4], [7, 4]], JEANS);
  shorts.set(2, 3, PATCH);
  shorts.outline(LINE);
  shorts.toTexture(scene, 'skel-shorts');

  // osso arremessado (projétil)
  bone.toTexture(scene, 'bone-proj');
}
