import Phaser from 'phaser';
import { drawIcon, IconKind } from './icons';

interface Slot {
  size: number;
  cx: number;
  cy: number;
  icon: Phaser.GameObjects.Graphics;
  pic: Phaser.GameObjects.Image;
  plus: Phaser.GameObjects.Text;
  sweep: Phaser.GameObjects.Graphics;
  text: Phaser.GameObjects.Text;
  kind: IconKind | null;
  tex: string | null;
}

/** 4 espaços de habilidade. O 4º (ultimate) é maior. Mostra a recarga estilo LoL. */
export class SkillBar {
  private slots: Slot[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number, depth: number) {
    const sizes = [46, 46, 46, 58];
    let cx = x;
    sizes.forEach((size) => {
      const center = cx + size / 2;
      const cy = y + 29;
      scene.add.rectangle(center, cy, size, size, 0x111827).setStrokeStyle(2, 0x4b5563).setDepth(depth);
      const plus = scene.add
        .text(center, cy, '+', { fontFamily: 'monospace', fontSize: '26px', color: '#4b5563' })
        .setOrigin(0.5)
        .setDepth(depth + 1);
      const icon = scene.add.graphics({ x: center, y: cy }).setDepth(depth + 1);
      const pic = scene.add.image(center, cy, 'fireball-a').setDepth(depth + 1).setVisible(false);
      const sweep = scene.add.graphics().setDepth(depth + 2);
      const text = scene.add
        .text(center, cy, '', { fontFamily: 'monospace', fontSize: size > 50 ? '20px' : '17px', color: '#ffffff', fontStyle: 'bold' })
        .setOrigin(0.5)
        .setStroke('#000000', 4)
        .setDepth(depth + 3);
      this.slots.push({ size, cx: center, cy, icon, pic, plus, sweep, text, kind: null, tex: null });
      cx += size + 8;
    });
  }

  /** `tex`: arte própria do personagem (substitui o ícone desenhado). */
  setIcon(index: number, kind: IconKind | null, tex?: string) {
    const s = this.slots[index];
    if (s.kind === kind && s.tex === (tex ?? null)) return;
    s.kind = kind;
    s.tex = tex ?? null;
    s.plus.setVisible(!kind);
    s.icon.clear();
    s.pic.setVisible(false);
    if (kind && tex) {
      s.pic.setTexture(tex).setVisible(true);
      s.pic.setScale((s.size - 8) / Math.max(s.pic.width, s.pic.height));
    } else if (kind === 'fireball' || kind === 'ultimate') {
      // esses dois usam a mesma arte de pixel que voa na tela
      const key = kind === 'fireball' ? 'fireball-a' : 'ult-a';
      s.pic.setTexture(key).setVisible(true);
      s.pic.setScale((s.size - 6) / (kind === 'fireball' ? 34 : 64));
    } else if (kind) drawIcon(s.icon, kind, s.size - 6);
  }

  /** remaining/total em segundos. remaining <= 0 = pronta. */
  setCooldown(index: number, remaining: number, total: number) {
    const s = this.slots[index];
    s.sweep.clear();
    if (!s.kind || remaining <= 0 || total <= 0) {
      s.text.setText('');
      return;
    }
    const frac = Math.min(1, remaining / total);
    // a parte escura começa cheia e vai "abrindo" no sentido horário a partir do topo
    const start = -90 + (1 - frac) * 360;
    const half = s.size / 2;
    const pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(s.cx, s.cy)];
    for (let a = start; a <= 270.001; a += 4) pts.push(squarePoint(s.cx, s.cy, half, a));
    pts.push(squarePoint(s.cx, s.cy, half, 270));
    s.sweep.fillStyle(0x000000, 0.68);
    s.sweep.fillPoints(pts, true);
    // borda clara na "ponteiro" do relógio
    const tip = squarePoint(s.cx, s.cy, half, start);
    s.sweep.lineStyle(2, 0xffffff, 0.5);
    s.sweep.lineBetween(s.cx, s.cy, tip.x, tip.y);
    s.text.setText(remaining >= 1 ? `${Math.ceil(remaining)}` : remaining.toFixed(1));
  }
}

/** Ponto onde um raio saindo do centro, no ângulo dado, toca a borda do quadrado. */
function squarePoint(cx: number, cy: number, half: number, deg: number) {
  const r = Phaser.Math.DegToRad(deg);
  const c = Math.cos(r);
  const s = Math.sin(r);
  const t = half / Math.max(Math.abs(c), Math.abs(s));
  return new Phaser.Math.Vector2(cx + c * t, cy + s * t);
}
