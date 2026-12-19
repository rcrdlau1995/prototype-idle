import Phaser from 'phaser';
import { createAllTextures } from './art';
import { createLabTextures } from './art/lab';
import { createEvoTextures } from './art/evo';
import { DK_FILES } from './art/darkDragon';
import { MONSTER_FILES } from './monsters';
import { FONT, H, W } from './ui';

// Tela de início: fundo preto, título laranja e um loading pequeno.
// Aqui no futuro entra o download de dados e atualizações do jogo.
// Por enquanto só prepara as texturas e espera um tempo mínimo.
export const BOOT_MIN_MS = 2000;

export class BootScene extends Phaser.Scene {
  private startedAt = 0;

  constructor() {
    super('boot');
  }

  preload() {
    this.startedAt = performance.now();
    this.cameras.main.setBackgroundColor('#000000');

    const titleText = this.add
      .text(W / 2, H / 2 - 20, 'PROTOTYPE IDLE', { fontFamily: FONT, fontSize: '56px', color: '#f97316', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setShadow(0, 0, '#f97316', 18, false, true)
      .setAlpha(0);
    this.tweens.add({ targets: titleText, alpha: 1, duration: 500 });

    // barra de loading pequena
    const barW = 180;
    const y = H / 2 + 40;
    this.add.rectangle(W / 2, y, barW, 6, 0x1f1f1f).setStrokeStyle(1, 0x3f3f46);
    const fill = this.add.rectangle(W / 2 - barW / 2, y, 0, 6, 0xf97316).setOrigin(0, 0.5);
    const label = this.add
      .text(W / 2, y + 18, 'Carregando', { fontFamily: FONT, fontSize: '11px', color: '#71717a' })
      .setOrigin(0.5);

    // a barra anda pelo tempo mínimo (não temos downloads de verdade ainda)
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: BOOT_MIN_MS - 150,
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        fill.width = barW * v;
        label.setText('Carregando' + '.'.repeat(Math.floor(performance.now() / 300) % 4));
      },
    });

    for (const [key, url] of DK_FILES) if (!this.textures.exists(key)) this.load.image(key, url);
    for (const [key, url] of MONSTER_FILES) if (!this.textures.exists(key)) this.load.image(key, url);
  }

  create() {
    createAllTextures(this);
    createLabTextures(this);
    createEvoTextures(this);
    // artes dos monstros são ilustrações: suavizar ao reduzir (o jogo usa pixelArt no resto)
    for (const [key] of MONSTER_FILES) if (this.textures.exists(key)) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    const wait = Math.max(0, BOOT_MIN_MS - (performance.now() - this.startedAt));
    this.time.delayedCall(wait, () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.launch('ui'); // engrenagem fixa por cima de tudo
        this.scene.start('lab');
      });
    });
  }
}
