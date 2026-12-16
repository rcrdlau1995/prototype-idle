import Phaser from 'phaser';
import {
  BRANCH_INFO, MAX_TALENT_LEVEL, TALENTS, TALENT_BY_ID, TalentDef, TalentId, Talents, requirementsMet, upgradeCost,
} from './talents';
import { drawIcon, IconKind } from './icons';

const W = 960;
const H = 540;
const HUB = { x: 480, y: 282 };
const DEPTH = 200;

interface NodeView {
  def: TalentDef;
  size: number;
  box: Phaser.GameObjects.Rectangle;
  level: Phaser.GameObjects.Text;
  lock: Phaser.GameObjects.Graphics;
  name: Phaser.GameObjects.Text;
  note?: Phaser.GameObjects.Text;
  icon?: Phaser.GameObjects.Graphics;
}

export interface TalentHost {
  getTalents(): Talents;
  getGold(): number;
  getDragonLevel(): number;
  upgrade(id: TalentId): void;
  addGold(n: number): void;
}

const ICONS: Partial<Record<TalentId, IconKind>> = {
  fireball: 'fireball',
  ultimate: 'ultimate',
  claw: 'claw',
  flameClaw: 'flameClaw',
};

const GLYPHS: Partial<Record<TalentId, string>> = {
  burn: 'QUE', range: 'DIS', cdr: 'REC', doubleClaw: 'x2', critClaw: 'CRT',
  scales: 'ESC', armor: 'DEF', wings: 'ASA', bloodlust: 'SDS', scholar: 'XP', greed: '$', chest: 'BAÚ',
};

/** Tela da árvore de talentos (sobreposta ao jogo, que continua rodando atrás). */
export class TalentScreen {
  private root: Phaser.GameObjects.Container;
  private lines: Phaser.GameObjects.Graphics;
  private nodes: NodeView[] = [];
  private lineLabels: { def: TalentDef; text: Phaser.GameObjects.Text }[] = [];
  private goldText: Phaser.GameObjects.Text;
  private selected: TalentId = 'fireball';
  private dTitle: Phaser.GameObjects.Text;
  private dBody: Phaser.GameObjects.Text;
  private dButton: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, private host: TalentHost) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(DEPTH).setVisible(false);

    const bg = s.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.97).setInteractive();
    this.root.add(bg);
    this.lines = s.add.graphics();
    this.root.add(this.lines);

    this.root.add(s.add.text(16, 12, 'Árvore de Talentos', { fontFamily: 'monospace', fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }));
    this.goldText = s.add.text(16, 42, '', { fontFamily: 'monospace', fontSize: '16px', color: '#facc15' });
    this.root.add(this.goldText);
    this.root.add(
      s.add.text(16, 66, 'Clique num talento para ver detalhes', { fontFamily: 'monospace', fontSize: '11px', color: '#9ca3af' }),
    );

    this.root.add(this.button(W - 250, 14, '+100 ouro', '#065f46', () => {
      this.host.addGold(100);
      this.refresh();
    }));
    this.root.add(this.button(W - 120, 14, 'Fechar (T)', '#7f1d1d', () => this.close()));

    // títulos dos ramos
    const title = (x: number, y: number, b: keyof typeof BRANCH_INFO) =>
      this.root.add(
        s.add.text(x, y, BRANCH_INFO[b].name, { fontFamily: 'monospace', fontSize: '12px', color: hex(BRANCH_INFO[b].color), fontStyle: 'bold' })
          .setOrigin(0.5),
      );
    title(480, 62, 'skills');
    title(700, 158, 'attack');
    title(205, 158, 'status');
    title(560, 352, 'economy');

    // centro
    this.root.add(s.add.circle(HUB.x, HUB.y, 22, 0x8b2e1f).setStrokeStyle(3, 0xffd166));
    this.root.add(s.add.text(HUB.x, HUB.y, 'DRG', { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5));

    // rótulos "Nv X" das linhas
    for (const d of TALENTS) {
      if (!d.requires) continue;
      const p = TALENT_BY_ID[d.requires.id];
      const vertical = Math.abs(p.x - d.x) < 4;
      const mx = (p.x + d.x) / 2 + (vertical ? 50 : 0);
      const my = (p.y + d.y) / 2;
      const t = s.add
        .text(mx, my, `Nv ${d.requires.level}`, { fontFamily: 'monospace', fontSize: '10px', color: '#e5e7eb', backgroundColor: '#111827', padding: { x: 3, y: 1 } })
        .setOrigin(0.5);
      this.root.add(t);
      this.lineLabels.push({ def: d, text: t });
    }

    for (const d of TALENTS) this.nodes.push(this.makeNode(d));

    // painel de detalhes
    const px = 742;
    const py = 404;
    this.root.add(s.add.rectangle(px, py, 206, 128, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
    this.dTitle = s.add.text(px + 10, py + 8, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', fontStyle: 'bold' });
    this.dBody = s.add.text(px + 10, py + 28, '', { fontFamily: 'monospace', fontSize: '10px', color: '#d1d5db', wordWrap: { width: 188 }, lineSpacing: 2 });
    this.dButton = this.button(px + 10, py + 98, '', '#b45309', () => this.tryUpgrade());
    this.root.add([this.dTitle, this.dBody, this.dButton]);
  }

  get isOpen() {
    return this.root.visible;
  }

  open() {
    this.root.setVisible(true);
    this.refresh();
  }

  close() {
    this.root.setVisible(false);
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  private button(x: number, y: number, label: string, bg: string, onClick: () => void) {
    const b = this.scene.add
      .text(x, y, label, { fontFamily: 'monospace', fontSize: '13px', color: '#ffffff', backgroundColor: bg, padding: { x: 8, y: 5 } })
      .setInteractive({ useHandCursor: true });
    b.on('pointerdown', onClick);
    b.on('pointerover', () => b.setAlpha(0.8));
    b.on('pointerout', () => b.setAlpha(1));
    return b;
  }

  private makeNode(d: TalentDef): NodeView {
    const s = this.scene;
    const size = d.big ? 58 : 46;
    const box = s.add.rectangle(d.x, d.y, size, size, 0x1f2937).setInteractive({ useHandCursor: true });
    box.on('pointerdown', () => {
      this.selected = d.id;
      this.refresh();
    });
    const level = s.add
      .text(d.x, d.y + size / 2 - 8, '', { fontFamily: 'monospace', fontSize: '10px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setStroke('#000000', 3);
    const lock = s.add.graphics({ x: d.x, y: d.y - 4 });
    lock.lineStyle(3, 0x9ca3af);
    lock.strokeCircle(0, -5, 6);
    lock.fillStyle(0x9ca3af);
    lock.fillRect(-9, -3, 18, 13);
    const name = s.add
      .text(d.x, d.y + size / 2 + 8, d.name, { fontFamily: 'monospace', fontSize: '10px', color: '#e5e7eb' })
      .setOrigin(0.5);
    this.root.add([box, level, lock, name]);
    const view: NodeView = { def: d, size, box, level, lock, name };
    const iconKind = ICONS[d.id];
    if (iconKind) {
      view.icon = s.add.graphics({ x: d.x, y: d.y - 4 });
      drawIcon(view.icon, iconKind, size - 16);
      this.root.add(view.icon);
    } else {
      const glyph = s.add
        .text(d.x, d.y - 5, GLYPHS[d.id] ?? d.name.slice(0, 3).toUpperCase(), { fontFamily: 'monospace', fontSize: '12px', color: hex(BRANCH_INFO[d.branch].color), fontStyle: 'bold' })
        .setOrigin(0.5);
      this.root.add(glyph);
      view.icon = undefined;
      (view as NodeView & { glyph?: Phaser.GameObjects.Text }).glyph = glyph;
    }
    if (d.requiresDragonLevel) {
      view.note = s.add
        .text(d.x, d.y + size / 2 + 20, `Dragão Nv ${d.requiresDragonLevel}`, { fontFamily: 'monospace', fontSize: '9px', color: '#f87171' })
        .setOrigin(0.5);
      this.root.add(view.note);
    }
    return view;
  }

  refresh() {
    if (!this.isOpen) return;
    const t = this.host.getTalents();
    const gold = this.host.getGold();
    const dl = this.host.getDragonLevel();
    this.goldText.setText(`Ouro: ${gold}`);

    // linhas
    const g = this.lines;
    g.clear();
    const line = (x1: number, y1: number, x2: number, y2: number, on: boolean, color: number) => {
      g.lineStyle(on ? 3 : 2, on ? color : 0x374151, 1);
      g.lineBetween(x1, y1, x2, y2);
    };
    for (const d of TALENTS) {
      const color = BRANCH_INFO[d.branch].color;
      if (!d.requires) line(HUB.x, HUB.y, d.x, d.y, true, color);
      else {
        const p = TALENT_BY_ID[d.requires.id];
        line(p.x, p.y, d.x, d.y, (t[d.requires.id] ?? 0) >= d.requires.level, color);
      }
    }
    for (const l of this.lineLabels) {
      const met = (t[l.def.requires!.id] ?? 0) >= l.def.requires!.level;
      l.text.setColor(met ? '#86efac' : '#e5e7eb');
    }

    // nós
    for (const n of this.nodes) {
      const lvl = t[n.def.id] ?? 0;
      const unlocked = lvl > 0;
      const color = BRANCH_INFO[n.def.branch].color;
      const cost = upgradeCost(lvl);
      const canBuy = unlocked && cost !== null && gold >= cost;
      n.box.setFillStyle(unlocked ? 0x1f2937 : 0x0b0f17);
      n.box.setStrokeStyle(n.def.id === this.selected ? 4 : 2, unlocked ? (canBuy ? 0x86efac : color) : 0x374151);
      n.lock.setVisible(!unlocked);
      n.icon?.setVisible(unlocked).setAlpha(1);
      const glyph = (n as NodeView & { glyph?: Phaser.GameObjects.Text }).glyph;
      glyph?.setVisible(unlocked);
      n.level.setText(unlocked ? `${lvl}/${MAX_TALENT_LEVEL}` : '');
      n.name.setColor(unlocked ? '#e5e7eb' : '#6b7280');
      n.note?.setVisible(dl < (n.def.requiresDragonLevel ?? 0));
    }

    // detalhes
    const d = TALENT_BY_ID[this.selected];
    const lvl = t[d.id] ?? 0;
    const lines: string[] = [];
    lines.push(lvl > 0 ? `Nível ${lvl}/${MAX_TALENT_LEVEL}${d.active ? '  (equipável)' : '  (passiva)'}` : 'Bloqueado');
    if (lvl > 0) lines.push(`Agora: ${d.describe(d.values[lvl - 1])}`);
    if (lvl < MAX_TALENT_LEVEL) lines.push(`${lvl > 0 ? 'Próximo' : 'Nível 1'}: ${d.describe(d.values[lvl])}`);
    if (lvl === 0) {
      const req: string[] = [];
      if (d.requires) req.push(`${TALENT_BY_ID[d.requires.id].name} Nv ${d.requires.level}`);
      if (d.requiresDragonLevel) req.push(`Dragão Nv ${d.requiresDragonLevel}`);
      lines.push(`Requer: ${req.join(' + ')}`);
    }
    this.dTitle.setText(d.name);
    this.dBody.setText(lines.join('\n'));
    const cost = upgradeCost(lvl);
    if (lvl === 0) {
      this.dButton.setText(requirementsMet(t, d.id, dl) ? 'Liberar' : 'Bloqueado').setBackgroundColor('#374151');
    } else if (cost === null) {
      this.dButton.setText('Nível máximo').setBackgroundColor('#374151');
    } else {
      this.dButton.setText(`Melhorar: ${cost} ouro`).setBackgroundColor(gold >= cost ? '#b45309' : '#374151');
    }
  }

  private tryUpgrade() {
    this.host.upgrade(this.selected);
    this.refresh();
  }
}

function hex(n: number) {
  return `#${n.toString(16).padStart(6, '0')}`;
}
