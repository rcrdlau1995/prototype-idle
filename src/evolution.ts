// =====================================================================
//  EVOLUÇÃO, ESTRELAS, ITENS E PROFICIÊNCIAS
//
//  Estrelas (por monstro): 1–6 ouro → 1–6 platina (verde) → 1–6 suprema (vermelha).
//  Guardadas como um número só, 1..18.
//
//  Evolução (3 formas):
//   1ª → 2ª: 6★ de ouro + 1 Pedra do elemento
//   2ª → final: 6★ de platina + 30 Pedras do elemento + 1 Pedra Mítica
//  Pedra do elemento = 30 fragmentos (caem nas hunts daquele elemento).
// =====================================================================
import { ELEMENTS, Element, OwnedMonster, Species } from './monsters';

// ---------------------------------------------------------------- estrelas
export const STARS_PER_TIER = 6;
export const MAX_STARS = STARS_PER_TIER * 3;

export const STAR_TIERS = [
  { name: 'ouro', color: 0xfacc15, css: '#facc15' },
  { name: 'platina', color: 0x34d399, css: '#34d399' },
  { name: 'suprema', color: 0xef4444, css: '#ef4444' },
] as const;

/** Como desenhar as estrelas: quantas (1–6) e de qual tipo. */
export function starTier(stars: number) {
  const s = Math.max(1, Math.min(MAX_STARS, Math.floor(stars)));
  const tier = Math.floor((s - 1) / STARS_PER_TIER);
  return { tier, count: s - tier * STARS_PER_TIER, ...STAR_TIERS[tier] };
}

export const starString = (stars: number) => '★'.repeat(starTier(stars).count);

/** Texto tipo "6★ platina". */
export function starLabel(stars: number) {
  const t = starTier(stars);
  return `${t.count}★ ${t.name}`;
}

// ---------------------------------------------------------------- itens
export type Items = Record<string, number>;

export const FRAGMENTS_PER_STONE = 30;
export const MYTHIC = 'stone-mythic';
export const fragmentKey = (el: Element) => `frag-${el}`;
export const stoneKey = (el: Element) => `stone-${el}`;

export function itemName(key: string): string {
  if (key === MYTHIC) return 'Pedra Mítica';
  const [kind, el] = key.split('-') as [string, Element];
  const n = ELEMENTS[el]?.name ?? el;
  return kind === 'frag' ? `Fragmento de ${n}` : `Pedra de ${n}`;
}

export const count = (items: Items, key: string) => items[key] ?? 0;

export function addItem(items: Items, key: string, n: number) {
  items[key] = count(items, key) + n;
}

/** Junta 30 fragmentos numa pedra do elemento. */
export function craftStone(items: Items, el: Element): boolean {
  if (count(items, fragmentKey(el)) < FRAGMENTS_PER_STONE) return false;
  items[fragmentKey(el)] -= FRAGMENTS_PER_STONE;
  addItem(items, stoneKey(el), 1);
  return true;
}

// ---------------------------------------------------------------- drops
/** Chance e quantidade de fragmentos por inimigo derrotado, por faixa da hunt (1 = Nv 1–10). */
export const FRAGMENT_DROP = [
  { chance: 0.3, amount: 1 },
  { chance: 0.4, amount: 2 },
  { chance: 0.5, amount: 3 },
];

export function fragmentDrop(tier: number, rng: () => number = Math.random): number {
  const d = FRAGMENT_DROP[tier - 1];
  if (!d) return 0;
  return rng() < d.chance ? d.amount : 0;
}

// ---------------------------------------------------------------- evolução
export const EVO_FORMS = 3; // forma 1 (atual), 2 e final

export interface EvoStep {
  to: number; // forma de destino (1 = 2ª forma, 2 = final)
  minStars: number;
  items: { key: string; n: number }[];
}

export function evoSteps(el: Element): EvoStep[] {
  return [
    { to: 1, minStars: STARS_PER_TIER, items: [{ key: stoneKey(el), n: 1 }] },
    { to: 2, minStars: STARS_PER_TIER * 2, items: [{ key: stoneKey(el), n: 30 }, { key: MYTHIC, n: 1 }] },
  ];
}

export interface EvoCheck {
  step: EvoStep;
  done: boolean; // já passou dessa evolução
  starsOk: boolean;
  items: { key: string; need: number; have: number; ok: boolean }[];
  ready: boolean;
}

export function evoChecks(m: OwnedMonster, sp: Species, items: Items): EvoCheck[] {
  return evoSteps(sp.element).map((step) => {
    const done = m.evo >= step.to;
    const starsOk = m.stars >= step.minStars;
    const its = step.items.map((i) => ({ key: i.key, need: i.n, have: count(items, i.key), ok: count(items, i.key) >= i.n }));
    return { step, done, starsOk, items: its, ready: !done && m.evo === step.to - 1 && starsOk && its.every((i) => i.ok) };
  });
}

// ---------------------------------------------------------------- proficiências
export const PROFICIENCIES: Record<Element, { name: string; desc: string }> = {
  fire: { name: 'Incendiar', desc: 'queimar coisas' },
  water: { name: 'Molhar', desc: 'regar e lavar' },
  plant: { name: 'Plantar', desc: 'cultivar e colher' },
  rock: { name: 'Minerar', desc: 'quebrar pedras e cavar' },
  thunder: { name: 'Energizar', desc: 'carregar máquinas' },
};
