import Phaser from 'phaser';
import { Equipped, Inventory, RUNE_INFO, RUNE_TYPES, RuneType, StatBonus, listOwned, runeEffectText } from './items';
import { sfx } from './audio';
import { CharacterDef, CharacterId } from './characters';
import { FONT, H, ItemCell, W, makeButton, makeGrid, title } from './ui';

export interface CharacterHost {
  inv: () => Inventory;
  equipped: () => Equipped;
  bonus: () => StatBonus;
  equip: (key: string) => void;
  unequip: (type: RuneType) => void;
  previewTexture: () => string;
  characters: () => CharacterDef[];
  current: () => CharacterId;
  levelOf: (id: CharacterId) => number;
  select: (id: CharacterId) => void;
  stats: () => string;
}

const PAGE = 12; // runas disponíveis por página

/** Tela do personagem: 5 runas equipadas + as que podem ser equipadas. */
export class CharacterScreen {
  private root: Phaser.GameObjects.Container;
  private slots: { cell: ItemCell; label: Phaser.GameObjects.Text; eff: Phaser.GameObjects.Text }[] = [];
  private avail: ItemCell[] = [];
  private keys: (string | null)[] = [];
  private page = 0;
  private pageText: Phaser.GameObjects.Text;
  private info: Phaser.GameObjects.Text;
  private statsText: Phaser.GameObjects.Text;
  private bonusText: Phaser.GameObjects.Text;
  private preview: Phaser.GameObjects.Image;
  private roster: { def: CharacterDef; bg: Phaser.GameObjects.Rectangle; img: Phaser.GameObjects.Image; tag: Phaser.GameObjects.Text; lvl: Phaser.GameObjects.Text }[] = [];
  private charName: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, private host: CharacterHost) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(210).setVisible(false);
    this.root.add(s.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.96).setInteractive());
    title(s, this.root, 'icon-hero', 'Personagem', 'Clique numa runa equipada pra tirar · clique numa disponível pra equipar');
    this.root.add(makeButton(s, W - 130, 14, 'Fechar (C)', '#7f1d1d', () => this.close()));

    // Personagens + retrato + atributos
    this.root.add(s.add.rectangle(40, 74, 260, 420, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
    this.root.add(s.add.text(54, 82, 'Personagens', { fontFamily: FONT, fontSize: '14px', color: '#ffffff', fontStyle: 'bold' }));
    this.root.add(s.add.text(290, 84, 'só 1 luta por vez', { fontFamily: FONT, fontSize: '9px', color: '#6b7280' }).setOrigin(1, 0));
    host.characters().forEach((def, i) => {
      const x = 52 + (i % 3) * 82;
      const y = 104 + Math.floor(i / 3) * 90;
      const bg = s.add.rectangle(x, y, 76, 82, 0x1f2937).setOrigin(0).setStrokeStyle(2, 0x374151).setInteractive({ useHandCursor: true });
      const img = s.add.image(x + 38, y + 62, def.portrait).setOrigin(0.5, 1);
      const k = Math.min(1.6, 50 / Math.max(img.width, img.height));
      img.setScale(Math.max(1, Math.floor(k * 2) / 2));
      const tag = s.add.text(x + 38, y + 68, '', { fontFamily: FONT, fontSize: '9px', color: '#facc15', fontStyle: 'bold' }).setOrigin(0.5, 0);
      const lvl = s.add.text(x + 5, y + 4, '', { fontFamily: FONT, fontSize: '10px', color: '#93c5fd', fontStyle: 'bold' });
      bg.on('pointerdown', () => {
        sfx('click');
        this.host.select(def.id);
        this.refresh();
      });
      bg.on('pointerover', () => this.info.setText(`${def.name}: ${def.desc}`));
      bg.on('pointerout', () => this.info.setText(''));
      this.root.add([bg, img, tag, lvl]);
      this.roster.push({ def, bg, img, tag, lvl });
    });
    this.charName = s.add.text(170, 196, '', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5, 0);
    this.root.add(this.charName);
    this.preview = s.add.image(170, 300, 'finalD-walk1').setOrigin(0.5, 1);
    this.root.add(this.preview);
    this.statsText = s.add.text(54, 312, '', { fontFamily: FONT, fontSize: '11px', color: '#e5e7eb', lineSpacing: 3 });
    this.root.add(this.statsText);
    this.bonusText = s.add.text(54, 410, '', { fontFamily: FONT, fontSize: '10px', color: '#86efac', lineSpacing: 2, wordWrap: { width: 232 } });
    this.root.add(this.bonusText);

    // 5 runas equipadas
    this.root.add(s.add.rectangle(320, 74, 600, 192, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
    this.root.add(s.add.text(334, 82, 'Runas equipadas', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }));
    RUNE_TYPES.forEach((t, i) => {
      const x = 334 + i * 116;
      const cell = new ItemCell(s, this.root, x + 6, 110, 92, 4);
      const label = s.add.text(x + 52, 208, `${t} · ${RUNE_INFO[t].name}`, { fontFamily: FONT, fontSize: '11px', color: '#facc15', fontStyle: 'bold' }).setOrigin(0.5, 0);
      const eff = s.add.text(x + 52, 224, '', { fontFamily: FONT, fontSize: '10px', color: '#9ca3af', align: 'center', wordWrap: { width: 108 } }).setOrigin(0.5, 0);
      this.root.add([label, eff]);
      cell.on(
        () => {
          if (this.host.equipped()[i]) {
            sfx('click');
            this.host.unequip(t);
          }
        },
        () => {
          const r = this.host.equipped()[i];
          this.info.setText(r ? `Runa de ${RUNE_INFO[t].name} +${r.value}: ${runeEffectText(r)}. (clique pra tirar)` : `Espaço da runa ${t} (${RUNE_INFO[t].name}) — vazio.`);
        },
        () => this.info.setText(''),
      );
      this.slots.push({ cell, label, eff });
    });

    // Runas disponíveis
    this.root.add(s.add.rectangle(320, 278, 600, 216, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
    this.root.add(s.add.text(334, 286, 'Runas que você tem', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }));
    this.avail = makeGrid(s, this.root, 334, 312, 6, 2, 58, 6);
    this.avail.forEach((c, i) =>
      c.on(
        () => {
          const k = this.keys[i];
          if (k) {
            sfx('click');
            this.host.equip(k);
          }
        },
        () => {
          if (c.stack?.rune) this.info.setText(`Runa de ${RUNE_INFO[c.stack.rune.type].name} +${c.stack.rune.value}: ${runeEffectText(c.stack.rune)}. (clique pra equipar)`);
        },
        () => this.info.setText(''),
      ),
    );
    this.pageText = s.add.text(580, 290, '', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }).setOrigin(0.5, 0);
    this.root.add(this.pageText);
    this.root.add(makeButton(s, 818, 284, '◄', '#374151', () => this.turn(-1), 12));
    this.root.add(makeButton(s, 862, 284, '►', '#374151', () => this.turn(1), 12));
    this.root.add(s.add.text(334, 456, 'Runas brancas: valor de 1 a 10. Chefes sempre dropam uma runa.', { fontFamily: FONT, fontSize: '10px', color: '#6b7280' }));

    this.info = s.add.text(320, 502, '', { fontFamily: FONT, fontSize: '12px', color: '#e5e7eb', wordWrap: { width: 600 } });
    this.root.add(this.info);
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

  private turn(d: number) {
    this.page += d;
    this.refresh();
  }

  refresh() {
    if (!this.isOpen) return;
    const eq = this.host.equipped();
    this.slots.forEach((sl, i) => {
      const r = eq[i];
      sl.cell.set(r ? { id: 'rune', count: 1, rune: r } : null);
      sl.eff.setText(r ? runeEffectText(r) : '—');
    });
    const owned = listOwned(this.host.inv(), (s) => s.id === 'rune').sort((a, b) => {
      const ra = a.stack.rune!, rb = b.stack.rune!;
      return ra.type - rb.type || rb.value - ra.value;
    });
    const pages = Math.max(1, Math.ceil(owned.length / PAGE));
    this.page = Math.max(0, Math.min(pages - 1, this.page));
    this.pageText.setText(owned.length ? `página ${this.page + 1}/${pages}` : 'nenhuma runa ainda');
    this.keys = [];
    this.avail.forEach((c, i) => {
      const o = owned[this.page * PAGE + i];
      c.set(o ? o.stack : null);
      this.keys.push(o ? o.key : null);
    });
    this.preview.setTexture(this.host.previewTexture());
    const sc = Math.max(1, Math.min(3, Math.floor((95 / Math.max(this.preview.height, 1)) * 2) / 2));
    this.preview.setScale(sc);
    const cur = this.host.current();
    this.roster.forEach((r) => {
      const on = r.def.id === cur;
      r.bg.setStrokeStyle(on ? 3 : 2, on ? 0xfacc15 : 0x374151).setFillStyle(on ? 0x2a3347 : 0x1f2937);
      r.tag.setText(on ? 'EM CAMPO' : 'escolher').setColor(on ? '#facc15' : '#6b7280');
      r.lvl.setText(`Nv ${this.host.levelOf(r.def.id)}`);
    });
    this.charName.setText(this.host.characters().find((c) => c.id === cur)?.name ?? '');
    this.statsText.setText(this.host.stats());
    const b = this.host.bonus();
    const lines: string[] = [];
    if (b.attack) lines.push(`Ataque +${b.attack}`);
    if (b.defense) lines.push(`Defesa +${b.defense}`);
    if (b.hp) lines.push(`Vida +${b.hp}`);
    if (b.moveSpeedPct) lines.push(`Movimento +${(b.moveSpeedPct * 100).toFixed(0)}%`);
    if (b.attackSpeedPct) lines.push(`Vel. de ataque +${(b.attackSpeedPct * 100).toFixed(0)}%`);
    if (b.critChance) lines.push(`Crítico +${(b.critChance * 100).toFixed(0)}%`);
    if (b.cdr) lines.push(`Recarga −${(b.cdr * 100).toFixed(1)}%`);
    if (b.damagePct) lines.push(`Dano +${(b.damagePct * 100).toFixed(0)}%`);
    this.bonusText.setText(lines.length ? `Bônus de equipamentos e poções:\n${lines.join('\n')}` : 'Sem bônus de runas.');
  }
}
