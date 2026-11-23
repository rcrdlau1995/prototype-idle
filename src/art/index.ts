import Phaser from 'phaser';
import { createSlimeTextures } from './slime';
import { createSkeletonTextures } from './skeleton';
import { createImpTextures } from './imp';
import { createDragonTextures } from './dragon';
import { createFinalTextures } from './dragonFinal';
import { createFxTextures } from './fx';
import { createItemTextures } from './items';
import { createUiTextures } from './ui';

/** Cria todas as texturas de pixel art do jogo. */
export function createAllTextures(scene: Phaser.Scene) {
  createSlimeTextures(scene);
  createSkeletonTextures(scene);
  createImpTextures(scene);
  createDragonTextures(scene);
  createFinalTextures(scene);
  createFxTextures(scene);
  createItemTextures(scene);
  createUiTextures(scene);
}

/** Galeria pra conferir os sprites: abra o jogo com #sprites no endereço. */
export class SpriteGallery extends Phaser.Scene {
  constructor() {
    super('gallery');
  }

  create() {
    createAllTextures(this);
    this.cameras.main.setBackgroundColor('#3b4a5e');
    const rows: string[][] = [
      ['dragon0-walk1', 'dragon0-walk2', 'dragon0-attack', 'dragon0-cast', 'dragon0-dead'],
      ['dragon1-walk1', 'dragon1-walk2', 'dragon1-attack', 'dragon1-cast', 'dragon1-dead'],
      ['finalD-walk1', 'finalD-walk2', 'finalD-attack', 'finalD-cast', 'finalD-dead'],
      ['fireball-a', 'fireball-b', 'ult-a', 'ult-b', 'slime-normal', 'skel-walk1', 'imp-fly1'],
      ['slime-normal', 'slime-angry', 'slime-gold-normal', 'skel-walk1', 'skel-walk2', 'skel-angry', 'skel-gold-walk1', 'imp-fly1', 'imp-fly2', 'imp-angry', 'imp-cry', 'imp-gold-fly1'],
      ['goo-blob', 'bone-proj', 'imp-trident', 'imp-gold-trident', 'pink-flame', 'skel-skull', 'skel-ribs', 'skel-shorts', 'coin', 'crown', 'icon-book', 'icon-gear', 'star-bronze', 'star-silver', 'star-gold'],
    ];
    let y = 10;
    for (const row of rows) {
      let x = 10;
      let rowH = 0;
      const scale = row[0].startsWith('final') || row[0].startsWith('fireball') ? 2 : row[0].startsWith('dragon') ? 2.5 : 3;
      for (const key of row) {
        const img = this.add.image(x, y, key).setOrigin(0).setScale(scale);
        x += img.displayWidth + 12;
        rowH = Math.max(rowH, img.displayHeight);
      }
      y += rowH + 12;
    }
  }
}
