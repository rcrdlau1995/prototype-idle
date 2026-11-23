import Phaser from 'phaser';
import { PixelArt } from './pixel';

// Ícones 16×16 dos itens, runas e menus (baú, personagem, loja).

const OUT = 0x2a1810;

function tube(a: PixelArt, pts: [number, number, number][], c: number) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, r0] = pts[i];
    const [x1, y1, r1] = pts[i + 1];
    const n = Math.max(6, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let t = 0; t <= n; t++) {
      const k = t / n;
      const r = r0 + (r1 - r0) * k;
      a.ellipse(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r, r, c);
    }
  }
}

function goo() {
  const a = new PixelArt(16, 16);
  a.triangle(8, 1.5, 4.5, 8, 11.5, 8, 0x6fd45a);
  a.ellipse(8, 10.5, 6, 4.6, 0x6fd45a);
  a.ellipse(6.4, 9.2, 2.6, 1.8, 0xb9f59a);
  a.set(5, 8, 0xffffff);
  a.rect(5, 12, 6, 1, 0x4aa83a);
  a.outline(0x1f5a1c);
  return a;
}

function bone() {
  const a = new PixelArt(16, 16);
  a.line(4, 12, 11, 5, 0xf0e6d0);
  a.line(5, 12, 12, 5, 0xf0e6d0);
  a.line(4, 11, 11, 4, 0xe0d3b8);
  for (const [x, y] of [[3, 12.5], [4.5, 13.5], [11, 3.5], [12.5, 4.5]] as [number, number][]) a.ellipse(x, y, 1.8, 1.8, 0xf0e6d0);
  a.set(3, 12, 0xffffff);
  a.set(11, 3, 0xffffff);
  a.line(5, 13, 12, 6, 0xc9b99a);
  a.outline(0x4a3a28);
  return a;
}

function skull() {
  const a = new PixelArt(16, 16);
  a.ellipse(8, 7, 5.6, 5.2, 0xf0e6d0);
  a.rect(5, 10, 6, 4, 0xf0e6d0);
  a.rect(5, 12, 6, 1, 0x2a1810);
  a.dots([[6, 13], [8, 13], [10, 13]], 0x2a1810);
  a.ellipse(6, 7.5, 1.3, 1.7, 0x2a1810);
  a.ellipse(10, 7.5, 1.3, 1.7, 0x2a1810);
  a.dots([[7.5, 10], [8.5, 10]], 0x6a5a40);
  a.set(4, 4, 0xffffff);
  a.rect(4, 10, 1, 1, 0xc9b99a);
  a.outline(0x4a3a28);
  return a;
}

function horn() {
  const a = new PixelArt(16, 16);
  tube(a, [[4.5, 12.5, 3], [6, 8, 2.2], [9, 4.5, 1.4], [12, 2.5, 0.6]], 0xff8fc0);
  tube(a, [[4, 12, 1.4], [5.2, 8.5, 1]], 0xffc1dc);
  a.rect(2, 13, 6, 2, 0xc2417c);
  a.outline(0x6a1a44);
  return a;
}

function tail() {
  const a = new PixelArt(16, 16);
  tube(a, [[3, 13, 1.6], [5, 9, 1.4], [8, 8, 1.4], [10, 5, 1.2]], 0xff8fc0);
  a.line(3, 12, 5, 9, 0xffc1dc);
  a.triangle(9, 6, 13.5, 0.8, 14.2, 7, 0xff5fa0); // ponta de flecha
  a.triangle(9.5, 5.2, 12, 1.8, 12.6, 5.4, 0xffa0cc);
  a.outline(0x6a1a44);
  return a;
}

function potion(liquid: number, liquidHi: number, edge: number, mark?: 'fire' | 'bolt') {
  const a = new PixelArt(16, 16);
  a.ellipse(8, 10.5, 5.4, 4.6, 0xdff3ff); // vidro
  a.rect(6, 3, 4, 4, 0xdff3ff);
  a.ellipse(8, 11, 4.6, 3.8, liquid);
  a.rect(6, 6, 4, 2, liquid);
  a.rect(5, 8, 6, 1, liquidHi);
  a.rect(6, 1, 4, 2, 0xa8652a); // rolha
  a.set(6, 1, 0xd68a46);
  a.set(5, 9, 0xffffff);
  a.set(5, 10, 0xffffff);
  a.set(4, 11, 0xffffff);
  if (mark === 'fire') {
    a.triangle(8, 8.5, 6.5, 12.5, 9.5, 12.5, 0xffd166);
    a.triangle(8, 10, 7.3, 12.5, 8.8, 12.5, 0xfff1b0);
  } else if (mark === 'bolt') {
    a.polygon([[9.5, 8], [6.5, 11], [8.3, 11], [6.8, 14], [10.2, 10], [8.4, 10]], 0xfff59d);
  }
  a.outline(edge);
  return a;
}

/** Pedra de runa branca com o símbolo do atributo. */
type RuneRarity = 'white' | 'green' | 'blue';
const STONE: Record<RuneRarity, { body: number; shade: number; hi: number; spots: number; out: number }> = {
  white: { body: 0xf4f4f6, shade: 0xd4d4da, hi: 0xffffff, spots: 0xc8c8d0, out: 0x3a3a48 },
  green: { body: 0xb6f0c4, shade: 0x7fcb92, hi: 0xe8fff0, spots: 0x6fbd84, out: 0x1c4a2c },
  blue: { body: 0xb8d6ff, shade: 0x7ea8e8, hi: 0xe6f1ff, spots: 0x6c98da, out: 0x1c3a6e },
};

function rune(type: 1 | 2 | 3 | 4 | 5, rarity: RuneRarity = 'white') {
  const st = STONE[rarity];
  const a = new PixelArt(16, 16);
  a.polygon([[4, 1], [12, 1], [14, 3], [14, 13], [12, 15], [4, 15], [2, 13], [2, 3]], st.body);
  a.rect(3, 12, 10, 3, st.shade); // sombra de baixo
  a.rect(3, 2, 10, 1, st.hi);
  a.dots([[3, 4], [3, 5], [12, 10], [12, 11]], st.spots);
  const cx = 8;
  const cy = 8;
  switch (type) {
    case 1: // espada
      a.line(cx - 3, cy + 3, cx + 3, cy - 3, 0xff5a2a);
      a.line(cx - 2, cy + 3, cx + 3, cy - 2, 0xff5a2a);
      a.line(cx - 4, cy + 1, cx - 1, cy + 4, 0xb23a12);
      a.set(cx - 4, cy + 4, 0xb23a12);
      a.set(cx + 3, cy - 3, 0xffd0b8);
      break;
    case 2: // raio
      a.polygon([[9.5, 3.5], [5.5, 8.5], [8, 8.5], [6.5, 12.5], [10.8, 7], [8.3, 7]], 0xf2a900);
      a.set(9, 4, 0xffe27a);
      break;
    case 3: // escudo
      a.polygon([[4.5, 4], [11.5, 4], [11.5, 8.5], [8, 12.5], [4.5, 8.5]], 0x2f7fd8);
      a.polygon([[8, 4], [11.5, 4], [11.5, 8.5], [8, 12.5]], 0x1c5fb0);
      a.rect(5, 5, 2, 1, 0x8fc4ff);
      break;
    case 4: // estrela de 4 pontas (crítico)
      a.polygon([[8, 3], [9.2, 6.8], [13, 8], [9.2, 9.2], [8, 13], [6.8, 9.2], [3, 8], [6.8, 6.8]], 0x9a3fd0);
      a.set(8, 6, 0xe5c4ff);
      a.set(7, 7, 0xe5c4ff);
      break;
    case 5: // coração
      a.ellipse(6.3, 6.6, 2.3, 2.3, 0xe0306a);
      a.ellipse(9.7, 6.6, 2.3, 2.3, 0xe0306a);
      a.triangle(4, 7.6, 12, 7.6, 8, 12.6, 0xe0306a);
      a.set(5, 5, 0xffc0d4);
      break;
  }
  a.outline(st.out);
  return a;
}

function chest() {
  const a = new PixelArt(16, 16);
  a.rect(2, 7, 12, 7, 0x9a5a28); // corpo
  a.rect(2, 7, 12, 1, 0xc98a4a);
  a.ellipse(8, 7, 6, 4.6, 0xb06a30); // tampa arredondada
  a.rect(2, 7, 12, 1, 0x8a4a1c);
  a.rect(2, 4, 12, 0, 0xb06a30);
  a.rect(2, 9, 12, 1, 0x6a3a14);
  a.rect(5, 2, 1, 12, 0xe0b040); // fita dourada
  a.rect(10, 2, 1, 12, 0xe0b040);
  a.rect(7, 7, 2, 3, 0xf6d060); // fechadura
  a.set(8, 8, 0x6a4a10);
  a.dots([[4, 5], [5, 4]], 0xd8a060);
  a.outline(OUT);
  return a;
}

function hero() {
  // capacete de cavaleiro (ícone genérico de personagem)
  const a = new PixelArt(16, 16);
  a.polygon([[8, 0], [10, 1.5], [9, 4.5], [7, 4.5], [6, 1.5]], 0xd23a3a); // penacho
  a.set(8, 1, 0xff8a8a);
  a.polygon([[3, 5], [5, 3.5], [11, 3.5], [13, 5], [13.5, 13], [11, 15], [5, 15], [2.5, 13]], 0xaab4c4); // elmo
  a.rect(3, 5, 10, 1, 0xdbe3ee); // brilho do topo
  a.rect(4, 4, 8, 1, 0xdbe3ee);
  a.rect(11, 6, 2, 8, 0x7c879a); // sombra do lado direito
  a.rect(4, 12, 8, 3, 0x8d98ab);
  a.rect(4, 7, 8, 2, 0x1a202b); // fenda da viseira
  a.rect(5, 7, 2, 1, 0x3a4658);
  a.dots([[7, 10], [7, 11], [9, 10], [9, 11], [8, 12], [5, 11], [11, 11]], 0x4a5568); // respiros
  a.rect(8, 9, 1, 6, 0x6b7689); // fio do centro
  a.set(4, 6, 0xffffff);
  a.outline(0x1c2230);
  return a;
}

function shop() {
  // barraca com toldo listrado
  const a = new PixelArt(16, 16);
  a.rect(2, 7, 12, 7, 0xb87a3a); // balcão
  a.rect(2, 7, 12, 1, 0xd8a060);
  a.rect(3, 9, 4, 3, 0x6a3a14); // porta
  a.rect(9, 9, 4, 2, 0xf6d060); // vitrine
  a.dots([[10, 10], [12, 10]], 0xe0a020);
  for (let i = 0; i < 6; i++) {
    const c = i % 2 === 0 ? 0xe04040 : 0xfafafa;
    a.polygon([[2 + i * 2, 2], [4 + i * 2, 2], [4 + i * 2, 7], [2 + i * 2, 7]], c);
    a.set(3 + i * 2, 7, c);
  }
  a.rect(2, 1, 12, 1, 0xa82a2a);
  a.dots([[3, 7], [5, 7], [7, 7], [9, 7], [11, 7], [13, 7]], 0xa82a2a);
  a.outline(OUT);
  return a;
}

function mapIcon() {
  // mapa dobrado com duas espadas cruzadas
  const a = new PixelArt(16, 16);
  a.rect(1, 3, 14, 11, 0xe8cf94);
  a.rect(5, 3, 1, 11, 0xd2b676);
  a.rect(10, 3, 1, 11, 0xd2b676);
  a.rect(1, 3, 14, 1, 0xf6e3b4);
  a.dots([[2, 12], [3, 12], [12, 6], [13, 6]], 0xb88d4a);
  a.line(2, 12, 13, 5, 0x4b5568); // espada 1
  a.line(2, 13, 13, 6, 0x6b7689);
  a.line(13, 12, 2, 5, 0x4b5568); // espada 2
  a.line(13, 13, 2, 6, 0x6b7689);
  a.rect(1, 12, 3, 3, 0x7a4a22); // cabos
  a.rect(12, 12, 3, 3, 0x7a4a22);
  a.dots([[4, 11], [11, 11], [5, 12], [10, 12]], 0xf2c14e); // guardas
  a.set(13, 4, 0xffffff);
  a.set(2, 4, 0xffffff);
  a.outline(0x3a2a14);
  return a;
}

// emblemas dos estágios (16×16)
function emblem(kind: 'forest' | 'stone' | 'desert' | 'ice' | 'volcano') {
  const a = new PixelArt(16, 16);
  switch (kind) {
    case 'forest':
      a.rect(7, 10, 2, 5, 0x6b4423);
      a.ellipse(8, 7, 5.5, 5, 0x2f8a3e);
      a.ellipse(6.5, 6, 2.5, 2, 0x4cc063);
      a.ellipse(10, 9.5, 2.5, 1.8, 0x246b30);
      a.outline(0x123a1c);
      break;
    case 'stone':
      a.polygon([[1, 14], [5, 5], [9, 14]], 0x8b94a3);
      a.polygon([[6, 14], [11, 3], [15, 14]], 0x6b7482);
      a.polygon([[11, 3], [15, 14], [12, 14]], 0x4d5563);
      a.polygon([[5, 5], [9, 14], [6, 14]], 0x6f7886);
      a.dots([[4, 8], [10, 7], [10, 9]], 0xc3cad6);
      a.outline(0x20252e);
      break;
    case 'desert':
      a.rect(7, 4, 3, 11, 0x3f9a4c);
      a.rect(3, 7, 3, 5, 0x3f9a4c);
      a.rect(4, 11, 4, 2, 0x3f9a4c);
      a.rect(10, 6, 3, 5, 0x3f9a4c);
      a.rect(9, 10, 3, 2, 0x3f9a4c);
      a.rect(8, 4, 1, 10, 0x62c36e);
      a.rect(1, 14, 14, 1, 0xd9a45b);
      a.outline(0x1c4a24);
      break;
    case 'ice':
      a.polygon([[8, 1], [12, 6], [10, 6], [14, 11], [2, 11], [6, 6], [4, 6]], 0x2d7a78);
      a.polygon([[8, 1], [10, 4], [6, 4]], 0xffffff);
      a.polygon([[6, 6], [10, 6], [11, 8], [5, 8]], 0xe4f4ff);
      a.rect(7, 11, 2, 3, 0x6b4423);
      a.dots([[3, 13], [12, 13], [13, 3]], 0xbfe3f5);
      a.outline(0x16403f);
      break;
    case 'volcano':
      a.polygon([[1, 14], [6, 5], [10, 5], [15, 14]], 0x4a3434);
      a.polygon([[6, 5], [10, 5], [11, 7], [5, 7]], 0xff7a1a);
      a.rect(7, 2, 2, 3, 0xff9a3a);
      a.dots([[6, 1], [9, 0], [11, 2]], 0xffb347);
      a.rect(8, 7, 1, 6, 0xff5a00);
      a.outline(0x1f1212);
      break;
  }
  return a;
}

function lock() {
  const a = new PixelArt(16, 16);
  a.rect(3, 7, 10, 8, 0xc9a23a);
  a.rect(3, 7, 10, 1, 0xf2d675);
  a.rect(5, 2, 1, 6, 0x9ca3af);
  a.rect(10, 2, 1, 6, 0x9ca3af);
  a.rect(6, 1, 4, 1, 0x9ca3af);
  a.rect(7, 10, 2, 3, 0x2a1810);
  a.outline(0x2a1810);
  return a;
}

function star(filled: boolean) {
  const a = new PixelArt(16, 16);
  const pts: [number, number][] = [[8, 1], [10, 6], [15, 6.5], [11, 10], [12.5, 15], [8, 12], [3.5, 15], [5, 10], [1, 6.5], [6, 6]];
  a.polygon(pts, filled ? 0xffd23f : 0x4b5563);
  if (filled) a.dots([[7, 5], [7, 6]], 0xfff3b0);
  a.outline(filled ? 0x7a5a00 : 0x1f2937);
  return a;
}

export const ITEM_ART: Record<string, () => PixelArt> = {
  'item-goo': goo,
  'item-bone': bone,
  'item-skull': skull,
  'item-horn': horn,
  'item-tail': tail,
  'item-potion-red': () => potion(0xe03a3a, 0xff7a7a, 0x4a1010),
  'item-potion-fury': () => potion(0xf5821f, 0xffb25a, 0x5a2408, 'fire'),
  'item-potion-speed': () => potion(0x28b6e0, 0x7ee0ff, 0x0c3a55, 'bolt'),
  'rune-1': () => rune(1),
  'rune-2': () => rune(2),
  'rune-3': () => rune(3),
  'rune-4': () => rune(4),
  'rune-5': () => rune(5),
  'rune-1-green': () => rune(1, 'green'),
  'rune-2-green': () => rune(2, 'green'),
  'rune-3-green': () => rune(3, 'green'),
  'rune-4-green': () => rune(4, 'green'),
  'rune-5-green': () => rune(5, 'green'),
  'rune-1-blue': () => rune(1, 'blue'),
  'rune-2-blue': () => rune(2, 'blue'),
  'rune-3-blue': () => rune(3, 'blue'),
  'rune-4-blue': () => rune(4, 'blue'),
  'rune-5-blue': () => rune(5, 'blue'),
  'icon-map': mapIcon,
  'emblem-forest': () => emblem('forest'),
  'emblem-stone': () => emblem('stone'),
  'emblem-desert': () => emblem('desert'),
  'emblem-ice': () => emblem('ice'),
  'emblem-volcano': () => emblem('volcano'),
  'icon-lock': lock,
  'icon-star': () => star(true),
  'icon-star-off': () => star(false),
  'icon-chest': chest,
  'icon-hero': hero,
  'icon-shop': shop,
};

export function createItemTextures(scene: Phaser.Scene) {
  for (const [key, draw] of Object.entries(ITEM_ART)) draw().toTexture(scene, key);
}
