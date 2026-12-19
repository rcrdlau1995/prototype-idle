import Phaser from 'phaser';
import { ELEMENTS, ELEMENT_ORDER } from '../monsters';

// Ícones de fragmento, pedra e das abas do painel de monstros (desenhados com Graphics).

type P = [number, number][];

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

function poly(g: Phaser.GameObjects.Graphics, pts: P, fill: number, stroke?: number) {
  const v = pts.map(([x, y]) => new Phaser.Math.Vector2(x, y));
  g.fillStyle(fill, 1);
  g.fillPoints(v, true);
  if (stroke !== undefined) {
    g.lineStyle(1, stroke, 1);
    g.strokePoints(v, true);
  }
}

const darken = (c: number, k = 0.55) => {
  const col = Phaser.Display.Color.IntegerToColor(c);
  return Phaser.Display.Color.GetColor(col.red * k, col.green * k, col.blue * k);
};
const lighten = (c: number) => {
  const col = Phaser.Display.Color.IntegerToColor(c);
  return Phaser.Display.Color.GetColor(col.red + (255 - col.red) * 0.55, col.green + (255 - col.green) * 0.55, col.blue + (255 - col.blue) * 0.55);
};

function gem(g: Phaser.GameObjects.Graphics, c: number) {
  poly(g, [[8, 1], [15, 5], [15, 11], [8, 15], [1, 11], [1, 5]], c, darken(c, 0.4));
  poly(g, [[8, 1], [15, 5], [8, 8], [1, 5]], lighten(c));
  poly(g, [[8, 8], [8, 15], [1, 11], [1, 5]], darken(c, 0.8));
  g.fillStyle(0xffffff, 0.9);
  g.fillRect(5, 4, 2, 1);
}

export function createEvoTextures(scene: Phaser.Scene) {
  for (const el of ELEMENT_ORDER) {
    const c = ELEMENTS[el].color;
    // fragmento: lasca pequena
    make(scene, `frag-${el}`, 12, 13, (g) => {
      poly(g, [[5, 0], [11, 5], [8, 12], [2, 11], [0, 4]], c, darken(c, 0.4));
      poly(g, [[5, 0], [11, 5], [5, 6]], lighten(c));
    });
    // pedra: gema lapidada
    make(scene, `stone-${el}`, 16, 16, (g) => gem(g, c));
  }
  make(scene, 'stone-mythic', 16, 16, (g) => {
    gem(g, 0xa855f7);
    g.fillStyle(0xf472b6, 1);
    g.fillRect(10, 9, 2, 2);
    g.fillStyle(0x67e8f9, 1);
    g.fillRect(4, 10, 2, 2);
  });

  // abas: status (barras), evolução (setas), mineração (picareta)
  make(scene, 'tab-status', 14, 14, (g) => {
    g.fillStyle(0x4ade80, 1).fillRect(1, 8, 3, 6);
    g.fillStyle(0xfacc15, 1).fillRect(5, 4, 3, 10);
    g.fillStyle(0x60a5fa, 1).fillRect(9, 1, 3, 13);
  });
  make(scene, 'tab-evo', 14, 14, (g) => {
    poly(g, [[7, 0], [13, 6], [10, 6], [7, 3], [4, 6], [1, 6]], 0xfacc15);
    poly(g, [[7, 6], [13, 12], [10, 12], [7, 9], [4, 12], [1, 12]], 0xf97316);
  });
  make(scene, 'tab-mine', 14, 14, (g) => {
    g.lineStyle(2, 0x92400e, 1);
    g.lineBetween(3, 13, 10, 4);
    poly(g, [[3, 2], [8, 0], [13, 2], [14, 6], [11, 3], [8, 2], [5, 3]], 0xcbd5e1, 0x475569);
  });
}
