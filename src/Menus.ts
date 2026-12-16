import Phaser from 'phaser';
import { MONSTERS, MonsterKind } from './config';
import { Bestiary, nextStarAt, starsFor } from './bestiary';
import { Settings } from './settings';
import { sfx } from './audio';

const W = 960;
const H = 540;

function button(scene: Phaser.Scene, x: number, y: number, label: string, bg: string, onClick: () => void) {
  const b = scene.add
    .text(x, y, label, { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: bg, padding: { x: 10, y: 6 } })
    .setInteractive({ useHandCursor: true });
  b.on('pointerdown', () => {
    sfx('click');
    onClick();
  });
  b.on('pointerover', () => b.setAlpha(0.8));
  b.on('pointerout', () => b.setAlpha(1));
  return b;
}

// ---------------------------------------------------------------------
//  Bestiário
// ---------------------------------------------------------------------
const PREVIEW: Record<MonsterKind, string> = { slime: 'slime-normal', skeleton: 'skel-walk1', imp: 'imp-fly1' };
const ORDER: MonsterKind[] = ['slime', 'skeleton', 'imp'];

export class BestiaryScreen {
  private root: Phaser.GameObjects.Container;
  private cards: {
    kind: MonsterKind;
    kills: Phaser.GameObjects.Text;
    extra: Phaser.GameObjects.Text;
    next: Phaser.GameObjects.Text;
    stars: Phaser.GameObjects.Image[];
  }[] = [];

  constructor(private scene: Phaser.Scene, private getData: () => Bestiary) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(210).setVisible(false);
    this.root.add(s.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.96).setInteractive());
    this.root.add(s.add.image(26, 26, 'icon-book').setScale(3));
    this.root.add(s.add.text(56, 12, 'Bestiário', { fontFamily: 'monospace', fontSize: '24px', color: '#ffffff', fontStyle: 'bold' }));
    this.root.add(
      s.add.text(56, 42, 'Estrelas: 100 abates = bronze · 500 = 2 de prata · 1000 = 3 de ouro', {
        fontFamily: 'monospace', fontSize: '11px', color: '#9ca3af',
      }),
    );
    this.root.add(button(s, W - 130, 14, 'Fechar (B)', '#7f1d1d', () => this.close()));

    ORDER.forEach((kind, i) => {
      const def = MONSTERS[kind];
      const x = 25 + i * 310;
      const y = 80;
      this.root.add(s.add.rectangle(x, y, 290, 420, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
      this.root.add(s.add.text(x + 145, y + 18, def.name, { fontFamily: 'monospace', fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5));
      this.root.add(s.add.rectangle(x + 145, y + 120, 200, 150, 0x1f2937));
      this.root.add(s.add.image(x + 145, y + 190, PREVIEW[kind]).setOrigin(0.5, 1).setScale(5));
      const stars = [0, 1, 2].map((k) => s.add.image(x + 95 + k * 50, y + 235, 'star-empty').setScale(3));
      this.root.add(stars);
      const kills = s.add.text(x + 145, y + 280, '', { fontFamily: 'monospace', fontSize: '18px', color: '#facc15' }).setOrigin(0.5);
      const next = s.add.text(x + 145, y + 306, '', { fontFamily: 'monospace', fontSize: '11px', color: '#9ca3af' }).setOrigin(0.5);
      const extra = s.add
        .text(x + 20, y + 330, '', { fontFamily: 'monospace', fontSize: '12px', color: '#d1d5db', lineSpacing: 4 })
        .setOrigin(0, 0);
      this.root.add([kills, next, extra]);
      this.cards.push({ kind, kills, extra, next, stars });
    });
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

  refresh() {
    if (!this.isOpen) return;
    const data = this.getData();
    for (const c of this.cards) {
      const e = data[c.kind];
      const def = MONSTERS[c.kind];
      const { stars, kind } = starsFor(e.kills);
      c.stars.forEach((img, k) => img.setTexture(k < stars && kind ? `star-${kind}` : 'star-empty'));
      c.kills.setText(`Derrotados: ${e.kills}`);
      const n = nextStarAt(e.kills);
      c.next.setText(n === null ? 'Todas as estrelas!' : `Próxima estrela em ${n} (faltam ${n - e.kills})`);
      c.extra.setText(
        [`Dourados: ${e.golden}`, `Chefes: ${e.boss}`, `Habilidade: ${def.skillName}`, `Alcance: ${def.skillRange}`].join('\n'),
      );
    }
  }
}

// ---------------------------------------------------------------------
//  Configurações (engrenagem)
// ---------------------------------------------------------------------
export class SettingsPanel {
  private root: Phaser.GameObjects.Container;
  private sfxBtn: Phaser.GameObjects.Text;
  private musicBtn: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, private settings: Settings, private onChange: (s: Settings) => void) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(220).setVisible(false);
    this.root.add(s.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.6).setInteractive());
    this.root.add(s.add.rectangle(W / 2, H / 2, 380, 230, 0x111827).setStrokeStyle(2, 0x4b5563));
    this.root.add(s.add.image(W / 2 - 150, H / 2 - 88, 'icon-gear').setScale(2));
    this.root.add(s.add.text(W / 2 - 126, H / 2 - 101, 'Configurações', { fontFamily: 'monospace', fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }));
    const label = (y: number, t: string) =>
      this.root.add(s.add.text(W / 2 - 160, y, t, { fontFamily: 'monospace', fontSize: '16px', color: '#e5e7eb' }));
    label(H / 2 - 44, 'Som');
    label(H / 2 + 4, 'Música');
    this.root.add(s.add.text(W / 2 - 160, H / 2 + 26, '(ainda não tem música no jogo)', { fontFamily: 'monospace', fontSize: '10px', color: '#6b7280' }));
    this.sfxBtn = button(s, W / 2 + 40, H / 2 - 50, '', '#065f46', () => this.toggle('sfx'));
    this.musicBtn = button(s, W / 2 + 40, H / 2 - 2, '', '#065f46', () => this.toggle('music'));
    this.root.add([this.sfxBtn, this.musicBtn]);
    this.root.add(button(s, W / 2 - 34, H / 2 + 64, 'Fechar', '#7f1d1d', () => this.close()));
    this.render();
  }

  private toggle(k: keyof Settings) {
    this.settings[k] = !this.settings[k];
    this.onChange(this.settings);
    this.render();
  }

  private render() {
    const set = (b: Phaser.GameObjects.Text, on: boolean) => b.setText(on ? 'Ligado' : 'Desligado').setBackgroundColor(on ? '#065f46' : '#4b5563');
    set(this.sfxBtn, this.settings.sfx);
    set(this.musicBtn, this.settings.music);
  }

  get isOpen() {
    return this.root.visible;
  }
  open() {
    this.root.setVisible(true);
  }
  close() {
    this.root.setVisible(false);
  }
  toggleOpen() {
    if (this.isOpen) this.close();
    else this.open();
  }
}
