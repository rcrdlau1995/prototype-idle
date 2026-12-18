import Phaser from 'phaser';
import { GameScene } from './GameScene';
import { BootScene } from './BootScene';
import { LabScene } from './LabScene';
import { UIScene } from './UIScene';
import { FarmScene } from './FarmScene';
import { HuntsScene } from './HuntsScene';
import { SpriteGallery } from './art';

const gallery = location.hash === '#sprites';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#0b1220',
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // boot (tela de início) → lab (menu principal) → hunts (escolher hunt) → farm (luta do time); game = jornada antiga do dragão (aba Dev); ui = engrenagem fixa por cima
  scene: gallery ? [SpriteGallery] : [BootScene, LabScene, HuntsScene, FarmScene, GameScene, UIScene],
});

// acesso pelo console do navegador (debug): window.__game
(window as unknown as { __game: Phaser.Game }).__game = game;

// ---------------------------------------------------------------------
//  Vigia anti-travamento: se o loop do jogo parar (ex.: um erro dentro de
//  uma animação), reinicia o loop e recarrega a cena a partir do save,
//  na mesma fase em que estava.
// ---------------------------------------------------------------------
let lastFrame = -1;
let stuckChecks = 0;
setInterval(() => {
  if (gallery) return;
  if (document.hidden) {
    stuckChecks = 0;
    return;
  }
  const frame = game.loop.frame;
  stuckChecks = frame === lastFrame ? stuckChecks + 1 : 0;
  lastFrame = frame;
  if (stuckChecks >= 2) {
    stuckChecks = 0;
    console.warn('[Dragon Idle] o jogo parou; reiniciando o loop');
    game.loop.stop();
    game.loop.start(game.step.bind(game));
    if (game.scene.isActive('game')) (game.scene.getScene('game') as GameScene).recover('loop parado');
  }
}, 1000);
