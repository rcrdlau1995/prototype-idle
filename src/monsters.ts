// =====================================================================
//  MONSTROS COLECIONÁVEIS — espécies, elementos, status e habilidades.
//  Arte em src/assets/monsters/<id>-full.png e <id>-face.png
//  (geradas por tools/monsters/process.mjs a partir das artes originais).
//  Os status são usados nas lutas do farm (src/battle.ts).
// =====================================================================

export type Element = 'fire' | 'water' | 'plant' | 'thunder' | 'rock';

export const ELEMENTS: Record<Element, { name: string; color: number; css: string; icon: string }> = {
  fire: { name: 'Fogo', color: 0xf97316, css: '#f97316', icon: 'el-fire' },
  water: { name: 'Água', color: 0x38bdf8, css: '#38bdf8', icon: 'el-water' },
  plant: { name: 'Planta', color: 0x4ade80, css: '#4ade80', icon: 'el-plant' },
  thunder: { name: 'Raio', color: 0xfacc15, css: '#facc15', icon: 'el-thunder' },
  rock: { name: 'Pedra', color: 0xa8a29e, css: '#a8a29e', icon: 'el-rock' },
};

export const ELEMENT_ORDER: Element[] = ['fire', 'water', 'plant', 'thunder', 'rock'];

/**
 * Ciclo de vantagem: cada elemento é forte contra o próximo.
 * Fogo > Planta > Pedra > Raio > Água > Fogo
 */
export const BEATS: Record<Element, Element> = {
  fire: 'plant',
  plant: 'rock',
  rock: 'thunder',
  thunder: 'water',
  water: 'fire',
};
export const ADVANTAGE_MUL = 1.25; // dano a favor
export const DISADVANTAGE_MUL = 0.8; // dano contra

/** Multiplicador de dano de um elemento atacando outro. */
export function elementMultiplier(attacker: Element, defender: Element): number {
  if (BEATS[attacker] === defender) return ADVANTAGE_MUL;
  if (BEATS[defender] === attacker) return DISADVANTAGE_MUL;
  return 1;
}

export interface Skill {
  name: string;
  desc: string;
  heal?: boolean; // cura o aliado com menos vida em vez de atacar
}

export interface BaseStats {
  hp: number;
  attack: number;
  defense: number;
  speed: number;
}

export interface Species {
  id: string;
  name: string;
  element: Element;
  stars: number; // raridade (1–5)
  base: BaseStats;
  skills: [Skill, Skill]; // no máximo 2 habilidades
  ultimate: Skill; // e 1 ultimate
  facesLeft?: boolean; // a arte olha pra esquerda (na jornada é espelhada pra olhar pro inimigo)
}

export const SPECIES: Species[] = [
  {
    id: 'bode-chamas', facesLeft: true, name: 'Bode das Chamas', element: 'fire', stars: 3,
    base: { hp: 110, attack: 14, defense: 8, speed: 10 },
    skills: [
      { name: 'Chifrada em Brasa', desc: 'Investe com os chifres em chamas.' },
      { name: 'Coice Fumegante', desc: 'Coice que deixa o alvo queimando.' },
    ],
    ultimate: { name: 'Estouro Flamejante', desc: 'Dispara em chamas e atropela todos à frente.' },
  },
  {
    id: 'caramujo-gosma', name: 'Caramujo de Gosma', element: 'water', stars: 3,
    base: { hp: 130, attack: 9, defense: 14, speed: 6 },
    skills: [
      { name: 'Pazada', desc: 'Acerta o inimigo com a pá.' },
      { name: 'Rastro de Gosma', desc: 'Deixa uma gosma que deixa o alvo lento.' },
    ],
    ultimate: { name: 'Casco Blindado', desc: 'Se esconde na concha e reflete o dano.' },
  },
  {
    id: 'panda-bambu', name: 'Panda de Bambu', element: 'plant', stars: 3,
    base: { hp: 140, attack: 11, defense: 12, speed: 7 },
    skills: [
      { name: 'Bambuzada', desc: 'Golpe pesado com um bambu.' },
      { name: 'Lanche Verde', desc: 'Mastiga folhas e cura o aliado mais ferido.', heal: true },
    ],
    ultimate: { name: 'Floresta de Bambu', desc: 'Bambus brotam do chão e prendem os inimigos.' },
  },
  {
    id: 'tigre-eletrico', facesLeft: true, name: 'Tigre Elétrico', element: 'thunder', stars: 3,
    base: { hp: 100, attack: 15, defense: 7, speed: 13 },
    skills: [
      { name: 'Garra Faísca', desc: 'Arranhão rápido e carregado.' },
      { name: 'Rugido Estático', desc: 'Rugido que pode paralisar o alvo.' },
    ],
    ultimate: { name: 'Tempestade Listrada', desc: 'Raios caem sobre todos os inimigos.' },
  },
  {
    id: 'macaco-lutador', name: 'Macaco Lutador', element: 'rock', stars: 3,
    base: { hp: 120, attack: 13, defense: 11, speed: 9 },
    skills: [
      { name: 'Soco de Pedra', desc: 'Soco com a luva de rocha.' },
      { name: 'Guarda de Granito', desc: 'Ergue os punhos e aumenta a defesa.' },
    ],
    ultimate: { name: 'Avalanche de Socos', desc: 'Uma sequência de socos que tremem o chão.' },
  },
  {
    id: 'caranguejo-coral', name: 'Caranguejo de Coral', element: 'water', stars: 3,
    base: { hp: 115, attack: 14, defense: 13, speed: 8 },
    skills: [
      { name: 'Pinça Dupla', desc: 'Belisca duas vezes seguidas.' },
      { name: 'Espinhos de Coral', desc: 'Quem bate nele leva dano de volta.' },
    ],
    ultimate: { name: 'Maré de Coral', desc: 'Uma onda com pedaços de coral varre a tela.' },
  },
  {
    id: 'pedra-misteriosa', name: 'Pedra Misteriosa', element: 'rock', stars: 3,
    base: { hp: 160, attack: 10, defense: 18, speed: 5 },
    skills: [
      { name: 'Rolada', desc: 'Rola por cima do inimigo.' },
      { name: 'Olhar Sombrio', desc: 'Os olhos brilham e assustam o alvo.' },
    ],
    ultimate: { name: 'Chuva de Rochas', desc: 'Pedaços de rocha giram e caem sobre todos.' },
  },
  {
    // nome provisório: a arte veio sem o nome
    id: 'flor-planta', name: 'Fada Flor', element: 'plant', stars: 3,
    base: { hp: 95, attack: 12, defense: 8, speed: 12 },
    skills: [
      { name: 'Pétala Cortante', desc: 'Atira pétalas afiadas.' },
      { name: 'Pólen Calmante', desc: 'Cura o aliado mais ferido.', heal: true },
    ],
    ultimate: { name: 'Jardim Florido', desc: 'Flores brotam e curam enquanto ferem os inimigos.' },
  },
  {
    id: 'cachorrinho-eletrico', name: 'Cachorrinho Elétrico', element: 'thunder', stars: 3,
    base: { hp: 105, attack: 13, defense: 9, speed: 14 },
    skills: [
      { name: 'Mordida Elétrica', desc: 'Mordida que dá choque.' },
      { name: 'Latido Trovão', desc: 'Latido que atordoa por um instante.' },
    ],
    ultimate: { name: 'Corrida Relâmpago', desc: 'Corre em zigue-zague acertando todos.' },
  },
  {
    id: 'lagarto-escapamento', facesLeft: true, name: 'Lagarto de Escapamento', element: 'fire', stars: 3,
    base: { hp: 105, attack: 16, defense: 9, speed: 11 },
    skills: [
      { name: 'Lufada de Fumaça', desc: 'Solta fumaça quente que cega o alvo.' },
      { name: 'Escapamento Turbo', desc: 'Acelera e ataca mais rápido por um tempo.' },
    ],
    ultimate: { name: 'Explosão do Motor', desc: 'Chamas saem de todas as patas de uma vez.' },
  },
];

export const speciesById = (id: string): Species | undefined => SPECIES.find((s) => s.id === id);

/** Os iniciais que o Doutor oferece: um por elemento. */
export const STARTERS: Record<Element, string> = {
  fire: 'bode-chamas',
  water: 'caramujo-gosma',
  plant: 'panda-bambu',
  thunder: 'tigre-eletrico',
  rock: 'macaco-lutador',
};

/** Um monstro que o jogador tem. */
export interface OwnedMonster {
  uid: string;
  species: string;
  level: number;
  xp: number; // XP dentro do nível atual
  stars: number; // 1..18: 1–6 ouro, 7–12 platina, 13–18 suprema (src/evolution.ts)
  evo: number; // forma: 0 = 1ª, 1 = 2ª, 2 = final
}

/** XP pra passar do nível atual pro próximo. */
export function xpToNext(level: number): number {
  return 30 + (level - 1) * 15;
}

/** Soma XP e sobe de nível quantas vezes der. Devolve quantos níveis subiu. */
export function gainXp(m: OwnedMonster, amount: number): number {
  m.xp += amount;
  let ups = 0;
  while (m.xp >= xpToNext(m.level)) {
    m.xp -= xpToNext(m.level);
    m.level++;
    ups++;
  }
  return ups;
}

/** Status no nível atual (simplificado: +6% por nível). */
export function statsAt(s: Species, level: number): BaseStats {
  const m = 1 + (level - 1) * 0.06;
  return {
    hp: Math.round(s.base.hp * m),
    attack: Math.round(s.base.attack * m),
    defense: Math.round(s.base.defense * m),
    speed: s.base.speed,
  };
}

export const faceKey = (id: string) => `mon-${id}-face`;
export const fullKey = (id: string) => `mon-${id}-full`;

// URLs das imagens (o Vite troca pelo caminho certo no build)
const files = import.meta.glob('./assets/monsters/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** [chave da textura, url] de todas as imagens de monstros. */
export const MONSTER_FILES: [string, string][] = SPECIES.flatMap((s) => [
  [faceKey(s.id), files[`./assets/monsters/${s.id}-face.png`]] as [string, string],
  [fullKey(s.id), files[`./assets/monsters/${s.id}-full.png`]] as [string, string],
]).filter(([, url]) => !!url);
