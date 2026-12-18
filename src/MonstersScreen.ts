import Phaser from 'phaser';
import { FONT, H, W } from './ui';
import { sfx } from './audio';
import { ELEMENTS, OwnedMonster, SPECIES, Species, faceKey, fullKey, speciesById, statsAt, xpToNext } from './monsters';
import { BATTLE } from './battle';

// =====================================================================
//  MEUS MONSTROS — grade de quadrados com o rosto de cada monstro.
//  Clicando num monstro, o painel da direita mostra nome, arte inteira,
//  status, runas e habilidades (2 + 1 ultimate).
// =====================================================================

const CELL = 72;
const GAP = 10;
const COLS = 7;
const GRID_X = 24;
const GRID_Y = 92;
const PANEL_X = 620;
const PANEL_W = W - PANEL_X - 16;
const RUNE_SLOTS = 5; // mesmo número de runas do jogo (src/items.ts)

interface Cell {
  root: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  monster: OwnedMonster;
}

// cores do selo de posição no time (1º, 2º, 3º)
const TEAM_COLORS = ['#f97316', '#38bdf8', '#a78bfa'];

export interface MonstersScreenHooks {
  getMonsters: () => OwnedMonster[];
  /** debug: ganha um de cada espécie */
  addAll: () => void;
  /** posição no time (0, 1, 2) ou -1 */
  teamIndex: (uid: string) => number;
  /** põe/tira do time; false = não deu (time cheio ou último do time) */
  toggleTeam: (uid: string) => boolean;
  teamCount: () => number;
}

export class MonstersScreen {
  private root: Phaser.GameObjects.Container;
  private grid: Phaser.GameObjects.Container;
  private cells: Cell[] = [];
  private selected: string | null = null;
  private countText: Phaser.GameObjects.Text;

  // painel da direita
  private detail: Phaser.GameObjects.Container;
  private nameText!: Phaser.GameObjects.Text;
  private elemIcon!: Phaser.GameObjects.Image;
  private elemText!: Phaser.GameObjects.Text;
  private starsText!: Phaser.GameObjects.Text;
  private art!: Phaser.GameObjects.Image;
  private artBg!: Phaser.GameObjects.Rectangle;
  private statsText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private skillTexts: { name: Phaser.GameObjects.Text; desc: Phaser.GameObjects.Text }[] = [];
  private empty: Phaser.GameObjects.Text;
  private teamBtn!: Phaser.GameObjects.Text;
  private msg!: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, private hooks: MonstersScreenHooks) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(150).setVisible(false);
    this.root.add(s.add.rectangle(W / 2, H / 2, W, H, 0x070b14, 1).setInteractive());

    // cabeçalho
    this.root.add(s.add.rectangle(0, 0, W, 56, 0x0b1220).setOrigin(0));
    this.root.add(s.add.rectangle(0, 54, W, 2, 0xf97316, 0.6).setOrigin(0));
    this.root.add(s.add.image(30, 28, 'icon-paw').setScale(2.4));
    this.root.add(s.add.text(54, 14, 'Meus Monstros', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }));
    this.countText = s.add.text(GRID_X, 66, '', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' });
    this.root.add(this.countText);
    this.root.add(this.textButton(W - 250, 14, '+ todos (debug)', '#374151', () => {
      this.hooks.addAll();
      this.rebuild();
    }));
    this.root.add(this.textButton(W - 96, 14, 'Fechar', '#7f1d1d', () => this.close()));
    s.input.keyboard?.on('keydown-ESC', () => this.isOpen && this.close());

    this.grid = s.add.container(0, 0);
    this.root.add(this.grid);
    this.empty = s.add
      .text(GRID_X + 280, 280, 'Você ainda não tem monstros.\nFale com o Doutor no laboratório!', {
        fontFamily: FONT, fontSize: '14px', color: '#6b7280', align: 'center',
      })
      .setOrigin(0.5);
    this.root.add(this.empty);

    this.detail = s.add.container(0, 0);
    this.root.add(this.detail);
    this.buildDetail();
  }

  private textButton(x: number, y: number, label: string, bg: string, onClick: () => void) {
    const b = this.scene.add
      .text(x, y, label, { fontFamily: FONT, fontSize: '13px', color: '#ffffff', backgroundColor: bg, padding: { x: 10, y: 6 } })
      .setInteractive({ useHandCursor: true });
    b.on('pointerdown', () => {
      sfx('click');
      onClick();
    });
    b.on('pointerover', () => b.setAlpha(0.8));
    b.on('pointerout', () => b.setAlpha(1));
    return b;
  }

  // ------------------------------------------------------------------
  //  Painel da direita
  // ------------------------------------------------------------------
  private buildDetail() {
    const s = this.scene;
    const d = this.detail;
    const x = PANEL_X;
    d.add(s.add.rectangle(x, 66, PANEL_W, H - 80, 0x0f172a).setOrigin(0).setStrokeStyle(2, 0x1f2937));

    this.nameText = s.add.text(x + 14, 76, '', { fontFamily: FONT, fontSize: '18px', color: '#ffffff', fontStyle: 'bold' });
    this.elemIcon = s.add.image(x + 22, 112, 'el-fire').setScale(1.6);
    this.elemText = s.add.text(x + 36, 104, '', { fontFamily: FONT, fontSize: '13px', color: '#ffffff' });
    this.starsText = s.add.text(x + PANEL_W - 14, 104, '', { fontFamily: FONT, fontSize: '13px', color: '#facc15' }).setOrigin(1, 0);
    d.add([this.nameText, this.elemIcon, this.elemText, this.starsText]);

    // arte inteira
    this.artBg = s.add.rectangle(x + 14, 128, PANEL_W - 28, 168, 0x1e293b).setOrigin(0).setStrokeStyle(2, 0x334155);
    this.art = s.add.image(x + PANEL_W / 2, 128 + 84, fullKey(SPECIES[0].id));
    this.levelText = s.add
      .text(x + 22, 134, '', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', backgroundColor: '#111827', padding: { x: 5, y: 2 } });
    d.add([this.artBg, this.art, this.levelText]);
    this.teamBtn = s.add
      .text(x + PANEL_W - 20, 290, '', { fontFamily: FONT, fontSize: '11px', color: '#ffffff', backgroundColor: '#065f46', padding: { x: 8, y: 4 } })
      .setOrigin(1, 1)
      .setInteractive({ useHandCursor: true });
    this.teamBtn.on('pointerdown', () => {
      if (!this.selected) return;
      sfx('click');
      if (!this.hooks.toggleTeam(this.selected)) {
        this.flash(this.hooks.teamCount() >= BATTLE.teamSize ? 'Time cheio (máx. 3)' : 'O time precisa de pelo menos 1');
        return;
      }
      this.rebuild();
    });
    this.msg = s.add.text(x + PANEL_W / 2, 250, '', { fontFamily: FONT, fontSize: '12px', color: '#fca5a5', backgroundColor: '#111827', padding: { x: 6, y: 3 } }).setOrigin(0.5).setVisible(false);
    d.add([this.teamBtn, this.msg]);

    // status
    d.add(s.add.text(x + 14, 304, 'Status', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }));
    this.statsText = s.add.text(x + 14, 322, '', { fontFamily: FONT, fontSize: '13px', color: '#e5e7eb', lineSpacing: 4 });
    d.add(this.statsText);

    // runas (ainda sem runas equipadas)
    d.add(s.add.text(x + 14, 368, 'Runas', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }));
    for (let i = 0; i < RUNE_SLOTS; i++) {
      const rx = x + 14 + i * 40;
      d.add(s.add.rectangle(rx, 386, 34, 34, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
      d.add(s.add.text(rx + 17, 403, String(i + 1), { fontFamily: FONT, fontSize: '11px', color: '#4b5563' }).setOrigin(0.5));
    }

    // habilidades: 2 + 1 ultimate
    d.add(s.add.text(x + 14, 428, 'Habilidades', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }));
    const tags = ['1', '2', 'ULT'];
    tags.forEach((tag, i) => {
      const y = 446 + i * 28;
      const ult = tag === 'ULT';
      d.add(s.add.rectangle(x + 14, y, 30, 24, ult ? 0x7c2d12 : 0x1f2937).setOrigin(0).setStrokeStyle(1, ult ? 0xf97316 : 0x4b5563));
      d.add(s.add.text(x + 29, y + 12, tag, { fontFamily: FONT, fontSize: ult ? '9px' : '12px', color: ult ? '#fdba74' : '#d1d5db', fontStyle: 'bold' }).setOrigin(0.5));
      const name = s.add.text(x + 52, y, '', { fontFamily: FONT, fontSize: '12px', color: ult ? '#fdba74' : '#ffffff', fontStyle: 'bold' });
      const desc = s.add.text(x + 52, y + 13, '', { fontFamily: FONT, fontSize: '10px', color: '#9ca3af' });
      d.add([name, desc]);
      this.skillTexts.push({ name, desc });
    });
  }

  private showDetail(m: OwnedMonster | null) {
    const sp = m ? speciesById(m.species) : undefined;
    this.detail.setVisible(!!sp);
    if (!m || !sp) return;
    const el = ELEMENTS[sp.element];
    this.nameText.setText(sp.name);
    this.elemIcon.setTexture(el.icon);
    this.elemText.setText(el.name).setColor(el.css);
    this.starsText.setText('★'.repeat(sp.stars));
    this.artBg.setStrokeStyle(2, el.color);
    this.levelText.setText(`Nv ${m.level}  ·  XP ${m.xp}/${xpToNext(m.level)}`);
    const ti = this.hooks.teamIndex(m.uid);
    this.teamBtn
      .setText(ti >= 0 ? `No time (${ti + 1}º) — tirar` : '+ Colocar no time')
      .setBackgroundColor(ti >= 0 ? '#7c2d12' : '#065f46');
    this.msg.setText('').setVisible(false);

    // cabe a arte inteira no quadro
    this.art.setTexture(fullKey(sp.id)).setScale(1);
    const fit = Math.min((PANEL_W - 44) / this.art.width, 152 / this.art.height);
    this.art.setScale(fit);

    const st = statsAt(sp, m.level);
    this.statsText.setText(
      [`Vida    ${String(st.hp).padEnd(6)}Ataque      ${st.attack}`, `Defesa  ${String(st.defense).padEnd(6)}Velocidade  ${st.speed}`].join('\n'),
    );

    const skills = [...sp.skills, sp.ultimate];
    skills.forEach((sk, i) => {
      this.skillTexts[i].name.setText(sk.name);
      this.skillTexts[i].desc.setText(sk.desc);
    });
  }

  // ------------------------------------------------------------------
  //  Grade
  // ------------------------------------------------------------------
  private rebuild() {
    this.grid.removeAll(true);
    this.cells = [];
    const list = this.hooks.getMonsters();
    this.countText.setText(`${list.length} monstro${list.length === 1 ? '' : 's'}   ·   Time ${this.hooks.teamCount()}/${BATTLE.teamSize} (o 1º vai na frente)`);
    this.empty.setVisible(list.length === 0);
    list.forEach((m, i) => this.cells.push(this.makeCell(m, i)));
    if (!list.some((m) => m.uid === this.selected)) this.selected = list[0]?.uid ?? null;
    this.select(this.selected);
  }

  private makeCell(m: OwnedMonster, i: number): Cell {
    const s = this.scene;
    const sp = speciesById(m.species) as Species;
    const el = ELEMENTS[sp.element];
    const x = GRID_X + (i % COLS) * (CELL + GAP);
    const y = GRID_Y + Math.floor(i / COLS) * (CELL + GAP + 6);
    const c = s.add.container(x, y);

    const frame = s.add.rectangle(0, 0, CELL, CELL, 0x1f2937).setOrigin(0).setStrokeStyle(3, el.color);
    const face = s.add.image(CELL / 2, CELL / 2, faceKey(sp.id));
    face.setScale((CELL - 6) / Math.max(face.width, face.height));
    const elem = s.add.image(11, 11, el.icon).setScale(1.3);
    const lvl = s.add
      .text(4, CELL - 4, `Nv${m.level}`, { fontFamily: FONT, fontSize: '11px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0, 1)
      .setStroke('#000000', 3);
    const stars = s.add
      .text(CELL - 3, CELL - 3, '★'.repeat(sp.stars), { fontFamily: FONT, fontSize: '9px', color: '#facc15' })
      .setOrigin(1, 1)
      .setStroke('#000000', 2);
    c.add([frame, face, elem, lvl, stars]);
    const ti = this.hooks.teamIndex(m.uid);
    if (ti >= 0) {
      c.add(
        s.add
          .text(CELL - 3, 3, `T${ti + 1}`, { fontFamily: FONT, fontSize: '11px', color: '#ffffff', fontStyle: 'bold', backgroundColor: TEAM_COLORS[ti], padding: { x: 3, y: 1 } })
          .setOrigin(1, 0),
      );
    }

    frame.setInteractive({ useHandCursor: true });
    frame.on('pointerdown', () => {
      sfx('click');
      this.select(m.uid);
    });
    frame.on('pointerover', () => this.selected !== m.uid && frame.setStrokeStyle(3, 0xffffff));
    frame.on('pointerout', () => this.selected !== m.uid && frame.setStrokeStyle(3, el.color));
    this.grid.add(c);
    return { root: c, frame, monster: m };
  }

  private select(uid: string | null) {
    this.selected = uid;
    for (const cell of this.cells) {
      const on = cell.monster.uid === uid;
      const sp = speciesById(cell.monster.species) as Species;
      cell.frame.setStrokeStyle(on ? 4 : 3, on ? 0xfacc15 : ELEMENTS[sp.element].color);
      cell.root.setScale(on ? 1.04 : 1);
    }
    this.showDetail(this.cells.find((c) => c.monster.uid === uid)?.monster ?? null);
  }

  private flash(text: string) {
    this.msg.setText(text).setAlpha(1).setVisible(true);
    this.scene.tweens.killTweensOf(this.msg);
    this.scene.tweens.add({ targets: this.msg, alpha: 0, delay: 1400, duration: 300 });
  }

  get isOpen() {
    return this.root.visible;
  }
  open() {
    this.root.setVisible(true);
    this.rebuild();
  }
  close() {
    this.root.setVisible(false);
  }
}
