import Phaser from 'phaser';
import { PixelArt } from './pixel';

// =====================================================================
//  DRAGÃO — design original, virado pra direita, escala 2.
//  0 = bebê fofo (cabeção, olhão, topetinho de fogo)
//  1 = jovem (pescoço, asas, chifres, crista de fogo)
//  (a forma 2, o dragão em pé, está em dragonFinal.ts)
//  Poses: walk1, walk2, attack, cast, dead (deitado no chão, cara x.x)
// =====================================================================

const MAIN = 0xe0823a;
const SHADE = 0xb05a22;
const LIGHT = 0xf7b066;
const LINE = 0x4a210c;
const BELLY = 0xfbe3b0;
const BELLY_S = 0xe8c48a;
const WING = 0x9a4418;
const WING_M = 0xd2743a;
const HORN = 0xf5e9cf;
const INK = 0x1c1410;
const WHITE = 0xffffff;
const MOUTH = 0x5a1a0a;
const FIRE_R = 0xff5a1f;
const FIRE_O = 0xffa53a;
const FIRE_Y = 0xffe08a;
const TONGUE = 0xff7a9a;
const SMOKE = 0x9ca3af;
const STEEL = 0xa7b1bd;
const STEEL_S = 0x6b7682;
const STEEL_L = 0xdfe5ec;
const GOLD = 0xe5b84a;
const LEATHER = 0x6b3a1e;
const IRIS = 0xffd23f;

type Pose = 'walk1' | 'walk2' | 'attack' | 'cast' | 'dead';
export const DRAGON_POSES: Pose[] = ['walk1', 'walk2', 'attack', 'cast', 'dead'];

/** Chaminha (2 jeitos pra tremular). Base em (cx, by). */
function flame(a: PixelArt, cx: number, by: number, s: number, flick: boolean) {
  a.ellipse(cx, by + 0.4 * s, 2.4 * s, 1.4 * s, FIRE_R);
  if (flick) {
    a.triangle(cx - 2.4 * s, by + s, cx - 1 * s, by - 3 * s, cx + 0.4 * s, by + s, FIRE_R);
    a.triangle(cx - 0.4 * s, by + s, cx + 1.4 * s, by - 4 * s, cx + 2.6 * s, by + s, FIRE_R);
    a.triangle(cx - 1 * s, by + s, cx + 0.6 * s, by - 2.2 * s, cx + 1.8 * s, by + s, FIRE_O);
  } else {
    a.triangle(cx - 2.4 * s, by + s, cx - 0.4 * s, by - 4 * s, cx + 1 * s, by + s, FIRE_R);
    a.triangle(cx, by + s, cx + 2 * s, by - 2.6 * s, cx + 2.6 * s, by + s, FIRE_R);
    a.triangle(cx - 1.2 * s, by + s, cx, by - 2.6 * s, cx + 1.2 * s, by + s, FIRE_O);
  }
  a.set(cx, by, FIRE_Y);
  a.set(cx, by - 1, FIRE_Y);
}

function chain(a: PixelArt, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, c: number, n = 8) {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = r0 + (r1 - r0) * t;
    a.ellipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, c);
  }
}

function wing(a: PixelArt, ax: number, ay: number, tx: number, ty: number, bx: number, by: number) {
  a.triangle(ax, ay, tx, ty, bx, by, WING);
  a.triangle(ax, ay - 1, tx + 1.5, ty + 1.5, bx - 1, by + 1, WING_M);
  a.line(ax, ay, tx, ty, WING);
  a.line(ax, ay, (tx + bx) / 2, (ty + by) / 2 + 1, WING);
}

/** Olho normal: íris escura com 1 brilho (bravo no golpe/magia). */
function eye(a: PixelArt, x: number, y: number, pose: Pose) {
  a.rect(x, y, 2, 3, INK);
  a.set(x + 1, y, WHITE);
  if (pose === 'attack' || pose === 'cast') a.line(x - 1, y - 1, x + 2, y, LINE);
  else a.line(x - 1, y - 1, x + 1, y - 1, SHADE);
}

// ---------------------------------------------------------------------
//  0 — bebê
// ---------------------------------------------------------------------
function baby(pose: Pose) {
  if (pose === 'dead') return babyDead();
  const a = new PixelArt(24, 26);
  const d = 2; // espaço em cima pro fogo
  const o = pose === 'walk2' ? 1 : 0;
  // rabinho enrolado
  a.ellipse(5, 19 + d, 2.2, 1.7, SHADE);
  a.ellipse(3, 17.4 + d, 1.7, 1.5, MAIN);
  a.ellipse(2.6, 15.6 + d, 1.3, 1.3, SHADE);
  // perninhas
  a.rect(8 + o, 20 + d, 3, 4, SHADE);
  a.rect(13 - o, 20 + d, 3, 4, MAIN);
  a.set(11 + o, 23 + d, HORN);
  a.set(16 - o, 23 + d, HORN);
  // corpinho
  a.ellipse(11.5, 17.5 + d, 5.5, 4.5, MAIN);
  a.ellipse(13, 18.4 + d, 3, 3, BELLY);
  // asinha
  a.triangle(7, 14 + d, 3, 9 + d, 10, 11 + d, WING);
  a.triangle(7.5, 13 + d, 4.5, 10.5 + d, 9, 11.5 + d, WING_M);
  // cabeção
  a.ellipse(14, 9 + d, 7, 6.5, MAIN);
  a.ellipse(12, 6 + d, 3.2, 1.8, LIGHT);
  a.ellipse(19.6, 11 + d, 3, 2.4, MAIN);
  a.ellipse(19.4, 12.2 + d, 2.4, 1.1, BELLY);
  // chifrinhos
  a.dots([[10, 3 + d], [9, 2 + d], [9, 1 + d]], HORN);
  a.dots([[13, 2 + d], [13, 1 + d], [12, 0 + d]], HORN);
  // bracinho
  if (pose === 'attack') {
    a.dots([[17, 16 + d], [18, 15 + d], [19, 14 + d]], MAIN);
    a.dots([[20, 13 + d], [20, 15 + d], [21, 14 + d]], HORN);
  } else {
    a.dots([[16, 17 + d], [17, 18 + d]], MAIN);
    a.set(18, 18 + d, HORN);
  }
  // olho, narina, boca
  eye(a, 16, 8 + d, pose);
  a.set(21, 10 + d, INK);
  if (pose === 'cast') {
    a.rect(18, 12 + d, 4, 2, MOUTH);
    a.rect(19, 12 + d, 3, 1, FIRE_O);
  } else if (pose === 'attack') {
    a.rect(18, 12 + d, 3, 2, MOUTH);
  } else {
    a.dots([[19, 13 + d], [20, 13 + d]], LINE);
  }
  a.outline(LINE);
  return a;
}

function babyDead() {
  // deitado de barriga pro chão, cabeça pra frente, cara x.x
  const a = new PixelArt(30, 14);
  a.ellipse(4, 11, 2.5, 1.5, SHADE); // rabinho
  a.rect(5, 6, 3, 3, SHADE); // pezinhos pra cima
  a.rect(9, 6, 2, 3, MAIN);
  a.ellipse(11, 10.5, 6.5, 3.2, MAIN); // corpo
  a.triangle(8, 8, 14, 8, 11, 4, WING); // asinha caída
  a.ellipse(20, 9.5, 6, 4.4, MAIN); // cabeção no chão
  a.ellipse(25.5, 11.5, 3, 2, MAIN);
  a.line(18, 6, 20, 8, INK); // x.x
  a.line(20, 6, 18, 8, INK);
  a.dots([[27, 13], [26, 13]], TONGUE);
  a.dots([[17, 4], [18, 3], [16, 2], [19, 1]], SMOKE); // fumacinha
  a.outline(LINE);
  return a;
}

// ---------------------------------------------------------------------
//  1 — jovem
// ---------------------------------------------------------------------
function teen(pose: Pose) {
  if (pose === 'dead') return teenDead();
  const a = new PixelArt(30, 32);
  const o = pose === 'walk2' ? 1 : 0;
  chain(a, 7, 25, 1.5, 18, 2.4, 1, MAIN); // rabo
  a.triangle(0, 18, 2, 14, 4, 18, SHADE);
  a.rect(8 + o, 26, 3, 6, SHADE);
  a.rect(15 - o, 26, 3, 6, MAIN);
  a.set(11 + o, 31, HORN);
  a.set(18 - o, 31, HORN);
  a.ellipse(13, 23, 7, 5, MAIN);
  a.ellipse(15, 24, 3.6, 3.6, BELLY);
  a.ellipse(15, 26.4, 2.8, 0.9, BELLY_S);
  wing(a, 10, 18, 1, 10, 16, 12);
  chain(a, 16, 20, 19, 13, 2.8, 2.6, MAIN, 6);
  for (let i = 1; i <= 4; i++) a.set(17.6 + i * 0.7, 19.5 - i * 1.6, BELLY);
  a.ellipse(20.5, 10, 6, 5.2, MAIN);
  a.ellipse(19, 7, 2.8, 1.4, LIGHT);
  a.ellipse(26, 12, 3.3, 2.4, MAIN);
  a.ellipse(25.8, 13.3, 2.6, 1, BELLY);
  // chifres
  a.line(17, 6, 14, 2, HORN);
  a.line(18, 6, 15, 2, HORN);
  a.line(20, 5, 18, 1, HORN);
  // espinhos
  a.dots([[8, 17], [10, 17], [12, 17]], SHADE);
  // braço
  if (pose === 'attack') {
    a.line(20, 24, 23, 22, MAIN);
    a.dots([[24, 21], [24, 23], [25, 22]], HORN);
  } else {
    a.dots([[20, 24], [21, 25]], MAIN);
    a.set(22, 25, HORN);
  }
  eye(a, 22, 8, pose);
  a.set(28, 11, INK);
  if (pose === 'cast') {
    a.rect(24, 13, 5, 2, MOUTH);
    a.rect(25, 13, 4, 1, FIRE_O);
  } else if (pose === 'attack') {
    a.rect(24, 13, 4, 2, MOUTH);
  } else {
    a.line(25, 14, 27, 14, LINE);
  }
  a.outline(LINE);
  return a;
}

function teenDead() {
  const a = new PixelArt(40, 16);
  chain(a, 9, 12, 1, 13, 2, 1, MAIN, 6);
  a.rect(8, 6, 3, 4, SHADE);
  a.rect(13, 6, 3, 4, MAIN);
  a.ellipse(15, 11.5, 8, 3.6, MAIN);
  a.triangle(10, 9, 20, 9, 13, 2, WING);
  a.triangle(11, 8.5, 18, 8.5, 13.5, 4, WING_M);
  chain(a, 22, 12, 26, 11, 2.4, 2.4, MAIN, 4);
  a.ellipse(29, 10.5, 5.2, 4.2, MAIN);
  a.ellipse(34.5, 12.5, 3.4, 2.2, MAIN);
  a.line(27, 7, 23, 4, HORN);
  a.line(28, 7, 29, 7, HORN);
  a.line(29, 8, 31, 10, INK);
  a.line(31, 8, 29, 10, INK);
  a.dots([[36, 15], [35, 15]], TONGUE);
  a.dots([[26, 4], [27, 3], [25, 2], [28, 1]], SMOKE);
  a.outline(LINE);
  return a;
}

/** Formas 0 e 1. A forma 2 (final) está em dragonFinal.ts. */
const FORMS = [baby, teen];

/** Texturas: dragon0-walk1 ... dragon2-dead. */
export function createDragonTextures(scene: Phaser.Scene) {
  FORMS.forEach((draw, i) => {
    for (const p of DRAGON_POSES) draw(p).toTexture(scene, `dragon${i}-${p}`);
  });
}
