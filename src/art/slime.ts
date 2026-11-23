import Phaser from 'phaser';
import { PixelArt } from './pixel';

// =====================================================================
//  SLIME — gosma redondinha que saltita. Cara ":3" normal, brava ao atacar.
//  Grade de 26×20 pixels, desenhada na escala 2 (52×40 na tela).
// =====================================================================

interface Palette {
  main: number;
  shade: number;
  light: number;
  line: number;
}

const GREEN: Palette = { main: 0x9be36b, shade: 0x6fc24a, light: 0xd4f7b5, line: 0x2f6b2a };
const GOLD: Palette = { main: 0xffd23f, shade: 0xd9a400, light: 0xfff3a0, line: 0x7a5a00 };

const INK = 0x1b2a14;
const BLUSH = 0xff9fb0;
const MOUTH = 0x7a2a2a;

function body(p: Palette) {
  const a = new PixelArt(26, 20);
  a.ellipse(13, 12.5, 11, 8, p.shade); // sombra embaixo/direita
  a.ellipse(12.5, 11.8, 10, 7.2, p.main); // corpo
  a.ellipse(14.5, 5.2, 2.2, 2, p.main); // biquinho no topo (um pouco pra trás)
  a.ellipse(17.5, 8, 2.6, 1.6, p.light); // brilho do lado de trás
  a.dots([[15, 4], [21, 10]], p.light);
  a.outline(p.line);
  return a;
}

// Rosto virado um pouco pra esquerda (vista 3/4): olhos e boca deslocados,
// o olho de trás mais perto do de frente.
function faceNormal(a: PixelArt) {
  a.dots([[6, 11], [6, 12], [11, 11], [11, 12]], INK); // olhinhos
  a.dots([[7, 14], [8, 15], [9, 14], [10, 15], [11, 14]], INK); // boquinha ω (o ":3")
  a.dots([[3, 13], [4, 13], [13, 13], [14, 13]], BLUSH); // bochechas
}

function faceAngry(a: PixelArt) {
  a.dots([[4, 9], [5, 9], [6, 10], [13, 9], [12, 9], [11, 10]], INK); // sobrancelhas bravas
  a.dots([[6, 11], [7, 11], [6, 12], [7, 12], [10, 11], [11, 11], [10, 12], [11, 12]], INK);
  a.dots([[7, 15], [8, 14], [9, 14], [10, 14], [11, 15]], INK); // boca aberta brava
  a.dots([[8, 15], [9, 15], [10, 15]], MOUTH);
}

export function createSlimeTextures(scene: Phaser.Scene) {
  for (const [name, pal] of [['slime', GREEN], ['slime-gold', GOLD]] as const) {
    const sparkle = (x: PixelArt) => {
      if (name === 'slime-gold') x.dots([[2, 5], [23, 3], [25, 14], [1, 17]], 0xffffff);
    };
    const n = body(pal);
    faceNormal(n);
    sparkle(n);
    n.toTexture(scene, `${name}-normal`);
    const a = body(pal);
    faceAngry(a);
    sparkle(a);
    a.toTexture(scene, `${name}-angry`);
  }

  // gosma lançada (bolota)
  const g = new PixelArt(9, 8);
  g.ellipse(4.5, 4.5, 4, 3.3, GREEN.shade);
  g.ellipse(4.2, 4, 3.3, 2.7, GREEN.main);
  g.dots([[3, 2], [2, 3]], GREEN.light);
  g.outline(GREEN.line);
  g.toTexture(scene, 'goo-blob');

  // gotinhas da explosão
  const d = new PixelArt(4, 4);
  d.rect(1, 1, 2, 2, GREEN.main);
  d.set(1, 1, GREEN.light);
  d.outline(GREEN.line);
  d.toTexture(scene, 'goo-drop');

  const dg = new PixelArt(4, 4);
  dg.rect(1, 1, 2, 2, GOLD.main);
  dg.set(1, 1, GOLD.light);
  dg.outline(GOLD.line);
  dg.toTexture(scene, 'goo-drop-gold');

  // poça no chão
  const pz = new PixelArt(30, 6);
  pz.ellipse(15, 3, 14, 2.6, GREEN.shade);
  pz.ellipse(14, 2.6, 11, 1.8, GREEN.main);
  pz.dots([[8, 2], [9, 2]], GREEN.light);
  pz.toTexture(scene, 'goo-puddle');
}
