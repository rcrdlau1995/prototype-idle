// Sprites do Dragão Sombrio (feitos pelo Lau). Gerado por tools/dk-sprites/build.py: não edite à mão.

import img_dk0_attack from '../assets/dk/dk0-attack.png';
import img_dk0_cast from '../assets/dk/dk0-cast.png';
import img_dk0_dead from '../assets/dk/dk0-dead.png';
import img_dk0_dead2 from '../assets/dk/dk0-dead2.png';
import img_dk0_hurt from '../assets/dk/dk0-hurt.png';
import img_dk0_idle0 from '../assets/dk/dk0-idle0.png';
import img_dk0_idle1 from '../assets/dk/dk0-idle1.png';
import img_dk0_idle2 from '../assets/dk/dk0-idle2.png';
import img_dk0_idle3 from '../assets/dk/dk0-idle3.png';
import img_dk0_idle4 from '../assets/dk/dk0-idle4.png';
import img_dk0_ko from '../assets/dk/dk0-ko.png';
import img_dk0_ult from '../assets/dk/dk0-ult.png';
import img_dk0_walk0 from '../assets/dk/dk0-walk0.png';
import img_dk0_walk1 from '../assets/dk/dk0-walk1.png';
import img_dk0_walk2 from '../assets/dk/dk0-walk2.png';
import img_dk0_walk3 from '../assets/dk/dk0-walk3.png';
import img_dk0_walk4 from '../assets/dk/dk0-walk4.png';
import img_dk1_attack from '../assets/dk/dk1-attack.png';
import img_dk1_cast from '../assets/dk/dk1-cast.png';
import img_dk1_ult from '../assets/dk/dk1-ult.png';
import img_dk1_walk0 from '../assets/dk/dk1-walk0.png';
import img_dk2_attack from '../assets/dk/dk2-attack.png';
import img_dk2_cast from '../assets/dk/dk2-cast.png';
import img_dk2_ult from '../assets/dk/dk2-ult.png';
import img_dk2_walk0 from '../assets/dk/dk2-walk0.png';
import img_dkfx0_claw from '../assets/dk/dkfx0-claw.png';
import img_dkfx0_fire from '../assets/dk/dkfx0-fire.png';
import img_dkfx0_head from '../assets/dk/dkfx0-head.png';
import img_dkfx1_claw from '../assets/dk/dkfx1-claw.png';
import img_dkfx1_fire from '../assets/dk/dkfx1-fire.png';
import img_dkfx1_head from '../assets/dk/dkfx1-head.png';
import img_dkfx2_claw from '../assets/dk/dkfx2-claw.png';
import img_dkfx2_fire from '../assets/dk/dkfx2-fire.png';
import img_dkfx2_head from '../assets/dk/dkfx2-head.png';

/** [chave da textura, arquivo embutido] de todos os quadros e efeitos. */
export const DK_FILES: [string, string][] = [
  ['dk0-attack', img_dk0_attack],
  ['dk0-cast', img_dk0_cast],
  ['dk0-dead', img_dk0_dead],
  ['dk0-dead2', img_dk0_dead2],
  ['dk0-hurt', img_dk0_hurt],
  ['dk0-idle0', img_dk0_idle0],
  ['dk0-idle1', img_dk0_idle1],
  ['dk0-idle2', img_dk0_idle2],
  ['dk0-idle3', img_dk0_idle3],
  ['dk0-idle4', img_dk0_idle4],
  ['dk0-ko', img_dk0_ko],
  ['dk0-ult', img_dk0_ult],
  ['dk0-walk0', img_dk0_walk0],
  ['dk0-walk1', img_dk0_walk1],
  ['dk0-walk2', img_dk0_walk2],
  ['dk0-walk3', img_dk0_walk3],
  ['dk0-walk4', img_dk0_walk4],
  ['dk1-attack', img_dk1_attack],
  ['dk1-cast', img_dk1_cast],
  ['dk1-ult', img_dk1_ult],
  ['dk1-walk0', img_dk1_walk0],
  ['dk2-attack', img_dk2_attack],
  ['dk2-cast', img_dk2_cast],
  ['dk2-ult', img_dk2_ult],
  ['dk2-walk0', img_dk2_walk0],
  ['dkfx0-claw', img_dkfx0_claw],
  ['dkfx0-fire', img_dkfx0_fire],
  ['dkfx0-head', img_dkfx0_head],
  ['dkfx1-claw', img_dkfx1_claw],
  ['dkfx1-fire', img_dkfx1_fire],
  ['dkfx1-head', img_dkfx1_head],
  ['dkfx2-claw', img_dkfx2_claw],
  ['dkfx2-fire', img_dkfx2_fire],
  ['dkfx2-head', img_dkfx2_head],
];

export interface DkForm {
  w: number;
  h: number;
  mouth: { x: number; y: number }; // boca na pose de magia (pixels do desenho)
  idle: string[]; // quadros parado (respiração)
  walk: string[]; // quadros de andar
  attack: string; // garrada
  cast: string; // bola de fogo
  ult: string; // cabeça de dragão
  hurt?: string;
  ko?: string;
  dead: string;
  fall?: boolean; // sem pose deitada: cai pra frente
  dead2?: string;
  sway: number; // balanço ao andar (graus), pra formas com 1 quadro só
}

export interface DkFx { key: string; w: number; h: number; ox: number; oy: number }

export const DK_FORMS: DkForm[] = [
  { w: 41, h: 44, mouth: { x: 39, y: 17 }, idle: ['dk0-idle0', 'dk0-idle1', 'dk0-idle2', 'dk0-idle3', 'dk0-idle4'], walk: ['dk0-walk0', 'dk0-walk1', 'dk0-walk2', 'dk0-walk3', 'dk0-walk4'], attack: 'dk0-attack', cast: 'dk0-cast', ult: 'dk0-ult', hurt: 'dk0-hurt', ko: 'dk0-ko', dead2: 'dk0-dead2', dead: 'dk0-dead', sway: 0 },
  { w: 76, h: 66, mouth: { x: 60, y: 18 }, idle: ['dk1-walk0'], walk: ['dk1-walk0'], attack: 'dk1-attack', cast: 'dk1-cast', ult: 'dk1-ult', fall: true, dead: 'dk1-walk0', sway: 3 },
  { w: 79, h: 74, mouth: { x: 78, y: 19 }, idle: ['dk2-walk0'], walk: ['dk2-walk0'], attack: 'dk2-attack', cast: 'dk2-cast', ult: 'dk2-ult', fall: true, dead: 'dk2-walk0', sway: 3 },
];

/** Efeitos das skills de cada estágio (todos viram pra direita). */
export const DK_FX: Record<"claw" | "fire" | "head", DkFx>[] = [
  { claw: { key: 'dkfx0-claw', w: 40, h: 40, ox: 0.58, oy: 0.52 }, fire: { key: 'dkfx0-fire', w: 35, h: 18, ox: 0.77, oy: 0.48 }, head: { key: 'dkfx0-head', w: 89, h: 41, ox: 0.56, oy: 0.56 } },
  { claw: { key: 'dkfx1-claw', w: 26, h: 54, ox: 0.71, oy: 0.53 }, fire: { key: 'dkfx1-fire', w: 49, h: 31, ox: 0.78, oy: 0.53 }, head: { key: 'dkfx1-head', w: 91, h: 50, ox: 0.57, oy: 0.54 } },
  { claw: { key: 'dkfx2-claw', w: 44, h: 68, ox: 0.29, oy: 0.78 }, fire: { key: 'dkfx2-fire', w: 56, h: 48, ox: 0.71, oy: 0.48 }, head: { key: 'dkfx2-head', w: 92, h: 68, ox: 0.47, oy: 0.54 } },
];
