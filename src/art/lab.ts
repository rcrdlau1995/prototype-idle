import Phaser from 'phaser';
import { PixelArt } from './pixel';

// Arte do laboratório: o Doutor, a cápsula do monstro inicial e ícones dos menus.

const OUT = 0x111111;

export function createLabTextures(scene: Phaser.Scene) {
  doctor(false).toTexture(scene, 'doctor-idle');
  doctor(true).toTexture(scene, 'doctor-talk');
  capsule().toTexture(scene, 'capsule');

  // gema
  const g = new PixelArt(12, 12);
  g.polygon([[6, 0.5], [11.5, 5], [6, 11.5], [0.5, 5]], 0x22d3ee);
  g.polygon([[6, 0.5], [11.5, 5], [6, 5]], 0x67e8f9);
  g.polygon([[0.5, 5], [6, 5], [6, 11.5]], 0x0891b2);
  g.dots([[5, 2], [4, 3]], 0xecfeff);
  g.outline(0x083344);
  g.toTexture(scene, 'gem');

  // pata (monstros)
  const p = new PixelArt(14, 14);
  p.ellipse(7, 9.5, 3.6, 3, 0xf97316);
  for (const [x, y] of [[2.5, 5.5], [5.5, 3], [8.5, 3], [11.5, 5.5]] as [number, number][]) p.ellipse(x, y, 1.6, 1.8, 0xf97316);
  p.dots([[6, 8], [5, 9]], 0xfdba74);
  p.outline(0x431407);
  p.toTexture(scene, 'icon-paw');

  // pergaminho (missões)
  const s = new PixelArt(14, 14);
  s.rect(3, 2, 8, 10, 0xf5e6c8);
  s.rect(2, 1, 10, 2, 0xd6b98c);
  s.rect(2, 11, 10, 2, 0xd6b98c);
  for (const y of [4, 6, 8]) s.rect(5, y, 4, 1, 0x8b6b4a);
  s.dots([[9, 9]], 0xdc2626);
  s.outline(0x3b2a18);
  s.toTexture(scene, 'icon-scroll');

  // casa (voltar ao laboratório)
  const h = new PixelArt(14, 14);
  h.triangle(0.5, 7, 7, 0.5, 13.5, 7, 0xdc2626);
  h.rect(2, 7, 10, 6, 0xe5e7eb);
  h.rect(6, 9, 3, 4, 0x92400e);
  h.rect(3, 8, 2, 2, 0x60a5fa);
  h.rect(10, 2, 2, 3, 0x6b7280);
  h.outline(0x1f2937);
  h.toTexture(scene, 'icon-home');

  // cadeado (menu bloqueado)
  const l = new PixelArt(9, 10);
  l.rect(2, 0, 5, 1, 0x9ca3af);
  l.rect(1, 1, 1, 4, 0x9ca3af);
  l.rect(7, 1, 1, 4, 0x9ca3af);
  l.rect(0, 4, 9, 6, 0xfacc15);
  l.rect(4, 6, 1, 2, 0x6b4a00);
  l.outline(0x1f2937);
  l.toTexture(scene, 'icon-lock');

  // frasco (prateleira)
  for (const [key, c] of [['flask-g', 0x4ade80], ['flask-p', 0xc084fc], ['flask-o', 0xfb923c], ['flask-b', 0x60a5fa]] as [string, number][]) {
    const f = new PixelArt(8, 11);
    f.rect(3, 0, 2, 3, 0xcbd5e1);
    f.ellipse(4, 7, 3.6, 3.6, 0xcbd5e1);
    f.ellipse(4, 7.5, 2.8, 2.8, c);
    f.dots([[2, 6]], 0xffffff);
    f.outline(0x1e293b);
    f.toTexture(scene, key);
  }
}

/** Doutor: cabelo branco, óculos, bigode, jaleco. 22×34 pixels. */
function doctor(talking: boolean) {
  const a = new PixelArt(22, 34);
  const skin = 0xf1c27d;
  const skinD = 0xd9a066;
  const hair = 0xe5e7eb;
  const coat = 0xf8fafc;
  const coatD = 0xcbd5e1;

  // pernas e sapatos
  a.rect(7, 27, 3, 5, 0x374151);
  a.rect(12, 27, 3, 5, 0x374151);
  a.rect(6, 32, 4, 2, 0x111827);
  a.rect(12, 32, 4, 2, 0x111827);

  // jaleco
  a.polygon([[5, 14], [17, 14], [18.5, 29], [3.5, 29]], coat);
  a.rect(4, 26, 1, 3, coatD);
  a.rect(17, 26, 1, 3, coatD);
  // camisa e gravata
  a.polygon([[9, 14], [13, 14], [12, 21], [10, 21]], 0x93c5fd);
  a.rect(10, 15, 2, 6, 0xdc2626);
  a.set(10, 21, 0xb91c1c);
  // lapelas e bolso com canetas
  a.line(9, 14, 10, 20, coatD);
  a.line(13, 14, 12, 20, coatD);
  a.rect(13, 19, 3, 3, coatD);
  a.dots([[14, 18], [15, 18]], 0x2563eb);
  a.set(14, 18, 0xdc2626);
  // botões
  a.dots([[11, 23], [11, 25]], coatD);

  // braços
  a.rect(3, 15, 2, 10, coat);
  a.rect(17, 15, 2, 10, coat);
  a.rect(3, 22, 2, 1, coatD);
  a.rect(17, 22, 2, 1, coatD);
  a.rect(3, 25, 2, 2, skin);
  if (talking) {
    // braço direito levantado, explicando
    a.rect(17, 15, 2, 10, null as unknown as number);
    for (let i = 0; i < 6; i++) a.rect(18 + Math.floor(i / 2), 15 - i, 2, 1, coat);
    a.rect(20, 7, 2, 3, skin);
    a.set(21, 6, skin);
  } else {
    a.rect(17, 25, 2, 2, skin);
  }

  // cabeça
  a.ellipse(11, 8, 4.6, 5.2, skin);
  a.rect(9, 12, 4, 2, skin); // pescoço
  a.set(15, 8, skinD); // orelha
  a.set(6, 8, skinD);
  // cabelo branco (topo e laterais, meio careca em cima)
  a.rect(6, 3, 2, 5, hair);
  a.rect(14, 3, 2, 5, hair);
  a.rect(7, 2, 8, 2, hair);
  a.dots([[6, 2], [15, 2], [5, 4], [16, 4]], hair);
  // óculos
  a.rect(7, 7, 3, 2, 0x1f2937);
  a.rect(12, 7, 3, 2, 0x1f2937);
  a.set(10, 7, 0x1f2937);
  a.set(11, 7, 0x1f2937);
  a.set(8, 8, 0x93c5fd);
  a.set(13, 8, 0x93c5fd);
  // bigode e boca
  a.rect(8, 10, 6, 1, 0xd1d5db);
  if (talking) a.rect(10, 11, 2, 1, 0x7f1d1d);
  a.set(11, 9, skinD); // nariz

  a.outline(OUT);
  return a;
}

/** Cápsula do monstro inicial: frasco de vidro em pé, tampas de metal, brilho laranja dentro. */
function capsule() {
  const c = new PixelArt(12, 18);
  // tampas de metal
  c.rect(1, 0, 10, 3, 0x64748b);
  c.rect(1, 15, 10, 3, 0x64748b);
  c.rect(1, 0, 10, 1, 0x94a3b8);
  c.rect(1, 15, 10, 1, 0x94a3b8);
  c.rect(5, 16, 2, 1, 0x4ade80); // luz verde
  // vidro
  c.rect(2, 3, 8, 12, 0x164e63);
  // energia laranja girando
  c.ellipse(6, 9, 3, 4, 0xea580c);
  c.ellipse(6, 9, 2, 2.8, 0xfb923c);
  c.ellipse(6, 9, 1, 1.4, 0xfef3c7);
  // reflexo do vidro
  c.rect(3, 4, 1, 9, 0xa5f3fc);
  c.outline(OUT);
  return c;
}
