import Phaser from 'phaser';
import { DIFFICULTIES, RARITIES, RARITY_ORDER } from './config';
import { RUNE_INFO } from './items';
import { DIFFICULTY_IDS, Difficulty, Progress, STAGES, StageChoice, isCleared, isDifficultyUnlocked, isUnlocked, stageRuneType, starsOf } from './stages';
import { sfx } from './audio';
import { FONT, H, W, makeButton, title } from './ui';

export interface MapHost {
  progress: () => Progress;
  current: () => StageChoice;
  level: () => number;
  select: (index: number, difficulty: Difficulty) => void;
  autoAdvance: () => boolean;
  toggleAuto: () => void;
}

// posição de cada estágio no mapa (uma trilha que serpenteia da esquerda pra direita)
const POS = [
  { x: 120, y: 395 },
  { x: 285, y: 285 },
  { x: 470, y: 390 },
  { x: 650, y: 285 },
  { x: 830, y: 385 },
];
const REGION = [0x3f9a4c, 0x7d8296, 0xe0b45a, 0x9fd3ef, 0xe2552a];
const EMBLEM = ['emblem-forest', 'emblem-stone', 'emblem-desert', 'emblem-ice', 'emblem-volcano'];

/** Tela do mapa: trilha entre os estágios do mundo 1. Clique num estágio liberado pra escolher a dificuldade. */
export class MapScreen {
  private root: Phaser.GameObjects.Container;
  private trail: Phaser.GameObjects.Graphics;
  private nodes: Phaser.GameObjects.Container;
  private marker: Phaser.GameObjects.Image;
  private popup: Phaser.GameObjects.Container;
  private hint: Phaser.GameObjects.Text;
  private view: Difficulty = 1; // dificuldade que o mapa está mostrando
  private tabs: Phaser.GameObjects.Text[] = [];
  private modeBtn: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, private host: MapHost) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(210).setVisible(false);
    this.root.add(s.add.rectangle(W / 2, H / 2, W, H, 0x0b0f17, 0.97).setInteractive());
    title(s, this.root, 'icon-map', 'Mapa', 'Mundo 1 · escolha um estágio. Normal e Difícil abrem ao vencer os 5 estágios da dificuldade anterior.');
    this.root.add(makeButton(s, W - 130, 14, 'Fechar (M)', '#7f1d1d', () => this.close()));

    // abas de dificuldade (Normal e Difícil só abrem depois de zerar a jornada anterior)
    this.tabs = DIFFICULTY_IDS.map((d, i) =>
      makeButton(s, 40 + i * 150, 76, '', '#374151', () => {
        if (!isDifficultyUnlocked(this.host.progress(), d)) {
          this.hint.setText(`Vença os 5 estágios no ${DIFFICULTIES[d - 2].name} pra liberar o ${DIFFICULTIES[d - 1].name}.`);
          return;
        }
        this.view = d;
        this.hint.setText('');
        this.popup.setVisible(false);
        this.refresh();
      }, 14),
    );
    this.root.add(this.tabs);
    this.modeBtn = makeButton(s, W - 40, 76, '', '#374151', () => {
      this.host.toggleAuto();
      this.refresh();
    }, 13).setOrigin(1, 0);
    this.root.add(this.modeBtn);

    // pergaminho
    this.root.add(s.add.rectangle(24, 112, 912, 404, 0xe5cf9a).setOrigin(0).setStrokeStyle(6, 0x7a5a2a));
    this.root.add(s.add.rectangle(36, 124, 888, 380, 0xdcc388).setOrigin(0).setStrokeStyle(2, 0xb89a56));
    // regiões de cada bioma
    POS.forEach((p, i) => this.root.add(s.add.ellipse(p.x, p.y + 6, 190, 150, REGION[i], 0.32)));
    // alguns rabiscos de terreno
    const doodle = (x: number, y: number, k: string, sc = 2) => this.root.add(s.add.image(x, y, k).setScale(sc).setAlpha(0.55));
    doodle(60, 160, 'emblem-forest');
    doodle(190, 160, 'emblem-stone');
    doodle(380, 165, 'emblem-desert');
    doodle(560, 470, 'emblem-ice');
    doodle(900, 470, 'emblem-volcano');
    doodle(240, 470, 'emblem-forest');

    this.trail = s.add.graphics();
    this.root.add(this.trail);
    this.nodes = s.add.container(0, 0);
    this.root.add(this.nodes);
    this.marker = s.add.image(0, 0, 'icon-hero').setScale(2.2);
    this.root.add(this.marker);
    s.tweens.add({ targets: this.marker, scaleY: 2.5, scaleX: 2.1, duration: 500, yoyo: true, repeat: -1 });

    this.hint = s.add.text(W / 2, 498, '', { fontFamily: FONT, fontSize: '12px', color: '#5a3a14' }).setOrigin(0.5);
    this.root.add(this.hint);

    this.popup = s.add.container(0, 0).setVisible(false);
    this.root.add(this.popup);
  }

  get isOpen() {
    return this.root.visible;
  }
  open() {
    this.view = this.host.current().difficulty;
    this.root.setVisible(true);
    this.popup.setVisible(false);
    this.refresh();
  }
  close() {
    this.root.setVisible(false);
    this.popup.setVisible(false);
  }
  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  refresh() {
    if (!this.isOpen) return;
    const s = this.scene;
    const prog = this.host.progress();
    const cur = this.host.current();
    const view = this.view;
    DIFFICULTY_IDS.forEach((d, i) => {
      const ok = isDifficultyUnlocked(prog, d);
      this.tabs[i]
        .setText(`${'★'.repeat(d)} ${DIFFICULTIES[i].name}${ok ? '' : ' 🔒'}`)
        .setBackgroundColor(d === view ? '#b45309' : ok ? '#374151' : '#1f2937')
        .setColor(ok ? '#ffffff' : '#6b7280');
    });
    this.modeBtn.setText(this.host.autoAdvance() ? 'Ao vencer o chefe: avançar →' : 'Ao vencer o chefe: repetir ⟳').setBackgroundColor(this.host.autoAdvance() ? '#1d4ed8' : '#374151');

    // trilha: pontinhos entre os estágios
    this.trail.clear();
    for (let i = 0; i < POS.length - 1; i++) {
      const a = POS[i];
      const b = POS[i + 1];
      const open = isUnlocked(prog, i + 1, view);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + (i % 2 === 0 ? -55 : 55);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const n = Math.round(len / 15);
      this.trail.fillStyle(open ? 0x6a3a14 : 0xa08c62, 1);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x;
        const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y;
        this.trail.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
      }
    }

    // nós
    this.nodes.removeAll(true);
    STAGES.forEach((st, i) => {
      const p = POS[i];
      const open = isUnlocked(prog, i, view);
      const isCur = cur.index === i && cur.difficulty === view;
      const ring = s.add.circle(p.x, p.y, 38, open ? 0xf6e3b4 : 0x9a8a68).setStrokeStyle(isCur ? 5 : 3, isCur ? 0xd97706 : open ? 0x6a3a14 : 0x6b5e44);
      this.nodes.add(ring);
      const em = s.add.image(p.x, p.y, EMBLEM[i]).setScale(3);
      if (!open) em.setTint(0x555555).setAlpha(0.6);
      this.nodes.add(em);
      if (!open) this.nodes.add(s.add.image(p.x + 22, p.y + 22, 'icon-lock').setScale(1.8));
      this.nodes.add(s.add.text(p.x - 38, p.y - 46, st.id, { fontFamily: FONT, fontSize: '14px', color: '#fff', fontStyle: 'bold', backgroundColor: open ? '#6a3a14' : '#6b5e44', padding: { x: 4, y: 1 } }).setOrigin(0, 0.5));
      this.nodes.add(s.add.text(p.x, p.y + 50, st.name, { fontFamily: FONT, fontSize: '13px', color: open ? '#3a2410' : '#6b5e44', fontStyle: 'bold' }).setOrigin(0.5));
      const stars = starsOf(prog, i);
      for (let k = 0; k < 3; k++) this.nodes.add(s.add.image(p.x - 22 + k * 22, p.y + 72, k < stars ? 'icon-star' : 'icon-star-off').setScale(1.3));
      ring.setInteractive({ useHandCursor: true });
      ring.on('pointerdown', () => {
        if (!open) {
          sfx('click');
          this.hint.setText(`Vença o estágio ${STAGES[i - 1].id} no ${DIFFICULTIES[view - 1].name} pra liberar o ${st.id}.`);
          return;
        }
        sfx('click');
        this.hint.setText('');
        this.openPopup(i);
      });
      if (isCur) this.marker.setPosition(p.x + 46, p.y - 46);
    });
  }

  private openPopup(index: number) {
    const s = this.scene;
    const st = STAGES[index];
    const prog = this.host.progress();
    const cur = this.host.current();
    const diff = this.view;
    const d = DIFFICULTIES[diff - 1];
    this.popup.removeAll(true);
    this.popup.add(s.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55).setInteractive().on('pointerdown', () => this.popup.setVisible(false)));
    const bx = W / 2 - 300;
    const by = 150;
    this.popup.add(s.add.rectangle(bx, by, 600, 250, 0x111827).setOrigin(0).setStrokeStyle(3, 0xf59e0b).setInteractive());
    this.popup.add(s.add.image(bx + 40, by + 38, EMBLEM[index]).setScale(3));
    this.popup.add(s.add.text(bx + 76, by + 14, `${st.id}  ${st.name}`, { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }));
    this.popup.add(s.add.text(bx + 76, by + 44, `10 monstros, o último é o chefe · o chefe dropa a Runa de ${RUNE_INFO[stageRuneType(index)].name}`, { fontFamily: FONT, fontSize: '11px', color: '#9ca3af' }));
    this.popup.add(makeButton(s, bx + 560, by + 8, 'X', '#7f1d1d', () => this.popup.setVisible(false), 12));

    const y = by + 84;
    for (let q = 0; q < 3; q++) this.popup.add(s.add.image(bx + 40 + q * 22, y + 12, q < d.stars ? 'icon-star' : 'icon-star-off').setScale(1.3));
    this.popup.add(s.add.text(bx + 120, y, d.name, { fontFamily: FONT, fontSize: '18px', color: '#ffffff', fontStyle: 'bold' }));
    if (isCleared(prog, index, diff)) this.popup.add(s.add.text(bx + 220, y + 3, 'vencido ✓', { fontFamily: FONT, fontSize: '12px', color: '#4ade80' }));
    const rec = st.recLevel[diff - 1];
    const lvl = this.host.level();
    this.popup.add(s.add.text(bx + 24, y + 38, `Nível recomendado: ${rec}   (o seu: ${lvl})`, { fontFamily: FONT, fontSize: '13px', color: lvl >= rec ? '#86efac' : '#fca5a5' }));
    this.popup.add(s.add.text(bx + 24, y + 62, `XP e ouro ×${(st.rewardMul * d.rewardMul).toFixed(1).replace('.0', '')}`, { fontFamily: FONT, fontSize: '13px', color: '#facc15' }));
    let rx = bx + 24;
    this.popup.add(s.add.text(rx, y + 86, 'Runa do chefe:', { fontFamily: FONT, fontSize: '13px', color: '#9ca3af' }));
    rx += 130;
    const total = RARITY_ORDER.reduce((n, r) => n + (d.rarity[r] ?? 0), 0);
    RARITY_ORDER.slice().reverse().forEach((r) => {
      const w = d.rarity[r] ?? 0;
      if (!w) return;
      const t = s.add.text(rx, y + 86, `${RARITIES[r].name} ${Math.round((w / total) * 100)}%`, { fontFamily: FONT, fontSize: '13px', color: RARITIES[r].css, fontStyle: 'bold' });
      this.popup.add(t);
      rx += t.width + 14;
    });
    const here = cur.index === index && cur.difficulty === diff;
    this.popup.add(
      makeButton(s, bx + 440, y + 116, here ? 'Jogando' : 'Jogar', here ? '#4b5563' : '#15803d', () => {
        this.host.select(index, diff);
        this.close();
      }, 16),
    );
    this.popup.setVisible(true);
  }
}
