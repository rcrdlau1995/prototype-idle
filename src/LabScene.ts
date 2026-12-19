import Phaser from 'phaser';
import { FONT, H, W } from './ui';
import { sfx, setSfxEnabled, unlockAudio } from './audio';
import { loadSettings } from './settings';
import { MAX_STARS, MYTHIC, addItem, craftStone, fragmentKey, stoneKey } from './evolution';
import { Profile, addMonster, loadProfile, saveProfile, toggleTeam } from './profile';
import { ELEMENTS, ELEMENT_ORDER, Element, SPECIES, STARTERS, fullKey, speciesById } from './monsters';
import { MonstersScreen } from './MonstersScreen';

// =====================================================================
//  LABORATÓRIO — o menu principal do jogo.
//  Barra no topo (perfil e recursos), barras laterais com menus,
//  e o Doutor no meio. No primeiro acesso ele entrega o monstro inicial.
// =====================================================================

const DOCTOR_NAME = 'Dr. Alvin';
// Os monstros iniciais (um por elemento) ficam em STARTERS, em src/monsters.ts.

const TOP_H = 56;
const SIDE_W = 84;
const FLOOR_Y = 372;
const DOCTOR_X = 330;
const STARTER_X = 560;

interface Line {
  text: string;
  onShow?: () => void;
  choice?: boolean; // depois do texto, mostra os botões de elemento
}

interface MenuItem {
  icon: string;
  label: string;
  onClick: () => void;
}

interface SideButton {
  bg: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Image;
  lock: Phaser.GameObjects.Image;
}

export class LabScene extends Phaser.Scene {
  private profile!: Profile;
  private doctor!: Phaser.GameObjects.Image;
  private starter: Phaser.GameObjects.Image | null = null;
  private capsule: Phaser.GameObjects.Image | null = null;
  private sideButtons: SideButton[] = [];
  private journeyBtn!: Phaser.GameObjects.Container;
  private goldText!: Phaser.GameObjects.Text;
  private gemText!: Phaser.GameObjects.Text;

  // diálogo
  private dialog!: Phaser.GameObjects.Container;
  private dialogText!: Phaser.GameObjects.Text;
  private dialogArrow!: Phaser.GameObjects.Text;
  private lines: Line[] = [];
  private choices!: Phaser.GameObjects.Container;
  private choosing = false;
  private monstersScreen!: MonstersScreen;
  private lineIndex = 0;
  private typing: Phaser.Time.TimerEvent | null = null;
  private onDialogEnd: (() => void) | null = null;

  constructor() {
    super('lab');
  }

  init() {
    this.sideButtons = [];
    this.starter = null;
    this.capsule = null;
    this.typing = null;
    this.onDialogEnd = null;
    this.choosing = false;
  }

  create() {
    this.profile = loadProfile();
    const settings = loadSettings();
    setSfxEnabled(settings.sfx);
    this.input.on('pointerdown', () => unlockAudio());
    this.cameras.main.fadeIn(300, 0, 0, 0);

    this.drawLab();

    this.doctor = this.add.image(DOCTOR_X, FLOOR_Y + 28, 'doctor-idle').setOrigin(0.5, 1).setScale(4).setDepth(10);
    this.doctor.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.talkToDoctor());
    this.tweens.add({ targets: this.doctor, scaleY: 4.08, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.buildTopBar();
    this.buildSidebars();
    this.buildJourneyButton();
    this.buildDialog();
    this.monstersScreen = new MonstersScreen(this, {
      getMonsters: () => this.profile.monsters,
      getItems: () => this.profile.items,
      craftStone: (el) => {
        const ok = craftStone(this.profile.items, el);
        if (ok) saveProfile(this.profile);
        return ok;
      },
      // debug: um de cada espécie (repete, pra testar a rolagem)
      addAll: () => {
        for (const sp of SPECIES) addMonster(this.profile, sp.id);
        saveProfile(this.profile);
      },
      debugItems: () => {
        for (const el of ELEMENT_ORDER) {
          addItem(this.profile.items, fragmentKey(el), 45);
          addItem(this.profile.items, stoneKey(el), 5);
        }
        addItem(this.profile.items, MYTHIC, 1);
        saveProfile(this.profile);
      },
      debugStar: (uid) => {
        const m = this.profile.monsters.find((x) => x.uid === uid);
        if (m) m.stars = Math.min(MAX_STARS, m.stars + 1);
        saveProfile(this.profile);
      },
      teamIndex: (uid) => this.profile.team.indexOf(uid),
      toggleTeam: (uid) => {
        const ok = toggleTeam(this.profile, uid);
        if (ok) saveProfile(this.profile);
        return ok;
      },
      teamCount: () => this.profile.team.length,
    });

    if (this.profile.introDone) {
      this.showStarter(false);
      this.setUnlocked(true);
    } else {
      this.setUnlocked(false);
      this.capsule = this.add.image(STARTER_X, FLOOR_Y - 14, 'capsule').setOrigin(0.5, 1).setScale(3).setDepth(9);
      this.tweens.add({ targets: this.capsule, y: this.capsule.y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.time.delayedCall(500, () => this.startIntro());
    }
  }

  // ------------------------------------------------------------------
  //  Cenário
  // ------------------------------------------------------------------
  private drawLab() {
    const g = this.add.graphics().setDepth(0);
    // parede
    g.fillStyle(0x1b2433).fillRect(0, 0, W, FLOOR_Y);
    g.fillStyle(0x202b3c);
    for (let x = SIDE_W; x < W; x += 96) g.fillRect(x, TOP_H, 2, FLOOR_Y - TOP_H);
    g.fillStyle(0x263247).fillRect(0, FLOOR_Y - 34, W, 34);
    g.fillStyle(0x2f3d55).fillRect(0, FLOOR_Y - 34, W, 3);
    // chão xadrez
    for (let y = FLOOR_Y, r = 0; y < H; y += 28, r++) {
      for (let x = 0, c = 0; x < W; x += 48, c++) {
        g.fillStyle((r + c) % 2 ? 0x2a3444 : 0x313c4e).fillRect(x, y, 48, 28);
      }
    }
    g.fillStyle(0x000000, 0.25).fillRect(0, FLOOR_Y, W, 6);

    // monitor grande na parede
    g.fillStyle(0x0b1220).fillRect(150, 96, 190, 118);
    g.fillStyle(0x0e3a4a).fillRect(158, 104, 174, 102);
    g.lineStyle(2, 0x22d3ee, 0.9);
    g.beginPath();
    g.moveTo(166, 180);
    [[190, 160], [214, 170], [238, 132], [262, 150], [286, 120], [322, 136]].forEach(([x, y]) => g.lineTo(x, y));
    g.strokePath();
    g.fillStyle(0x22d3ee, 0.5);
    for (let i = 0; i < 5; i++) g.fillRect(166 + i * 12, 112, 8, 4);
    g.fillStyle(0x334155).fillRect(236, 214, 18, 14);

    // prateleira com frascos
    g.fillStyle(0x6b4f35).fillRect(600, 150, 190, 8);
    g.fillStyle(0x6b4f35).fillRect(600, 236, 190, 8);
    g.fillStyle(0x4a3524).fillRect(600, 158, 190, 2).fillRect(600, 244, 190, 2);
    const flasks = ['flask-g', 'flask-p', 'flask-o', 'flask-b', 'flask-g', 'flask-o'];
    flasks.forEach((k, i) => this.add.image(620 + i * 30, 150, k).setOrigin(0.5, 1).setScale(3).setDepth(1));
    flasks.slice(0, 4).forEach((k, i) => this.add.image(640 + i * 40, 236, flasks[(i + 2) % flasks.length] ?? k).setOrigin(0.5, 1).setScale(3).setDepth(1));

    // tubo de contenção com bolhas
    const tx = 830;
    g.fillStyle(0x334155).fillRect(tx - 34, FLOOR_Y - 20, 68, 20);
    g.fillStyle(0x334155).fillRect(tx - 34, 84, 68, 16);
    g.fillStyle(0x67e8f9, 0.18).fillRect(tx - 28, 100, 56, FLOOR_Y - 120);
    g.lineStyle(2, 0x94a3b8, 0.8).strokeRect(tx - 28, 100, 56, FLOOR_Y - 120);
    g.fillStyle(0xffffff, 0.25).fillRect(tx - 22, 108, 4, FLOOR_Y - 136);
    for (let i = 0; i < 6; i++) {
      const b = this.add.circle(tx - 16 + Math.random() * 32, FLOOR_Y - 26, 2 + Math.random() * 3, 0xa5f3fc, 0.7).setDepth(1);
      this.tweens.add({
        targets: b, y: 108, alpha: 0, duration: 2200 + Math.random() * 1500, delay: i * 500, repeat: -1,
        onRepeat: () => b.setX(tx - 16 + Math.random() * 32),
      });
    }

    // bancada
    g.fillStyle(0x475569).fillRect(STARTER_X - 80, FLOOR_Y - 14, 160, 12);
    g.fillStyle(0x64748b).fillRect(STARTER_X - 80, FLOOR_Y - 14, 160, 3);
    g.fillStyle(0x334155).fillRect(STARTER_X - 72, FLOOR_Y - 2, 10, 70).fillRect(STARTER_X + 62, FLOOR_Y - 2, 10, 70);

    // luz piscando no console
    const led = this.add.rectangle(320, 222, 6, 6, 0x4ade80).setDepth(1);
    this.tweens.add({ targets: led, alpha: 0.2, duration: 600, yoyo: true, repeat: -1 });
  }

  // ------------------------------------------------------------------
  //  Barra do topo
  // ------------------------------------------------------------------
  private buildTopBar() {
    const d = 50;
    this.add.rectangle(0, 0, W, TOP_H, 0x0b1220, 0.95).setOrigin(0).setDepth(d);
    this.add.rectangle(0, TOP_H - 2, W, 2, 0xf97316, 0.6).setOrigin(0).setDepth(d);

    // perfil
    this.add.rectangle(30, 28, 40, 40, 0x1f2937).setStrokeStyle(2, 0xf97316).setDepth(d);
    this.add.image(30, 28, 'icon-hero').setScale(2.4).setDepth(d);
    this.add.text(58, 10, this.profile.name, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }).setDepth(d);
    this.add.text(58, 31, 'Nv 1', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }).setDepth(d);

    this.add.text(W / 2, 28, 'LABORATÓRIO', { fontFamily: FONT, fontSize: '18px', color: '#f97316', fontStyle: 'bold' }).setOrigin(0.5).setDepth(d);

    // recursos (começa tudo em zero)
    const pill = (x: number, icon: string) => {
      this.add.rectangle(x, 28, 104, 28, 0x111827).setStrokeStyle(1, 0x374151).setDepth(d);
      this.add.image(x - 38, 28, icon).setScale(2).setDepth(d);
      return this.add.text(x + 40, 28, '0', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(1, 0.5).setDepth(d);
    };
    this.goldText = pill(690, 'coin');
    this.gemText = pill(806, 'gem');
    this.goldText.setText(String(this.profile.gold));
    this.gemText.setText(String(this.profile.gems));

    // a engrenagem é fixa na tela (src/UIScene.ts)
  }

  private iconButton(x: number, y: number, key: string, depth: number, onClick: () => void) {
    const bg = this.add.rectangle(x, y, 40, 40, 0x111827).setStrokeStyle(2, 0x4b5563).setDepth(depth).setInteractive({ useHandCursor: true });
    this.add.image(x, y, key).setScale(2.2).setDepth(depth);
    bg.on('pointerdown', () => {
      sfx('click');
      onClick();
    });
    bg.on('pointerover', () => bg.setFillStyle(0x1f2937));
    bg.on('pointerout', () => bg.setFillStyle(0x111827));
  }

  // ------------------------------------------------------------------
  //  Barras laterais
  // ------------------------------------------------------------------
  private buildSidebars() {
    const soon = (what: string) => () => this.toast(`${what}: em breve`);
    const left: MenuItem[] = [
      { icon: 'icon-paw', label: 'Monstros', onClick: () => this.monstersScreen.open() },
      { icon: 'icon-chest', label: 'Mochila', onClick: soon('Mochila') },
      { icon: 'icon-book', label: 'Coleção', onClick: soon('Coleção') },
    ];
    const right: MenuItem[] = [
      { icon: 'icon-scroll', label: 'Missões', onClick: soon('Missões') },
      { icon: 'icon-shop', label: 'Loja', onClick: soon('Loja') },
    ];
    this.add.rectangle(0, TOP_H, SIDE_W, H - TOP_H, 0x0b1220, 0.8).setOrigin(0).setDepth(40);
    this.add.rectangle(W - SIDE_W, TOP_H, SIDE_W, H - TOP_H, 0x0b1220, 0.8).setOrigin(0).setDepth(40);
    left.forEach((m, i) => this.sideButton(SIDE_W / 2, 104 + i * 92, m));
    right.forEach((m, i) => this.sideButton(W - SIDE_W / 2, 104 + i * 92, m));
  }

  private sideButton(x: number, y: number, m: MenuItem) {
    const d = 41;
    const bg = this.add.rectangle(x, y, 60, 60, 0x111827).setStrokeStyle(2, 0x374151).setDepth(d).setInteractive({ useHandCursor: true });
    const icon = this.add.image(x, y, m.icon).setScale(3).setDepth(d);
    this.add.text(x, y + 38, m.label, { fontFamily: FONT, fontSize: '11px', color: '#d1d5db' }).setOrigin(0.5, 0).setDepth(d);
    const lock = this.add.image(x + 22, y + 22, 'icon-lock').setScale(2).setDepth(d + 1);
    const btn: SideButton = { bg, icon, lock };
    bg.on('pointerdown', () => {
      sfx('click');
      if (lock.visible) this.toast(`Fale com o ${DOCTOR_NAME} primeiro`);
      else m.onClick();
    });
    bg.on('pointerover', () => bg.setStrokeStyle(2, lock.visible ? 0x4b5563 : 0xf97316));
    bg.on('pointerout', () => bg.setStrokeStyle(2, 0x374151));
    this.sideButtons.push(btn);
  }

  private setUnlocked(on: boolean) {
    for (const b of this.sideButtons) {
      b.lock.setVisible(!on);
      b.icon.setAlpha(on ? 1 : 0.35);
    }
    this.journeyBtn.setVisible(on);
  }

  private buildJourneyButton() {
    const x = W / 2;
    const y = H - 46;
    const c = this.add.container(x, y).setDepth(45);
    const bg = this.add.rectangle(0, 0, 220, 52, 0xc2410c).setStrokeStyle(3, 0xfdba74).setInteractive({ useHandCursor: true });
    const icon = this.add.image(-74, 0, 'icon-map').setScale(2.5);
    const t = this.add.text(14, 0, 'JORNADA', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setStroke('#7c2d12', 4);
    c.add([bg, icon, t]);
    bg.on('pointerdown', () => {
      sfx('click');
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('hunts'));
    });
    bg.on('pointerover', () => bg.setFillStyle(0xea580c));
    bg.on('pointerout', () => bg.setFillStyle(0xc2410c));
    this.tweens.add({ targets: c, scale: 1.05, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.journeyBtn = c;
  }

  // ------------------------------------------------------------------
  //  Monstro inicial
  // ------------------------------------------------------------------
  private showStarter(animate: boolean) {
    const sp = this.profile.starter ? speciesById(this.profile.starter) : undefined;
    if (!sp) return;
    const img = this.add.image(STARTER_X, FLOOR_Y - 14, fullKey(sp.id)).setOrigin(0.5, 1).setDepth(9);
    const scale = Math.min(130 / img.height, 150 / img.width);
    img.setScale(scale);
    this.starter = img;
    const name = this.add
      .text(STARTER_X, FLOOR_Y - 14 - img.displayHeight - 12, sp.name, { fontFamily: FONT, fontSize: '13px', color: ELEMENTS[sp.element].css, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setStroke('#000000', 3)
      .setDepth(9);
    if (animate) {
      img.setScale(0);
      name.setAlpha(0);
      this.tweens.add({ targets: img, scale, duration: 450, ease: 'Back.easeOut' });
      this.tweens.add({ targets: name, alpha: 1, delay: 350, duration: 300 });
    }
    this.tweens.add({ targets: img, y: img.y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: animate ? 500 : 0 });
  }

  private openCapsule() {
    const cap = this.capsule;
    if (!cap) return;
    this.tweens.killTweensOf(cap);
    this.tweens.add({
      targets: cap, angle: { from: -12, to: 12 }, duration: 80, yoyo: true, repeat: 4,
      onComplete: () => {
        const flash = this.add.circle(cap.x, cap.y - 20, 10, 0xffffff).setDepth(12);
        this.tweens.add({ targets: flash, scale: 9, alpha: 0, duration: 450, onComplete: () => flash.destroy() });
        sfx('levelUp');
        cap.destroy();
        this.capsule = null;
        this.showStarter(true);
      },
    });
  }

  // ------------------------------------------------------------------
  //  Diálogo com o Doutor
  // ------------------------------------------------------------------
  private buildDialog() {
    const bx = SIDE_W + 26;
    const bw = W - 2 * bx;
    const by = 404;
    const c = this.add.container(0, 0).setDepth(100).setVisible(false);
    const bg = this.add.rectangle(bx, by, bw, 116, 0x0b1220, 0.96).setOrigin(0).setStrokeStyle(3, 0xf97316).setInteractive({ useHandCursor: true });
    const tag = this.add.rectangle(bx + 14, by - 14, 120, 26, 0xc2410c).setOrigin(0).setStrokeStyle(2, 0xfdba74);
    const tagText = this.add.text(bx + 74, by - 1, DOCTOR_NAME, { fontFamily: FONT, fontSize: '14px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    this.dialogText = this.add.text(bx + 20, by + 22, '', {
      fontFamily: FONT, fontSize: '16px', color: '#f3f4f6', lineSpacing: 6, wordWrap: { width: bw - 50 },
    });
    this.dialogArrow = this.add.text(bx + bw - 24, by + 96, '▼', { fontFamily: FONT, fontSize: '14px', color: '#f97316' }).setOrigin(0.5);
    this.tweens.add({ targets: this.dialogArrow, y: by + 90, duration: 400, yoyo: true, repeat: -1 });
    c.add([bg, tag, tagText, this.dialogText, this.dialogArrow]);
    bg.on('pointerdown', () => this.advanceDialog());
    this.buildChoices();
    this.input.keyboard?.on('keydown-SPACE', () => this.dialog.visible && this.advanceDialog());
    this.input.keyboard?.on('keydown-ENTER', () => this.dialog.visible && this.advanceDialog());
    this.dialog = c;
  }

  /** Botões de elemento (aparecem quando o Doutor pergunta). */
  private buildChoices() {
    const c = this.add.container(0, 0).setDepth(101).setVisible(false);
    const y = 352;
    ELEMENT_ORDER.forEach((el, i) => {
      const info = ELEMENTS[el];
      const x = W / 2 + (i - 2) * 132;
      const bg = this.add.rectangle(x, y, 122, 46, 0x111827, 0.97).setStrokeStyle(3, info.color).setInteractive({ useHandCursor: true });
      const icon = this.add.image(x - 38, y, info.icon).setScale(2.2);
      const t = this.add.text(x + 12, y, info.name, { fontFamily: FONT, fontSize: '16px', color: info.css, fontStyle: 'bold' }).setOrigin(0.5);
      bg.on('pointerover', () => bg.setFillStyle(0x1f2937));
      bg.on('pointerout', () => bg.setFillStyle(0x111827));
      bg.on('pointerdown', () => this.pickElement(el));
      c.add([bg, icon, t]);
    });
    this.choices = c;
  }

  private showChoices() {
    this.choosing = true;
    this.dialogArrow.setVisible(false);
    this.choices.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.choices, alpha: 1, duration: 200 });
  }

  private pickElement(el: Element) {
    if (!this.choosing) return;
    sfx('click');
    this.choosing = false;
    this.choices.setVisible(false);
    const id = STARTERS[el];
    const sp = speciesById(id);
    if (!sp) return;
    this.profile.starter = id;
    this.say(
      [
        { text: `${ELEMENTS[el].name}! Ótima escolha. Vamos ver quem está aí dentro...`, onShow: () => this.time.delayedCall(500, () => this.openCapsule()) },
        { text: `Um ${sp.name}! Cuide bem dele, e ele vai cuidar de você.` },
        { text: 'Você pode ver seus monstros no menu da pata, aqui do lado.' },
        { text: 'Quando estiver pronto, aperte JORNADA e saia pra treinar. Boa sorte!' },
      ],
      () => {
        this.profile.introDone = true;
        if (!this.profile.monsters.some((m) => m.species === id)) addMonster(this.profile, id);
        saveProfile(this.profile);
        if (this.capsule) this.openCapsule();
        this.setUnlocked(true);
        this.toast('Menus liberados!');
      },
    );
  }

  private say(lines: Line[], onEnd?: () => void) {
    this.lines = lines;
    this.lineIndex = 0;
    this.onDialogEnd = onEnd ?? null;
    this.dialog.setVisible(true);
    this.journeyBtn.setVisible(false);
    this.doctor.setTexture('doctor-talk');
    this.showLine();
  }

  private showLine() {
    const line = this.lines[this.lineIndex];
    line.onShow?.();
    this.dialogText.setText('');
    this.dialogArrow.setVisible(false);
    let i = 0;
    this.typing?.remove();
    this.typing = this.time.addEvent({
      delay: 22,
      repeat: line.text.length - 1,
      callback: () => {
        i++;
        this.dialogText.setText(line.text.slice(0, i));
        if (i % 3 === 0) sfx('click', 60);
        if (i >= line.text.length) this.finishTyping();
      },
    });
  }

  private finishTyping() {
    this.typing?.remove();
    this.typing = null;
    const line = this.lines[this.lineIndex];
    this.dialogText.setText(line.text);
    if (line.choice) this.showChoices();
    else this.dialogArrow.setVisible(true);
  }

  private advanceDialog() {
    if (this.choosing) return;
    if (this.typing) {
      this.finishTyping();
      return;
    }
    sfx('click');
    this.lineIndex++;
    if (this.lineIndex < this.lines.length) {
      this.showLine();
      return;
    }
    this.dialog.setVisible(false);
    this.doctor.setTexture('doctor-idle');
    const end = this.onDialogEnd;
    this.onDialogEnd = null;
    end?.();
    if (this.profile.introDone) this.journeyBtn.setVisible(true);
  }

  private startIntro() {
    this.say([
      { text: 'Ah, você chegou! Seja bem-vindo ao meu laboratório.' },
      { text: `Eu sou o ${DOCTOR_NAME}. Passei a vida inteira estudando os monstros deste mundo.` },
      { text: 'Eles podem ser colecionados, treinados... e lutam ao lado de quem confia neles.' },
      { text: 'Mas ninguém começa uma jornada sozinho. Todo treinador precisa de um parceiro.' },
      { text: 'Esta cápsula é pra você. Mas antes me diga: com qual elemento você quer começar?', choice: true },
    ]);
  }

  private talkToDoctor() {
    if (this.dialog.visible || !this.profile.introDone) return;
    const tips = [
      'Monstros ficam mais fortes lutando. Não tenha medo de treinar!',
      'Dizem que alguns monstros brilham como ouro... valem muito mais.',
      'Quando voltar da jornada, me conte o que encontrou.',
    ];
    this.say([{ text: Phaser.Utils.Array.GetRandom(tips) }]);
  }

  // ------------------------------------------------------------------
  private toast(text: string) {
    const t = this.add
      .text(W / 2, TOP_H + 40, text, { fontFamily: FONT, fontSize: '14px', color: '#ffffff', backgroundColor: '#1f2937', padding: { x: 12, y: 6 } })
      .setOrigin(0.5)
      .setDepth(200)
      .setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: t.y + 6, duration: 150 });
    this.tweens.add({ targets: t, alpha: 0, delay: 1400, duration: 300, onComplete: () => t.destroy() });
  }
}
