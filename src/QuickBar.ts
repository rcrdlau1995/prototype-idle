import Phaser from 'phaser';
import { Buffs, ItemId, ITEMS, QuickSlot, Inventory, countOf } from './items';
import { INVENTORY } from './config';

interface Cell {
  bg: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Image;
  count: Phaser.GameObjects.Text;
  auto: Phaser.GameObjects.Text;
  timer: Phaser.GameObjects.Text;
  dim: Phaser.GameObjects.Rectangle;
}

/** 3 atalhos de consumíveis no HUD: clique (ou tecla 1/2/3) usa; botão direito liga/desliga o auto. */
export class QuickBar {
  private cells: Cell[] = [];
  readonly size = 40;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    depth: number,
    private onUse: (i: number) => void,
    private onToggleAuto: (i: number) => void,
  ) {
    for (let i = 0; i < INVENTORY.quickSlots; i++) {
      const cx = x + i * (this.size + 8);
      const bg = scene.add.rectangle(cx, y, this.size, this.size, 0x111827, 0.85).setOrigin(0).setStrokeStyle(2, 0x4b5563).setDepth(depth).setInteractive({ useHandCursor: true });
      const icon = scene.add.image(cx + this.size / 2, y + this.size / 2, 'item-potion-red').setScale(2).setDepth(depth + 1).setVisible(false);
      const dim = scene.add.rectangle(cx, y, this.size, this.size, 0x000000, 0.55).setOrigin(0).setDepth(depth + 2).setVisible(false);
      const count = scene.add.text(cx + this.size - 3, y + this.size - 2, '', { fontFamily: 'monospace', fontSize: '12px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(1, 1).setStroke('#000000', 3).setDepth(depth + 3);
      const key = scene.add.text(cx + 3, y + 1, String(i + 1), { fontFamily: 'monospace', fontSize: '10px', color: '#9ca3af' }).setStroke('#000000', 3).setDepth(depth + 3);
      const auto = scene.add.text(cx + this.size - 3, y + 1, 'A', { fontFamily: 'monospace', fontSize: '10px', color: '#4ade80', fontStyle: 'bold' }).setOrigin(1, 0).setStroke('#000000', 3).setDepth(depth + 3).setVisible(false);
      const timer = scene.add.text(cx + this.size / 2, y + this.size / 2, '', { fontFamily: 'monospace', fontSize: '14px', color: '#fde68a', fontStyle: 'bold' }).setOrigin(0.5).setStroke('#000000', 3).setDepth(depth + 4);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => (p.rightButtonDown() ? this.onToggleAuto(i) : this.onUse(i)));
      void key;
      this.cells.push({ bg, icon, count, auto, timer, dim });
    }
  }

  update(inv: Inventory, quick: QuickSlot[], buffs: Buffs) {
    this.cells.forEach((c, i) => {
      const q = quick[i];
      const id = q.id;
      c.auto.setVisible(q.auto && !!id);
      if (!id) {
        c.icon.setVisible(false);
        c.count.setText('');
        c.timer.setText('');
        c.dim.setVisible(false);
        c.bg.setStrokeStyle(2, 0x4b5563);
        return;
      }
      const n = countOf(inv, id);
      c.icon.setTexture(ITEMS[id].icon).setVisible(true);
      c.count.setText(String(n));
      const left = this.buffLeft(id, buffs);
      c.timer.setText(left > 0 ? String(Math.ceil(left)) : '');
      c.dim.setVisible(n === 0 || left > 0);
      c.bg.setStrokeStyle(2, left > 0 ? 0xfacc15 : q.auto ? 0x22c55e : 0x4b5563);
    });
  }

  private buffLeft(id: ItemId, b: Buffs) {
    return id === 'potionFury' ? b.fury : id === 'potionSpeed' ? b.speed : 0;
  }
}
