import Phaser from 'phaser';
import { RARITIES } from './config';
import { Stack, itemIcon, rarityOf } from './items';
import { sfx } from './audio';

export const W = 960;
export const H = 540;
export const FONT = 'monospace';

export function makeButton(scene: Phaser.Scene, x: number, y: number, label: string, bg: string, onClick: () => void, fontSize = 14) {
  const b = scene.add
    .text(x, y, label, { fontFamily: FONT, fontSize: `${fontSize}px`, color: '#ffffff', backgroundColor: bg, padding: { x: 10, y: 6 } })
    .setInteractive({ useHandCursor: true });
  b.on('pointerdown', () => {
    sfx('click');
    onClick();
  });
  b.on('pointerover', () => b.setAlpha(0.8));
  b.on('pointerout', () => b.setAlpha(1));
  return b;
}

export function title(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, icon: string, text: string, sub: string) {
  parent.add(scene.add.image(28, 28, icon).setScale(3));
  parent.add(scene.add.text(58, 10, text, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', fontStyle: 'bold' }));
  parent.add(scene.add.text(58, 40, sub, { fontFamily: FONT, fontSize: '11px', color: '#9ca3af' }));
}

/** Um quadrado de item: moldura, ícone e número pequeno (quantidade) no canto. */
export class ItemCell {
  readonly bg: Phaser.GameObjects.Rectangle;
  private icon: Phaser.GameObjects.Image;
  private count: Phaser.GameObjects.Text;
  private value: Phaser.GameObjects.Text;
  stack: Stack | null = null;

  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, readonly x: number, readonly y: number, readonly size: number, scale = 2.5) {
    this.bg = scene.add.rectangle(x, y, size, size, 0x1f2937).setOrigin(0).setStrokeStyle(2, 0x374151);
    this.icon = scene.add.image(x + size / 2, y + size / 2, 'item-goo').setScale(scale).setVisible(false);
    this.count = scene.add
      .text(x + size - 4, y + size - 3, '', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(1, 1)
      .setStroke('#000000', 3);
    const big = size >= 80;
    // número do atributo da runa, no canto de cima
    this.value = scene.add
      .text(x + 4, y + 2, '', { fontFamily: FONT, fontSize: big ? '20px' : size >= 48 ? '13px' : '11px', color: '#ffffff', fontStyle: 'bold' })
      .setStroke('#000000', big ? 4 : 3);
    parent.add([this.bg, this.icon, this.count, this.value]);
  }

  set(s: Stack | null) {
    this.stack = s;
    if (!s) {
      this.icon.setVisible(false);
      this.count.setText('');
      this.value.setText('');
      return;
    }
    if (s.rune) this.value.setText(`+${s.rune.value}`).setColor(RARITIES[rarityOf(s.rune)].css);
    else this.value.setText('');
    this.icon.setTexture(itemIcon(s)).setVisible(true);
    this.count.setText(s.count > 1 ? String(s.count) : '');
  }

  setSelected(on: boolean) {
    this.bg.setStrokeStyle(2, on ? 0xfacc15 : 0x374151);
  }

  /** Mostra um número livre no canto (ex.: quantidade total). */
  setCount(n: number | string) {
    this.count.setText(String(n));
  }

  on(onDown: (p: Phaser.Input.Pointer) => void, onOver?: () => void, onOut?: () => void) {
    this.bg.setInteractive({ useHandCursor: true });
    this.bg.on('pointerdown', onDown);
    this.bg.on('pointerover', () => {
      this.bg.setFillStyle(0x2b3648);
      onOver?.();
    });
    this.bg.on('pointerout', () => {
      this.bg.setFillStyle(0x1f2937);
      onOut?.();
    });
  }
}

/** Monta uma grade de células. */
export function makeGrid(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, x: number, y: number, cols: number, rows: number, size: number, gap: number) {
  const cells: ItemCell[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push(new ItemCell(scene, parent, x + c * (size + gap), y + r * (size + gap), size));
  return cells;
}

export function shiftHeld(p: Phaser.Input.Pointer): boolean {
  return !!(p.event as MouseEvent | undefined)?.shiftKey;
}
