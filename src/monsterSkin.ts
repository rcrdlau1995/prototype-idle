import Phaser from 'phaser';
import { Skin } from './Fighter';
import { Species, fullKey } from './monsters';

/**
 * Arte de luta de um monstro colecionável: uma ilustração só, que balança ao andar,
 * respira parada e tomba ao morrer.
 * faceRight: true = olhando pra direita (time do jogador); false = pra esquerda (selvagens).
 */
export function monsterSkin(scene: Phaser.Scene, sp: Species, height: number, faceRight: boolean): Skin {
  const key = fullKey(sp.id);
  const h = scene.textures.exists(key) ? scene.textures.get(key).getSourceImage().height : height;
  const lookingLeft = !!sp.facesLeft;
  return {
    frames: [key],
    dead: key,
    fall: true,
    walk: 'step',
    sway: 5,
    pixelScale: 1,
    scale: height / h,
    flipX: faceRight ? lookingLeft : !lookingLeft,
  };
}
