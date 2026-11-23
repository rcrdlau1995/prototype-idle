import Phaser from 'phaser';
import { PixelArt } from './pixel';

// Ícones de interface em pixel art: moeda, coroa, livro, engrenagem, estrelas.

export function createUiTextures(scene: Phaser.Scene) {
  // moeda
  const c = new PixelArt(9, 9);
  c.ellipse(4.5, 4.5, 4.4, 4.4, 0xd99a00);
  c.ellipse(4.2, 4.2, 3.5, 3.5, 0xffd23f);
  c.rect(4, 2, 1, 5, 0xd99a00);
  c.dots([[2, 3], [3, 2]], 0xfff3a0);
  c.outline(0x6b4a00);
  c.toTexture(scene, 'coin');

  // coroa
  const k = new PixelArt(13, 9);
  k.rect(1, 5, 11, 3, 0xffd23f);
  k.triangle(1, 6, 1, 1, 4, 6, 0xffd23f);
  k.triangle(4, 6, 6.5, 0, 9, 6, 0xffd23f);
  k.triangle(9, 6, 12, 1, 12, 6, 0xffd23f);
  k.rect(1, 7, 11, 1, 0xd99a00);
  k.dots([[6, 6]], 0xef4444);
  k.dots([[3, 6], [9, 6]], 0x60a5fa);
  k.dots([[6, 1]], 0xfff3a0);
  k.outline(0x6b4a00);
  k.toTexture(scene, 'crown');

  // livro (bestiário)
  const b = new PixelArt(14, 14);
  b.rect(2, 2, 10, 11, 0x8b4513);
  b.rect(3, 2, 9, 10, 0xb45309);
  b.rect(3, 11, 9, 1, 0xf5e6c8);
  b.rect(2, 2, 2, 11, 0x6b2f0c);
  b.rect(6, 5, 4, 3, 0xfacc15);
  b.set(7, 6, 0xb45309);
  b.outline(0x2a1206);
  b.toTexture(scene, 'icon-book');

  // engrenagem (configurações)
  const g = new PixelArt(14, 14);
  g.ellipse(7, 7, 5, 5, 0x9ca3af);
  for (const [x, y] of [[6, 0], [6, 11], [0, 6], [11, 6], [2, 2], [10, 2], [2, 10], [10, 10]] as [number, number][]) {
    g.rect(x, y, 2, 2, 0x9ca3af);
  }
  g.ellipse(7, 7, 2, 2, 0x374151);
  g.dots([[4, 4], [5, 3]], 0xe5e7eb);
  g.outline(0x1f2937);
  g.toTexture(scene, 'icon-gear');

  // estrelas
  const star = (fill: number, light: number, line: number) => {
    const s = new PixelArt(13, 13);
    const pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 6.4 : 2.7;
      pts.push([6.5 + Math.cos(ang) * r, 7 + Math.sin(ang) * r]);
    }
    s.polygon(pts, fill);
    s.dots([[6, 3], [6, 4], [5, 5]], light);
    s.outline(line);
    return s;
  };
  star(0xcd7f32, 0xf0b27a, 0x5a3210).toTexture(scene, 'star-bronze');
  star(0xc0c7d1, 0xffffff, 0x4b5563).toTexture(scene, 'star-silver');
  star(0xffd23f, 0xfff3a0, 0x6b4a00).toTexture(scene, 'star-gold');
  star(0x1f2937, 0x374151, 0x4b5563).toTexture(scene, 'star-empty');
}
