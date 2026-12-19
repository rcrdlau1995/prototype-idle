import Phaser from 'phaser';
import { FONT, H, W } from './ui';
import { sfx, unlockAudio } from './audio';
import { ELEMENTS, faceKey, speciesById } from './monsters';
import { HUNTS, Hunt, TUTORIAL, TUTORIAL_GIFT_WAVES, huntById, huntDrops, huntSpecies, huntState } from './hunts';
import { BATTLE } from './battle';
import { Profile, loadProfile } from './profile';

// =====================================================================
//  TELA DE HUNTS (tela cheia) — abre ao clicar em JORNADA.
//  Esquerda: lista de todas as hunts (travadas até concluir o tutorial).
//  Direita: monstros que aparecem, drops possíveis e o botão de iniciar.
// =====================================================================

const TOP_H = 56;
const LIST_X = 16;
const LIST_W = 420;
const ROW_H = 26;
const PANEL_X = LIST_X + LIST_W + 14;
const PANEL_W = W - PANEL_X - 16;

interface Row {
  hunt: Hunt;
  bg: Phaser.GameObjects.Rectangle;
}

export class HuntsScene extends Phaser.Scene {
  private profile!: Profile;
  private rows: Row[] = [];
  private selected: Hunt = TUTORIAL;
  private detail!: Phaser.GameObjects.Container;

  constructor() {
    super('hunts');
  }

  init(data: { hunt?: string }) {
    this.rows = [];
    this.profile = loadProfile();
    const wanted = data?.hunt ? huntById(data.hunt) : undefined;
    this.selected =
      wanted && huntState(wanted, this.profile).state === 'open'
        ? wanted
        : (HUNTS.find((h) => huntState(h, this.profile).state === 'open') ?? TUTORIAL);
  }

  create() {
    this.input.on('pointerdown', () => unlockAudio());
    this.cameras.main.fadeIn(200, 0, 0, 0);
    this.add.rectangle(W / 2, H / 2, W, H, 0x070b14);

    // barra de cima
    this.add.rectangle(0, 0, W, TOP_H, 0x0b1220).setOrigin(0);
    this.add.rectangle(0, TOP_H - 2, W, 2, 0xf97316, 0.6).setOrigin(0);
    const back = this.add
      .text(16, TOP_H / 2, '‹ Laboratório', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', backgroundColor: '#374151', padding: { x: 8, y: 5 } })
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => {
      sfx('click');
      this.go('lab');
    });
    this.add.image(170, TOP_H / 2, 'icon-map').setScale(2);
    this.add.text(190, TOP_H / 2, 'Hunts', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0, 0.5);
    this.add
      .text(276, TOP_H / 2 + 2, 'escolha onde o time vai caçar', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' })
      .setOrigin(0, 0.5);

    // lista
    this.add.rectangle(LIST_X, TOP_H + 10, LIST_W, H - TOP_H - 22, 0x0f172a).setOrigin(0).setStrokeStyle(2, 0x1f2937);
    HUNTS.forEach((h, i) => this.makeRow(h, TOP_H + 18 + i * (ROW_H + 2) + (h.tier > 0 ? 8 : 0)));

    // painel da direita
    this.add.rectangle(PANEL_X, TOP_H + 10, PANEL_W, H - TOP_H - 22, 0x0f172a).setOrigin(0).setStrokeStyle(2, 0x1f2937);
    this.detail = this.add.container(0, 0);
    this.select(this.selected);

    this.input.keyboard?.on('keydown-ESC', () => this.go('lab'));
  }

  private makeRow(h: Hunt, y: number) {
    const st = huntState(h, this.profile);
    const locked = st.state === 'locked';
    const el = h.element ? ELEMENTS[h.element] : null;
    const color = el ? el.color : 0xf97316;
    const x = LIST_X + 8;
    const w = LIST_W - 16;
    const bg = this.add.rectangle(x, y, w, ROW_H, 0x111827).setOrigin(0).setStrokeStyle(1, 0x1f2937).setInteractive({ useHandCursor: true });
    this.add.rectangle(x, y, 4, ROW_H, color, locked ? 0.35 : 1).setOrigin(0);
    const alpha = locked ? 0.45 : 1;
    if (el) this.add.image(x + 20, y + ROW_H / 2, el.icon).setScale(1.3).setAlpha(alpha);
    else this.add.text(x + 20, y + ROW_H / 2, '★', { fontFamily: FONT, fontSize: '15px', color: '#f97316' }).setOrigin(0.5);
    this.add.text(x + 36, y + ROW_H / 2, h.name, { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: h.tier === 0 ? 'bold' : 'normal' }).setOrigin(0, 0.5).setAlpha(alpha);
    this.add
      .text(x + w - 34, y + ROW_H / 2, h.tier === 0 ? 'obrigatória' : `Nv ${h.min}–${h.max}`, { fontFamily: FONT, fontSize: '12px', color: h.tier === 0 ? '#fdba74' : '#d1d5db' })
      .setOrigin(1, 0.5)
      .setAlpha(alpha);
    if (locked) this.add.image(x + w - 16, y + ROW_H / 2, 'icon-lock').setScale(1.4);
    else if (st.state === 'done' || this.profile.cleared.includes(h.id))
      this.add.text(x + w - 16, y + ROW_H / 2, '✓', { fontFamily: FONT, fontSize: '14px', color: '#4ade80' }).setOrigin(0.5);

    bg.on('pointerover', () => bg.setFillStyle(0x1f2937));
    bg.on('pointerout', () => bg.setFillStyle(0x111827));
    bg.on('pointerdown', () => {
      sfx('click');
      this.select(h);
    });
    this.rows.push({ hunt: h, bg });
  }

  private select(h: Hunt) {
    this.selected = h;
    for (const r of this.rows) r.bg.setStrokeStyle(r.hunt === h ? 2 : 1, r.hunt === h ? 0xf97316 : 0x1f2937);
    this.buildDetail();
  }

  private buildDetail() {
    this.detail.removeAll(true);
    const d = this.detail;
    const h = this.selected;
    const st = huntState(h, this.profile);
    const el = h.element ? ELEMENTS[h.element] : null;
    const x = PANEL_X + 18;
    let y = TOP_H + 24;

    d.add(this.add.text(x, y, h.name, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }));
    y += 30;
    const sub = h.tier === 0 ? 'Hunt obrigatória · seu monstro luta sozinho' : `Nível ${h.min}–${h.max} · só monstros de ${el!.name}`;
    d.add(this.add.text(x, y, sub, { fontFamily: FONT, fontSize: '13px', color: el ? el.css : '#fdba74' }));
    y += 22;
    const info =
      h.tier === 0
        ? `${BATTLE.wavesPerHunt} lutas. Vença a luta ${TUTORIAL_GIFT_WAVES[0]} e a luta ${TUTORIAL_GIFT_WAVES[1]} pra ganhar monstros novos,\nque entram direto no time. No fim, as hunts Nv 1–10 são liberadas.`
        : `${BATTLE.wavesPerHunt} lutas, a última é o chefe. A hunt recomeça sozinha\naté você trocar de hunt ou sair.`;
    d.add(this.add.text(x, y, info, { fontFamily: FONT, fontSize: '12px', color: '#9ca3af', lineSpacing: 3 }));
    y += 44;

    // monstros desta hunt
    d.add(this.add.text(x, y, 'Monstros desta hunt', { fontFamily: FONT, fontSize: '13px', color: '#e5e7eb', fontStyle: 'bold' }));
    y += 22;
    const starterEl = this.profile.starter ? (speciesById(this.profile.starter)?.element ?? null) : null;
    huntSpecies(h, starterEl).forEach((sp, i) => {
      const cx = x + i * 92;
      const e = ELEMENTS[sp.element];
      d.add(this.add.rectangle(cx, y, 76, 76, 0x1f2937).setOrigin(0).setStrokeStyle(2, e.color));
      const face = this.add.image(cx + 38, y + 38, faceKey(sp.id));
      face.setScale(70 / Math.max(face.width, face.height));
      d.add(face);
      d.add(this.add.image(cx + 10, y + 10, e.icon).setScale(1.2));
      d.add(
        this.add
          .text(cx + 38, y + 82, sp.name, { fontFamily: FONT, fontSize: '10px', color: '#d1d5db', align: 'center', wordWrap: { width: 86 } })
          .setOrigin(0.5, 0),
      );
    });
    y += 120;

    // drops
    d.add(this.add.text(x, y, 'Drops possíveis', { fontFamily: FONT, fontSize: '13px', color: '#e5e7eb', fontStyle: 'bold' }));
    d.add(this.add.text(x + 136, y + 1, 'por inimigo · cinza = exemplo, ainda não cai', { fontFamily: FONT, fontSize: '10px', color: '#6b7280' }));
    y += 22;
    huntDrops(h).forEach((drop, i) => {
      const cx = x + (i % 2) * 232;
      const cy = y + Math.floor(i / 2) * 30;
      d.add(this.add.rectangle(cx, cy, 222, 24, 0x111827).setOrigin(0).setStrokeStyle(1, 0x374151));
      if (drop.icon) d.add(this.add.image(cx + 12, cy + 12, drop.icon).setScale(drop.icon === 'coin' ? 1.4 : 1.2));
      else d.add(this.add.rectangle(cx + 12, cy + 12, 12, 12, drop.color).setStrokeStyle(1, 0x000000));
      d.add(this.add.text(cx + 26, cy + 12, drop.name, { fontFamily: FONT, fontSize: '11px', color: drop.real ? '#ffffff' : '#6b7280' }).setOrigin(0, 0.5));
      d.add(this.add.text(cx + 214, cy + 12, drop.chance, { fontFamily: FONT, fontSize: '10px', color: '#9ca3af' }).setOrigin(1, 0.5));
    });

    // botão / motivo do bloqueio
    const bx = PANEL_X + PANEL_W - 18;
    const by = H - 34;
    if (st.state === 'open') {
      const btn = this.add
        .text(bx, by, h.tier === 0 ? 'Começar tutorial ▶' : 'Iniciar hunt ▶', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#c2410c', padding: { x: 14, y: 8 } })
        .setOrigin(1, 1)
        .setInteractive({ useHandCursor: true });
      btn.on('pointerover', () => btn.setAlpha(0.85));
      btn.on('pointerout', () => btn.setAlpha(1));
      btn.on('pointerdown', () => {
        sfx('click');
        this.go('farm', { hunt: h.id });
      });
      d.add(btn);
    } else {
      d.add(this.add.image(bx - 8, by - 16, st.state === 'locked' ? 'icon-lock' : 'coin').setScale(1.6).setVisible(st.state === 'locked'));
      d.add(
        this.add
          .text(bx - 24, by - 16, st.reason, { fontFamily: FONT, fontSize: '13px', color: st.state === 'locked' ? '#fca5a5' : '#86efac' })
          .setOrigin(1, 0.5),
      );
    }
  }

  private go(key: 'lab' | 'farm', data?: object) {
    this.input.enabled = false;
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(key, data));
  }
}
