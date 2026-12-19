// =====================================================================
//  HUNTS — lugares de farm. Cada hunt tem 10 lutas (a 10ª é o chefe) e
//  recomeça sem parar até o jogador trocar de hunt ou sair.
//  - Tutorial: obrigatório e fácil (o inicial luta sozinho). Vencendo a
//    luta 5 e a luta 10, ganha um monstro novo de outro elemento cada vez.
//  - Hunts de elemento: só monstros daquele elemento, por faixa de nível.
//    Nv 1–10 libera com o tutorial; as faixas seguintes, vencendo a anterior.
// =====================================================================
import { BATTLE, WildSpec, wildStats } from './battle';
import { FRAGMENT_DROP, fragmentKey } from './evolution';
import { BEATS, ELEMENTS, ELEMENT_ORDER, Element, SPECIES, STARTERS, Species, speciesById } from './monsters';

export interface Hunt {
  id: string;
  name: string;
  element: Element | null; // null = tutorial (mistura)
  min: number;
  max: number;
  tier: number; // 0 = tutorial
}

export const TIERS: [number, number][] = [
  [1, 10],
  [11, 20],
  [21, 30],
];

export const TUTORIAL: Hunt = { id: 'tutorial', name: 'Tutorial · Primeira hunt', element: null, min: 1, max: 4, tier: 0 };

export const HUNTS: Hunt[] = [
  TUTORIAL,
  ...TIERS.flatMap(([min, max], t) =>
    ELEMENT_ORDER.map((el) => ({ id: `${el}-${t + 1}`, name: `Hunt de ${ELEMENTS[el].name}`, element: el, min, max, tier: t + 1 })),
  ),
];

export const huntById = (id: string) => HUNTS.find((h) => h.id === id);

/** Lutas que dão monstro no tutorial. */
export const TUTORIAL_GIFT_WAVES = [5, 10];
const TUTORIAL_STAT_MUL = 0.6; // selvagens do tutorial são mais fracos

/** Cenário de cada hunt. */
export const BIOME_OF: Record<Element, string> = {
  plant: 'forest',
  rock: 'stone',
  thunder: 'desert',
  water: 'ice',
  fire: 'volcano',
};
export const huntBiome = (h: Hunt) => (h.element ? BIOME_OF[h.element] : 'forest');

export interface HuntProgress {
  tutorialDone: boolean;
  cleared: string[]; // hunts já vencidas até a luta 10 pelo menos uma vez
}

export type HuntState = 'open' | 'locked' | 'done';

/** Se a hunt pode ser jogada e, se não, por quê. */
export function huntState(h: Hunt, p: HuntProgress): { state: HuntState; reason: string } {
  if (h.tier === 0) return p.tutorialDone ? { state: 'done', reason: 'Tutorial concluído' } : { state: 'open', reason: '' };
  if (!p.tutorialDone) return { state: 'locked', reason: 'Conclua o tutorial pra liberar' };
  if (h.tier === 1) return { state: 'open', reason: '' };
  const prev = `${h.element}-${h.tier - 1}`;
  if (p.cleared.includes(prev)) return { state: 'open', reason: '' };
  const [a, b] = TIERS[h.tier - 2];
  return { state: 'locked', reason: `Vença a hunt de ${ELEMENTS[h.element!].name} Nv ${a}–${b}` };
}

/**
 * Espécies que aparecem na hunt. No tutorial: as dos outros iniciais,
 * menos o elemento que tem vantagem contra o seu (pra ficar fácil sozinho).
 */
export function huntSpecies(h: Hunt, starterEl: Element | null): Species[] {
  if (h.element) return SPECIES.filter((s) => s.element === h.element);
  return ELEMENT_ORDER.filter((el) => el !== starterEl && BEATS[el] !== starterEl)
    .map((el) => speciesById(STARTERS[el]))
    .filter((s): s is Species => !!s);
}

/** Nível dos selvagens numa luta: sobe do mínimo ao máximo ao longo das 10 lutas. */
export function waveLevel(h: Hunt, wave: number): number {
  if (h.tier === 0) return 1 + Math.floor((wave - 1) / 3);
  return h.min + Math.round(((wave - 1) * (h.max - h.min)) / (BATTLE.wavesPerHunt - 1));
}

/** Quantos selvagens numa luta normal. */
export function waveCount(h: Hunt, wave: number, rng: () => number): number {
  if (h.tier === 0) return wave >= 7 ? 2 : 1;
  if (wave <= 3) return wave === 1 ? 1 : 2;
  return rng() < 0.5 ? 2 : 3;
}

/** Monta uma luta da hunt. A 10ª é um chefe sozinho. */
export function makeHuntWave(h: Hunt, wave: number, starterEl: Element | null, rng: () => number = Math.random): WildSpec[] {
  const pool = huntSpecies(h, starterEl);
  const boss = wave >= BATTLE.wavesPerHunt;
  const level = waveLevel(h, wave);
  const mul = h.tier === 0 ? TUTORIAL_STAT_MUL : 1;
  const count = boss ? 1 : waveCount(h, wave, rng);
  const out: WildSpec[] = [];
  for (let i = 0; i < count; i++) {
    const sp = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    out.push({ species: sp, level, boss, stats: wildStats(sp, level, boss, mul) });
  }
  return out;
}

/** Monstro de presente: uma espécie de elemento que o jogador ainda não tem. */
export function pickGift(ownedSpecies: string[], rng: () => number = Math.random): Species | null {
  const ownedEls = new Set(ownedSpecies.map((id) => speciesById(id)?.element));
  let pool = SPECIES.filter((s) => !ownedEls.has(s.element));
  if (!pool.length) pool = SPECIES.filter((s) => !ownedSpecies.includes(s.id));
  if (!pool.length) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/** Drops de exemplo (ainda fictícios) que aparecem na tela de hunts. */
export interface DropInfo {
  name: string;
  color: number;
  chance: string;
  icon?: string; // textura do item
  real?: boolean; // já cai de verdade (o resto é exemplo)
}

export function huntDrops(h: Hunt): DropInfo[] {
  if (h.tier === 0) {
    return [
      { name: 'Ouro', color: 0xfacc15, chance: 'sempre', icon: 'coin', real: true },
      { name: 'Monstro novo (luta 5)', color: 0x4ade80, chance: '100%', real: true },
      { name: 'Monstro novo (luta 10)', color: 0x4ade80, chance: '100%', real: true },
    ];
  }
  const el = ELEMENTS[h.element!];
  return [
    { name: 'Ouro', color: 0xfacc15, chance: 'sempre', icon: 'coin', real: true },
    {
      name: `Fragmento de ${el.name}`, color: el.color, icon: fragmentKey(h.element!), real: true,
      chance: `${Math.round(FRAGMENT_DROP[h.tier - 1].chance * 100)}% ×${FRAGMENT_DROP[h.tier - 1].amount}`,
    },
    { name: `Runa de ${el.name} ${'★'.repeat(h.tier)}`, color: 0xa78bfa, chance: 'rara' },
    { name: 'Pedra de evolução', color: 0x38bdf8, chance: h.tier >= 2 ? 'rara' : 'muito rara' },
    { name: 'Gema', color: 0xf472b6, chance: 'chefe' },
  ];
}
