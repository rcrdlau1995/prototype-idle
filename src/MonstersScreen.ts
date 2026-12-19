import Phaser from 'phaser';
import { FONT, H, W } from './ui';
import { sfx } from './audio';
import { ELEMENTS, OwnedMonster, SPECIES, Species, faceKey, fullKey, speciesById, statsAt, xpToNext } from './monsters';
import { BATTLE } from './battle';
import {
  EvoCheck, FRAGMENTS_PER_STONE, Items, PROFICIENCIES, count, evoChecks, fragmentKey, itemName, starLabel, starString, starTier, stoneKey,
} from './evolution';
import { ELEMENT_ORDER } from './monsters';

// =====================================================================
//  MEUS MONSTROS — grade com 35 espaços (7 por linha; rola se tiver mais).
//  Clicando num monstro, o painel da direita mostra nome, arte inteira e
//  3 abas: Status (status, runas, habilidades), Evolução e Mineração.
// =====================================================================

const CELL = 72;
const PITCH_X = 82;
const PITCH_Y = 84;
const COLS = 7;
const VISIBLE_ROWS = 5;
const MIN_SLOTS = 35;
const GRID_X = 24;
const GRID_Y = 92;
const PANEL_X = 620;
const PANEL_W = W - PANEL_X - 16;
const RUNE_SLOTS = 5; // mesmo número de runas do jogo (src/items.ts)
const TAB_Y = 300;
const BODY_Y = 334;

type Tab = 'status' | 'evo' | 'mine';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'status', label: 'Status', icon: 'tab-status' },
  { id: 'evo', label: 'Evolução', icon: 'tab-evo' },
  { id: 'mine', label: 'Mineração', icon: 'tab-mine' },
];

interface Cell {
  root: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  monster: OwnedMonster | null; // null = espaço vazio
}

// cores do selo de posição no time (1º, 2º, 3º)
const TEAM_COLORS = ['#f97316', '#38bdf8', '#a78bfa'];

export interface MonstersScreenHooks {
  getMonsters: () => OwnedMonster[];
  getItems: () => Items;
  /** junta 30 fragmentos numa pedra; false = não tem fragmentos */
  craftStone: (el: Species['element']) => boolean;
  /** debug: ganha um de cada espécie */
  addAll: () => void;
  /** debug: fragmentos, pedras e +1 estrela no monstro */
  debugItems: () => void;
  debugStar: (uid: string) => void;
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
  private scrollRow = 0;
  private totalRows = VISIBLE_ROWS;
  private scrollTrack!: Phaser.GameObjects.Rectangle;
  private scrollThumb!: Phaser.GameObjects.Rectangle;
  private scrollBtns: Phaser.GameObjects.Text[] = [];

  // painel da direita
  private detail: Phaser.GameObjects.Container;
  private nameText!: Phaser.GameObjects.Text;
  private elemIcon!: Phaser.GameObjects.Image;
  private elemText!: Phaser.GameObjects.Text;
  private starsText!: Phaser.GameObjects.Text;
  private art!: Phaser.GameObjects.Image;
  private artBg!: Phaser.GameObjects.Rectangle;
  private levelText!: Phaser.GameObjects.Text;
  private teamBtn!: Phaser.GameObjects.Text;
  private msg!: Phaser.GameObjects.Text;
  private tab: Tab = 'status';
  private tabBtns: { id: Tab; bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text }[] = [];
  private body!: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene, private hooks: MonstersScreenHooks) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(150).setVisible(false);
    this.root.add(s.add.rectangle(W / 2, H / 2, W, H, 0x070b14, 1).setInteractive());

    // cabeçalho (o lado direito fica livre pra engrenagem fixa)
    this.root.add(s.add.rectangle(0, 0, W, 56, 0x0b1220).setOrigin(0));
    this.root.add(s.add.rectangle(0, 54, W, 2, 0xf97316, 0.6).setOrigin(0));
    this.root.add(s.add.image(30, 28, 'icon-paw').setScale(2.4));
    this.root.add(s.add.text(54, 14, 'Meus Monstros', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }));
    this.countText = s.add.text(GRID_X, 66, '', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' });
    this.root.add(this.countText);
    this.root.add(this.textButton(300, 16, '+ todos', '#374151', () => {
      this.hooks.addAll();
      this.rebuild();
    }));
    this.root.add(this.textButton(386, 16, '+ itens', '#374151', () => {
      this.hooks.debugItems();
      this.showDetail(this.current());
    }));
    this.root.add(this.textButton(466, 16, '+★', '#374151', () => {
      if (!this.selected) return;
      this.hooks.debugStar(this.selected);
      this.rebuild();
    }));
    this.root.add(s.add.text(300, 44, 'debug', { fontFamily: FONT, fontSize: '8px', color: '#4b5563' }));
    this.root.add(this.textButton(W - 150, 16, 'Fechar', '#7f1d1d', () => this.close()));
    s.input.keyboard?.on('keydown-ESC', () => this.isOpen && this.close());

    this.grid = s.add.container(0, 0);
    this.root.add(this.grid);
    this.buildScrollbar();
    s.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (this.isOpen && p.x < PANEL_X) this.scrollBy(Math.sign(dy));
    });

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

  private current(): OwnedMonster | null {
    return this.hooks.getMonsters().find((m) => m.uid === this.selected) ?? null;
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
    this.artBg = s.add.rectangle(x + 14, 128, PANEL_W - 28, 166, 0x1e293b).setOrigin(0).setStrokeStyle(2, 0x334155);
    this.art = s.add.image(x + PANEL_W / 2, 128 + 83, fullKey(SPECIES[0].id));
    this.levelText = s.add
      .text(x + 22, 134, '', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', backgroundColor: '#111827', padding: { x: 5, y: 2 } });
    d.add([this.artBg, this.art, this.levelText]);
    this.teamBtn = s.add
      .text(x + PANEL_W - 20, 288, '', { fontFamily: FONT, fontSize: '11px', color: '#ffffff', backgroundColor: '#065f46', padding: { x: 8, y: 4 } })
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
    this.msg = s.add
      .text(x + PANEL_W / 2, 250, '', { fontFamily: FONT, fontSize: '12px', color: '#fca5a5', backgroundColor: '#111827', padding: { x: 6, y: 3 } })
      .setOrigin(0.5)
      .setVisible(false);
    d.add([this.teamBtn, this.msg]);

    // abas
    const tw = (PANEL_W - 28) / TABS.length;
    TABS.forEach((t, i) => {
      const tx = x + 14 + i * tw;
      const bg = s.add.rectangle(tx, TAB_Y, tw - 4, 26, 0x111827).setOrigin(0).setInteractive({ useHandCursor: true });
      const icon = s.add.image(tx + 14, TAB_Y + 13, t.icon).setScale(1.2);
      const label = s.add.text(tx + 26, TAB_Y + 13, t.label, { fontFamily: FONT, fontSize: '11px', color: '#9ca3af' }).setOrigin(0, 0.5);
      bg.on('pointerdown', () => {
        sfx('click');
        this.tab = t.id;
        this.showDetail(this.current());
      });
      d.add([bg, icon, label]);
      this.tabBtns.push({ id: t.id, bg, label });
    });
    this.body = s.add.container(0, 0);
    d.add(this.body);
  }

  private showDetail(m: OwnedMonster | null) {
    const sp = m ? speciesById(m.species) : undefined;
    this.detail.setVisible(!!sp);
    if (!m || !sp) return;
    const el = ELEMENTS[sp.element];
    this.nameText.setText(sp.name);
    this.elemIcon.setTexture(el.icon);
    this.elemText.setText(el.name).setColor(el.css);
    const st = starTier(m.stars);
    this.starsText.setText(starString(m.stars)).setColor(st.css);
    this.artBg.setStrokeStyle(2, el.color);
    this.levelText.setText(`Nv ${m.level}  ·  XP ${m.xp}/${xpToNext(m.level)}`);
    const ti = this.hooks.teamIndex(m.uid);
    this.teamBtn
      .setText(ti >= 0 ? `No time (${ti + 1}º) — tirar` : '+ Colocar no time')
      .setBackgroundColor(ti >= 0 ? '#7c2d12' : '#065f46');
    this.msg.setText('').setVisible(false);

    // cabe a arte inteira no quadro
    this.art.setTexture(fullKey(sp.id)).setScale(1);
    this.art.setScale(Math.min((PANEL_W - 44) / this.art.width, 150 / this.art.height));

    for (const t of this.tabBtns) {
      const on = t.id === this.tab;
      t.bg.setFillStyle(on ? 0x1f2937 : 0x111827).setStrokeStyle(on ? 2 : 1, on ? el.color : 0x1f2937);
      t.label.setColor(on ? '#ffffff' : '#9ca3af');
    }
    this.body.removeAll(true);
    if (this.tab === 'status') this.buildStatus(m, sp);
    else if (this.tab === 'evo') this.buildEvo(m, sp);
    else this.buildMine(m, sp);
  }

  private txt(x: number, y: number, text: string, size: number, color: string, bold = false) {
    const t = this.scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' });
    this.body.add(t);
    return t;
  }

  /** Aba Status: status, runas e habilidades. */
  private buildStatus(m: OwnedMonster, sp: Species) {
    const s = this.scene;
    const x = PANEL_X + 14;
    const st = statsAt(sp, m.level);
    this.txt(x, BODY_Y, [`Vida    ${String(st.hp).padEnd(6)}Ataque      ${st.attack}`, `Defesa  ${String(st.defense).padEnd(6)}Velocidade  ${st.speed}`].join('\n'), 12, '#e5e7eb').setLineSpacing(4);

    this.txt(x, BODY_Y + 40, 'Runas', 11, '#9ca3af');
    for (let i = 0; i < RUNE_SLOTS; i++) {
      const rx = x + i * 36;
      this.body.add(s.add.rectangle(rx, BODY_Y + 55, 30, 30, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
      this.body.add(s.add.text(rx + 15, BODY_Y + 70, String(i + 1), { fontFamily: FONT, fontSize: '10px', color: '#4b5563' }).setOrigin(0.5));
    }

    this.txt(x, BODY_Y + 92, 'Habilidades', 11, '#9ca3af');
    const skills = [...sp.skills, sp.ultimate];
    ['1', '2', 'ULT'].forEach((tag, i) => {
      const y = BODY_Y + 108 + i * 27;
      const ult = tag === 'ULT';
      this.body.add(s.add.rectangle(x, y, 30, 24, ult ? 0x7c2d12 : 0x1f2937).setOrigin(0).setStrokeStyle(1, ult ? 0xf97316 : 0x4b5563));
      this.body.add(s.add.text(x + 15, y + 12, tag, { fontFamily: FONT, fontSize: ult ? '9px' : '12px', color: ult ? '#fdba74' : '#d1d5db', fontStyle: 'bold' }).setOrigin(0.5));
      this.txt(x + 38, y, skills[i].name, 12, ult ? '#fdba74' : '#ffffff', true);
      this.txt(x + 38, y + 13, skills[i].desc, 10, '#9ca3af');
    });
  }

  /** Aba Evolução: as 3 formas (as que nunca viu são "?") e o que cada evolução pede. */
  private buildEvo(m: OwnedMonster, sp: Species) {
    const s = this.scene;
    const el = ELEMENTS[sp.element];
    const items = this.hooks.getItems();
    const checks = evoChecks(m, sp, items);
    const x0 = PANEL_X;
    const size = 58;
    const gap = 44;
    const startX = x0 + (PANEL_W - (size * 3 + gap * 2)) / 2;
    const y = BODY_Y + 2;
    const labels = ['Atual', 'Evolução 2', 'Evolução final'];
    for (let i = 0; i < 3; i++) {
      const bx = startX + i * (size + gap);
      const seen = i <= m.evo;
      this.body.add(s.add.rectangle(bx, y, size, size, seen ? 0x1f2937 : 0x000000).setOrigin(0).setStrokeStyle(2, seen ? el.color : 0x374151));
      if (seen) {
        const face = s.add.image(bx + size / 2, y + size / 2, faceKey(sp.id));
        face.setScale((size - 6) / Math.max(face.width, face.height));
        this.body.add(face);
      } else {
        this.body.add(s.add.text(bx + size / 2, y + size / 2, '?', { fontFamily: FONT, fontSize: '28px', color: '#4b5563', fontStyle: 'bold' }).setOrigin(0.5));
      }
      this.body.add(s.add.text(bx + size / 2, y + size + 4, labels[i], { fontFamily: FONT, fontSize: '10px', color: i === m.evo ? '#ffffff' : '#9ca3af' }).setOrigin(0.5, 0));
      if (i < 2) {
        const ok = checks[i].done || checks[i].ready;
        this.body.add(s.add.text(bx + size + gap / 2, y + size / 2, '➜', { fontFamily: FONT, fontSize: '18px', color: ok ? '#4ade80' : '#6b7280' }).setOrigin(0.5));
      }
    }

    // requisitos
    let ry = y + size + 22;
    checks.forEach((c, i) => {
      this.txt(x0 + 14, ry, i === 0 ? 'Pra evoluir (2ª forma):' : 'Pra evolução final:', 11, c.done ? '#4ade80' : '#e5e7eb', true);
      if (c.done) this.txt(x0 + PANEL_W - 14, ry, '✓ feito', 11, '#4ade80').setOrigin(1, 0);
      ry += 16;
      this.reqRow(ry, c, m.stars);
      ry += 22;
    });

    // fragmentos → pedra
    const fk = fragmentKey(sp.element);
    const have = count(items, fk);
    this.body.add(s.add.rectangle(x0 + 14, ry + 2, PANEL_W - 28, 28, 0x111827).setOrigin(0).setStrokeStyle(1, 0x374151));
    this.body.add(s.add.image(x0 + 28, ry + 16, fk).setScale(1.4));
    this.txt(x0 + 40, ry + 10, `Fragmentos ${have}/${FRAGMENTS_PER_STONE}`, 11, have >= FRAGMENTS_PER_STONE ? '#4ade80' : '#d1d5db');
    const can = have >= FRAGMENTS_PER_STONE;
    const btn = s.add
      .text(x0 + PANEL_W - 20, ry + 16, `Criar ${itemName(stoneKey(sp.element))}`, {
        fontFamily: FONT, fontSize: '10px', color: can ? '#ffffff' : '#6b7280', backgroundColor: can ? '#c2410c' : '#1f2937', padding: { x: 6, y: 4 },
      })
      .setOrigin(1, 0.5);
    if (can) {
      btn.setInteractive({ useHandCursor: true });
      btn.on('pointerdown', () => {
        if (!this.hooks.craftStone(sp.element)) return;
        sfx('levelUp');
        this.showDetail(m);
      });
    }
    this.body.add(btn);
  }

  /** Uma linha de requisitos: estrelas + itens, verde quando cumprido. */
  private reqRow(y: number, c: EvoCheck, stars: number) {
    const s = this.scene;
    let x = PANEL_X + 14;
    const need = starTier(c.step.minStars);
    const starTxt = this.txt(x, y, `${starLabel(c.step.minStars)} ${c.starsOk ? '✓' : `(tem ${starLabel(stars)})`}`, 10, c.starsOk ? '#4ade80' : need.css);
    x += starTxt.width + 12;
    for (const it of c.items) {
      this.body.add(s.add.image(x + 7, y + 6, it.key).setScale(1));
      const t = this.txt(x + 16, y, `${Math.min(it.have, it.need)}/${it.need}`, 10, it.ok ? '#4ade80' : '#fca5a5');
      t.setInteractive().on('pointerover', () => this.flash(itemName(it.key)));
      x += 16 + t.width + 12;
    }
  }

  /** Aba Mineração: proficiências (uma por elemento). */
  private buildMine(_m: OwnedMonster, sp: Species) {
    const s = this.scene;
    const x = PANEL_X + 14;
    this.txt(x, BODY_Y, 'Proficiências', 12, '#e5e7eb', true);
    this.txt(x, BODY_Y + 16, 'No que ele é bom fora das lutas (mineração em breve).', 10, '#6b7280');
    ELEMENT_ORDER.forEach((elId, i) => {
      const y = BODY_Y + 38 + i * 30;
      const p = PROFICIENCIES[elId];
      const has = elId === sp.element;
      const el = ELEMENTS[elId];
      const a = has ? 1 : 0.35;
      this.body.add(s.add.rectangle(x, y, PANEL_W - 28, 26, has ? 0x1f2937 : 0x111827).setOrigin(0).setStrokeStyle(1, has ? el.color : 0x1f2937));
      this.body.add(s.add.image(x + 14, y + 13, el.icon).setScale(1.3).setAlpha(a));
      this.txt(x + 28, y + 5, p.name, 12, has ? '#ffffff' : '#6b7280', has).setAlpha(has ? 1 : 0.8);
      this.txt(x + 118, y + 7, p.desc, 10, '#9ca3af').setAlpha(a);
      this.txt(x + PANEL_W - 36, y + 6, has ? 'Nv 1' : '—', 11, has ? el.css : '#4b5563', true).setOrigin(1, 0);
    });
  }

  // ------------------------------------------------------------------
  //  Grade (35 espaços, 7 por linha, rola se tiver mais)
  // ------------------------------------------------------------------
  private rebuild() {
    this.grid.removeAll(true);
    this.cells = [];
    // time sempre nos 3 primeiros espaços, na ordem do time; o resto na ordem de captura
    const rank = (m: OwnedMonster) => {
      const t = this.hooks.teamIndex(m.uid);
      return t < 0 ? BATTLE.teamSize : t;
    };
    const list = this.hooks
      .getMonsters()
      .map((m, i) => ({ m, i }))
      .sort((a, b) => rank(a.m) - rank(b.m) || a.i - b.i)
      .map((e) => e.m);
    this.countText.setText(`${list.length} monstro${list.length === 1 ? '' : 's'}   ·   Time ${this.hooks.teamCount()}/${BATTLE.teamSize} (o 1º vai na frente)`);
    const slots = Math.max(MIN_SLOTS, Math.ceil((list.length + 1) / COLS) * COLS);
    this.totalRows = slots / COLS;
    for (let i = 0; i < slots; i++) this.cells.push(i < list.length ? this.makeCell(list[i], i) : this.makeEmpty(i));
    if (!list.some((m) => m.uid === this.selected)) this.selected = list[0]?.uid ?? null;
    this.scrollBy(0);
    this.select(this.selected);
  }

  private makeEmpty(i: number): Cell {
    const c = this.scene.add.container(0, 0);
    const frame = this.scene.add.rectangle(0, 0, CELL, CELL, 0x0f172a).setOrigin(0).setStrokeStyle(2, 0x1f2937);
    c.add(frame);
    c.setData('i', i);
    this.grid.add(c);
    return { root: c, frame, monster: null };
  }

  private makeCell(m: OwnedMonster, i: number): Cell {
    const s = this.scene;
    const sp = speciesById(m.species) as Species;
    const el = ELEMENTS[sp.element];
    const c = s.add.container(0, 0);
    c.setData('i', i);

    const frame = s.add.rectangle(0, 0, CELL, CELL, 0x1f2937).setOrigin(0).setStrokeStyle(3, el.color);
    const face = s.add.image(CELL / 2, CELL / 2, faceKey(sp.id));
    face.setScale((CELL - 6) / Math.max(face.width, face.height));
    const elem = s.add.image(11, 11, el.icon).setScale(1.3);
    const lvl = s.add
      .text(4, CELL - 4, `Nv${m.level}`, { fontFamily: FONT, fontSize: '11px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0, 1)
      .setStroke('#000000', 3);
    const stars = s.add
      .text(CELL - 3, CELL - 3, starString(m.stars), { fontFamily: FONT, fontSize: '9px', color: starTier(m.stars).css })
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

  /** Mostra só as 5 linhas visíveis a partir de scrollRow. */
  private layoutCells() {
    for (const cell of this.cells) {
      const i = cell.root.getData('i') as number;
      const row = Math.floor(i / COLS) - this.scrollRow;
      const on = row >= 0 && row < VISIBLE_ROWS;
      cell.root.setVisible(on);
      if (cell.frame.input) cell.frame.input.enabled = on;
      cell.root.setPosition(GRID_X + (i % COLS) * PITCH_X, GRID_Y + row * PITCH_Y);
    }
  }

  private buildScrollbar() {
    const s = this.scene;
    const x = GRID_X + COLS * PITCH_X + 2;
    const top = GRID_Y + 18;
    const h = VISIBLE_ROWS * PITCH_Y - 12 - 36;
    this.scrollTrack = s.add.rectangle(x, top, 6, h, 0x111827).setOrigin(0.5, 0);
    this.scrollThumb = s.add.rectangle(x, top, 6, h, 0x4b5563).setOrigin(0.5, 0);
    const up = s.add.text(x, GRID_Y, '▲', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }).setOrigin(0.5, 0).setInteractive({ useHandCursor: true });
    const down = s.add.text(x, top + h + 4, '▼', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }).setOrigin(0.5, 0).setInteractive({ useHandCursor: true });
    up.on('pointerdown', () => this.scrollBy(-1));
    down.on('pointerdown', () => this.scrollBy(1));
    this.scrollBtns = [up, down];
    this.root.add([this.scrollTrack, this.scrollThumb, up, down]);
  }

  private scrollBy(rows: number) {
    const max = Math.max(0, this.totalRows - VISIBLE_ROWS);
    this.scrollRow = Phaser.Math.Clamp(this.scrollRow + rows, 0, max);
    const show = max > 0;
    for (const o of [this.scrollTrack, this.scrollThumb, ...this.scrollBtns]) o.setVisible(show);
    if (show) {
      const th = Math.max(24, (this.scrollTrack.height * VISIBLE_ROWS) / this.totalRows);
      this.scrollThumb.height = th;
      this.scrollThumb.y = this.scrollTrack.y + ((this.scrollTrack.height - th) * this.scrollRow) / max;
    }
    this.layoutCells();
  }

  private select(uid: string | null) {
    this.selected = uid;
    for (const cell of this.cells) {
      if (!cell.monster) continue;
      const on = cell.monster.uid === uid;
      const sp = speciesById(cell.monster.species) as Species;
      cell.frame.setStrokeStyle(on ? 4 : 3, on ? 0xfacc15 : ELEMENTS[sp.element].color);
    }
    this.showDetail(this.cells.find((c) => c.monster?.uid === uid)?.monster ?? null);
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
    this.scrollRow = 0;
    this.rebuild();
  }
  close() {
    this.root.setVisible(false);
  }
}
