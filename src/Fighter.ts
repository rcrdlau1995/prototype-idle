import Phaser from 'phaser';

/** Arte em pixel de um lutador (sem skin = quadrado com olho). */
export interface Skin {
  frames: string[]; // quadros de andar (o 1º é o "parado")
  angry?: string; // cara brava ao atacar
  attack?: string; // pose de golpe
  cast?: string; // pose de magia
  ult?: string; // pose da ultimate (se não tiver, usa a de magia)
  hurt?: string; // pose ao levar dano
  ko?: string; // olhos x.x logo antes de cair
  dead?: string; // pose morto
  dead2?: string; // 2º quadro deitado (alterna com o primeiro)
  fall?: boolean; // sem pose deitada: cai pra frente
  idle?: string[]; // quadros do parado (ciclam devagar)
  sway?: number; // balanço ao andar, em graus (formas com 1 quadro só)
  walk: 'hop' | 'step' | 'fly';
  pixelScale: number; // tamanho do pixel na tela (no tamanho 48)
  mouth?: { x: number; y: number }; // boca (pixels do desenho): de onde saem as magias
  scale?: number; // escala fixa (ilustrações grandes, ex.: monstros colecionáveis); ignora pixelScale
  flipX?: boolean; // a arte olha pra esquerda: espelha pra olhar pro inimigo
}

/** Escala da arte na tela. */
function skinScale(skin: Skin, size: number) {
  return skin.scale ?? Math.max(1, Math.round((skin.pixelScale * size) / 48));
}

type PoseName = 'angry' | 'attack' | 'cast' | 'ult' | 'hurt' | 'dead';

// Um lutador (dragão ou monstro): sprite (ou quadrado) + barra de vida.
export class Fighter {
  readonly root: Phaser.GameObjects.Container;
  readonly sprite: Phaser.GameObjects.Container; // parte que anima (pulo, voo, morte)
  readonly body: Phaser.GameObjects.Rectangle | null = null;
  readonly image: Phaser.GameObjects.Image | null = null;
  private hpBg: Phaser.GameObjects.Rectangle;
  private hpFill: Phaser.GameObjects.Rectangle;
  private hpText: Phaser.GameObjects.Text;
  private nameText: Phaser.GameObjects.Text;
  private baseColor: number;
  private size: number;
  private baseScale = 1;
  private frame = 0;
  private posing = false; // enquanto uma pose estiver ativa, não troca de quadro
  private poseTimer?: Phaser.Time.TimerEvent;
  private lockedPose = false;
  private goldTint: number | null = null;
  private extraTop = 0;
  private deadTimer?: Phaser.Time.TimerEvent;
  private idleIndex = 0;

  maxHp = 1;
  hp = 1;
  attack = 1;
  skillDamage = 1;
  attackInterval = 1;
  skillCooldown = 5;
  attackTimer = 0;
  skillTimer = 0;
  alive = true;
  destroyed = false;

  constructor(
    private scene: Phaser.Scene,
    x: number,
    groundY: number,
    size: number,
    color: number,
    facing: 1 | -1,
    name: string,
    private skin?: Skin,
  ) {
    this.size = size;
    this.baseColor = color;
    this.root = scene.add.container(x, groundY);
    this.sprite = scene.add.container(0, 0);

    if (skin) {
      this.baseScale = skinScale(skin, size);
      this.image = scene.add.image(0, 0, skin.frames[0]).setOrigin(0.5, 1).setScale(this.baseScale).setFlipX(!!skin.flipX);
      this.sprite.add(this.image);
      if (skin.walk === 'fly') this.sprite.y = -this.hover;
    } else {
      this.body = scene.add.rectangle(0, -size / 2, size, size, color).setStrokeStyle(3, 0x1a1a1a);
      const eyeX = facing * size * 0.2;
      const eyeWhite = scene.add.rectangle(eyeX, -size * 0.68, size * 0.22, size * 0.22, 0xffffff);
      const pupil = scene.add.rectangle(eyeX + facing * size * 0.05, -size * 0.66, size * 0.1, size * 0.12, 0x111111);
      this.sprite.add([this.body, eyeWhite, pupil]);
    }

    this.hpBg = scene.add.rectangle(0, 0, 70, 9, 0x2a0d0d).setStrokeStyle(1, 0x000000);
    this.hpFill = scene.add.rectangle(-35, 0, 70, 9, 0x4ade80).setOrigin(0, 0.5);
    this.hpText = scene.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff' }).setOrigin(0.5);
    this.hpText.setStroke('#000000', 3);
    this.nameText = scene.add.text(0, 0, name, { fontFamily: 'monospace', fontSize: '12px', color: '#ffffff' }).setOrigin(0.5);
    this.nameText.setStroke('#000000', 3);

    this.root.add([this.sprite, this.hpBg, this.hpFill, this.hpText, this.nameText]);
    this.layoutBars();
  }

  /** Altura em que um voador fica do chão. */
  private get hover() {
    return 22;
  }

  get flies() {
    return this.skin?.walk === 'fly';
  }

  /** Troca a arte (ex.: despertar do dragão). */
  setSkin(skin: Skin) {
    if (!this.image) return;
    this.skin = skin;
    this.baseScale = skinScale(skin, this.size);
    this.image.setTexture(skin.frames[0]).setScale(this.baseScale).setFlipX(!!skin.flipX);
    this.layoutBars();
  }

  /** Coroa dourada na cabeça (chefe). */
  addCrown() {
    const k = this.image ? this.baseScale : 3;
    const y = this.image ? -this.visualHeight + 3 * k : -this.size + 2;
    const x = this.image ? -this.image.width * k * 0.06 : 0;
    this.sprite.add(this.scene.add.image(x, y, 'crown').setOrigin(0.5, 1).setScale(k));
    this.extraTop = 9 * k - 3 * k;
    this.layoutBars();
  }

  /** Brilho dourado piscando atrás do corpo (monstro dourado). */
  addGoldenAura(tintSprite: boolean) {
    const s = this.size;
    const h = this.visualHeight;
    const glow = this.image
      ? this.scene.add.ellipse(0, -h / 2, h * 1.5, h * 1.25, 0xfff3a0, 0.55)
      : this.scene.add.rectangle(0, -s / 2, s + 18, s + 18, 0xfff3a0, 0.55);
    this.sprite.addAt(glow, 0);
    this.scene.tweens.add({ targets: glow, alpha: 0.05, scale: 1.15, duration: 380, yoyo: true, repeat: -1 });
    this.body?.setStrokeStyle(3, 0xfff7c2);
    if (tintSprite && this.image) {
      this.goldTint = 0xffe27a;
      this.image.setTint(this.goldTint);
    }
  }

  setName(name: string) {
    this.nameText.setText(name);
  }

  setScale(s: number) {
    this.sprite.setScale(s);
    this.layoutBars();
  }

  private layoutBars() {
    const flyOff = this.flies ? this.hover : 0;
    const top = -(this.visualHeight + this.extraTop) * this.sprite.scaleY - flyOff - 14;
    this.hpBg.setY(top);
    this.hpFill.setY(top);
    this.hpText.setY(top);
    this.nameText.setY(top - 15);
  }

  setHp(hp: number) {
    if (this.destroyed) return;
    this.hp = Math.max(0, Math.min(this.maxHp, hp));
    const ratio = this.hp / this.maxHp;
    this.hpFill.width = 70 * ratio;
    this.hpFill.fillColor = ratio > 0.5 ? 0x4ade80 : ratio > 0.25 ? 0xfacc15 : 0xef4444;
    this.hpText.setText(`${Math.ceil(this.hp)}/${this.maxHp}`);
  }

  /** Altura do desenho (sem a escala de despertar). */
  get visualHeight() {
    return this.image ? this.image.height * this.baseScale : this.size;
  }

  flash() {
    if (this.image) {
      this.image.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      this.scene.time.delayedCall(70, () => {
        if (this.destroyed) return;
        this.image!.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
        if (this.goldTint !== null) this.image!.setTint(this.goldTint);
      });
      return;
    }
    this.body!.fillColor = 0xffffff;
    this.scene.time.delayedCall(70, () => {
      if (!this.destroyed) this.body!.fillColor = this.baseColor;
    });
  }

  /** Mostra uma pose por um tempo (cara brava, golpe, magia). */
  pose(name: PoseName, ms = 600) {
    if (!this.image || !this.skin || this.lockedPose) return;
    if (name === 'hurt' && this.posing) return; // levar dano não corta o golpe que está saindo
    const key = this.skin[name] ?? (name === 'ult' ? this.skin.cast : undefined);
    if (!key) return;
    this.image.setTexture(key);
    this.poseTimer?.remove();
    this.posing = true;
    this.poseTimer = this.scene.time.delayedCall(ms, () => {
      this.posing = false;
      if (!this.destroyed && !this.lockedPose) this.image!.setTexture(this.skin!.frames[this.frame % this.skin!.frames.length]);
    });
    this.image.setAngle(0);
  }

  angry(ms = 600) {
    this.pose('angry', ms);
  }

  /** Esconde nome e barra de vida (animação de morte). */
  hideBars() {
    for (const o of [this.hpBg, this.hpFill, this.hpText, this.nameText]) o.setVisible(false);
  }

  /** Mostra de novo nome e barra de vida (depois de reviver). */
  showBars() {
    for (const o of [this.hpBg, this.hpFill, this.hpText, this.nameText]) o.setVisible(true);
  }

  /** Avanço rápido pra frente e volta (ataque físico). */
  lunge(direction: 1 | -1) {
    this.scene.tweens.add({
      targets: this.sprite,
      x: direction * 26,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private setFrame(i: number) {
    if (!this.image || !this.skin || this.posing || this.lockedPose) return;
    const n = this.skin.frames.length;
    if (i % n !== this.frame % n) this.image.setTexture(this.skin.frames[i % n]);
    this.frame = i;
  }

  /** Animação de andar. */
  bob(t: number) {
    if (this.image && this.skin) {
      if (this.skin.walk === 'hop') {
        // saltitar: sobe e desce, amassa ao tocar o chão e estica no ar
        const h = Math.abs(Math.sin(t * 5));
        this.sprite.y = -h * 18;
        const squash = h < 0.3 ? (1 - h / 0.3) * 0.22 : -0.08 * h;
        this.image.setScale(this.baseScale * (1 + squash), this.baseScale * (1 - squash));
        return;
      }
      if (this.skin.walk === 'fly') {
        this.sprite.y = -this.hover + Math.sin(t * 6) * 4;
        this.setFrame(Math.floor(t * 9));
        return;
      }
      this.setFrame(Math.floor(t * 7));
      this.sprite.y = -Math.abs(Math.sin(t * 11)) * (this.skin.sway ? 4 : 3);
      // formas com um quadro só andam balançando de um lado pro outro
      if (this.skin.sway && !this.posing) this.image.setAngle(Math.sin(t * 7) * this.skin.sway);
      return;
    }
    this.sprite.y = -Math.abs(Math.sin(t * 10)) * 6;
  }

  /** Parado na luta: respirando (e batendo asa, se voa). */
  idle(t: number) {
    if (!this.image || !this.skin || this.lockedPose) return;
    if (this.skin.walk === 'fly') {
      this.sprite.y = -this.hover + Math.sin(t * 6) * 4;
      this.setFrame(Math.floor(t * 9));
      return;
    }
    this.image.setAngle(0);
    const frames = this.skin.idle;
    if (frames && frames.length > 1) {
      // quadros desenhados de respiração; ciclam devagar enquanto parado
      this.image.setScale(this.baseScale);
      const i = Math.floor(t * 5) % frames.length;
      if (!this.posing && i !== this.idleIndex) {
        this.idleIndex = i;
        this.image.setTexture(frames[i]);
      }
      return;
    }
    const b = Math.sin(t * 4) * 0.04;
    this.image.setScale(this.baseScale * (1 - b * 0.6), this.baseScale * (1 + b));
  }

  resetPose() {
    if (this.lockedPose) return;
    this.sprite.y = this.flies ? -this.hover : 0;
    this.image?.setScale(this.baseScale).setAngle(0);
  }

  /** Escala do pixel do desenho na tela (pros efeitos acompanharem o tamanho do personagem). */
  get pixelSize() {
    return this.baseScale;
  }

  /** Cai deitado pra frente com a cara "x.x" (dragão). */
  lieDown(direction: 1 | -1) {
    if (!this.image || !this.skin?.dead) return;
    this.poseTimer?.remove();
    this.posing = false;
    this.lockedPose = true;
    this.scene.tweens.killTweensOf(this.sprite);
    this.deadTimer?.remove();
    this.sprite.setAngle(0);
    this.image.setAngle(0);
    if (this.skin.fall) {
      // sem pose deitada: tomba pra frente em volta dos pés
      this.sprite.x = -direction * 14;
      this.image.setTexture(this.skin.ko ?? this.skin.dead).setScale(this.baseScale);
      this.scene.tweens.add({ targets: this.sprite, angle: direction * 82, duration: 520, ease: 'Bounce.easeOut' });
      return;
    }
    // a pose "dead" já é desenhada deitada no chão: só troca a arte e dá um quiquezinho
    this.sprite.x = direction * 6;
    this.sprite.y = -10;
    this.scene.tweens.add({ targets: this.sprite, y: 0, duration: 380, ease: 'Bounce.easeOut' });
    const lying = [this.skin.dead, this.skin.dead2].filter((k): k is string => !!k);
    this.image.setTexture(this.skin.ko ?? lying[0]).setScale(this.baseScale);
    const dead = this.skin;
    this.scene.time.delayedCall(this.skin.ko ? 320 : 0, () => {
      if (this.destroyed || !this.lockedPose || !this.image) return;
      let i = 0;
      this.image.setTexture(lying[0]);
      if (lying.length > 1) {
        // deitado: o rosto alterna entre tonto e estrelinhas
        this.deadTimer = this.scene.time.addEvent({
          delay: 520,
          loop: true,
          callback: () => {
            if (this.destroyed || !this.lockedPose || dead !== this.skin) return;
            i = (i + 1) % lying.length;
            this.image!.setTexture(lying[i]);
          },
        });
      }
    });
  }

  /** Levanta depois de renascer. */
  standUp() {
    this.deadTimer?.remove();
    this.lockedPose = false;
    this.posing = false;
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.setAngle(0);
    this.sprite.x = 0;
    this.resetPose();
    if (this.image && this.skin) this.image.setTexture(this.skin.frames[0]);
  }

  get x() {
    return this.root.x;
  }
  set x(v: number) {
    this.root.x = v;
  }
  get centerY() {
    const flyOff = this.flies ? this.hover : 0;
    return this.root.y - flyOff - (this.visualHeight * this.sprite.scaleY) / 2;
  }
  get headY() {
    const flyOff = this.flies ? this.hover : 0;
    return this.root.y - flyOff - (this.visualHeight + this.extraTop) * this.sprite.scaleY;
  }
  private standHeight() {
    return this.scene.textures.get(this.skin!.frames[0]).getSourceImage().height;
  }

  /** De onde saem as magias: a boca (se a arte tiver) ou a frente do corpo. */
  get mouthX() {
    const m = this.skin?.mouth;
    if (!m || !this.image) return this.root.x + this.halfWidth;
    return this.root.x + (m.x - this.image.width / 2) * this.baseScale * this.sprite.scaleX;
  }
  get mouthY() {
    const m = this.skin?.mouth;
    if (!m || !this.image) return this.centerY;
    return this.root.y - (this.standHeight() - m.y) * this.baseScale * this.sprite.scaleY;
  }
  get halfWidth() {
    if (this.image) return this.image.width * this.baseScale * 0.4 * this.sprite.scaleX;
    return (this.size * this.sprite.scaleX) / 2;
  }

  destroy() {
    if (this.destroyed) return;
    this.alive = false;
    this.destroyed = true;
    this.poseTimer?.remove();
    this.deadTimer?.remove();
    this.scene.tweens.killTweensOf([this.root, this.sprite, ...this.sprite.list]);
    this.root.destroy();
  }
}
