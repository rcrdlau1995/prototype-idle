// =====================================================================
//  BALANCEAMENTO — todos os números do jogo ficam aqui.
//  Mude à vontade e recarregue a página pra testar.
//  (Os números da árvore de talentos ficam em src/talents.ts)
// =====================================================================

// Distâncias: 1 unidade = 6 pixels. A tela tem 960 px = 160 unidades.
// Alcances são medidos de borda a borda entre os quadrados.
export const UNIT_PX = 6;
export const MELEE_RANGE = 8; // unidades: distância do ataque básico
export const MONSTER_WALK_SPEED = 10; // unidades/s

export const DRAGON = {
  name: 'Dragão',
  color: 0x8b2e1f, // marrom avermelhado
  size: 56,
  baseHp: 100,
  baseAttack: 3,
  hpPerLevel: 3,
  attackPerLevel: 1,
  attackInterval: 1.0, // segundos entre ataques básicos
  walkSpeed: 28, // unidades/s
};

// Habilidades do dragão. "ataque" = ataque atual do dragão.
export const SKILLS = {
  // dano = (base + ratio × ataque) × bônus do nível da bola de fogo
  fireball: { base: 5, attackRatio: 1.5, cooldown: 5, range: 50, sizePerLevel: 0.12 },
  // queimadura: 3 tiques, 1 por segundo, cada um tira X% da vida máxima do alvo
  burn: { ticks: 3, tickInterval: 1 },
  // garra flamejante: golpe corpo a corpo. dano = ratio × ataque × bônus do nível
  flameClaw: { attackRatio: 2, cooldown: 8 },
  // ultimate: dano = (base + ratio × ataque) × bônus do nível
  ultimate: { base: 10, attackRatio: 4, cooldown: 20, range: 70 },
  critMultiplier: 2, // crítico = dano em dobro
};

export type MonsterKind = 'slime' | 'skeleton' | 'imp';

export interface MonsterDef {
  kind: MonsterKind;
  name: string;
  color: number;
  skillName: string;
  skillRange: number; // unidades
  baseHp: number;
  baseAttack: number;
  baseSkillDamage: number;
  attackInterval: number;
  skillCooldown: number;
}

export const MONSTERS: Record<MonsterKind, MonsterDef> = {
  slime: {
    kind: 'slime',
    name: 'Slime',
    color: 0x9be36b, // verde claro
    skillName: 'Gosma',
    skillRange: 60,
    baseHp: 10,
    baseAttack: 1,
    baseSkillDamage: 3,
    attackInterval: 1.2,
    skillCooldown: 6,
  },
  skeleton: {
    kind: 'skeleton',
    name: 'Esqueleto',
    color: 0xa9a9a9, // cinza
    skillName: 'Osso',
    skillRange: 40,
    baseHp: 10,
    baseAttack: 1,
    baseSkillDamage: 3,
    attackInterval: 1.2,
    skillCooldown: 5,
  },
  imp: {
    kind: 'imp',
    name: 'Diabinho',
    color: 0xff6ec7, // rosa
    skillName: 'Tridente de fogo',
    skillRange: 40,
    baseHp: 10,
    baseAttack: 1,
    baseSkillDamage: 3,
    attackInterval: 1.2,
    skillCooldown: 5,
  },
};

export const SLIME_GOO = {
  slowPercent: 0.25, // 25% mais lento (movimento e ataque)
  duration: 3, // segundos
};

export const BOSS = {
  hpMul: 5, // chefe tem 5x a vida
  damageMul: 2, // e 2x o dano
  sizeMul: 1.6,
  rewardMul: 5, // e dá 5x XP e ouro
};

// Intervalo mínimo entre duas habilidades do mesmo lutador (dragão ou monstro)
export const SKILL_GAP = 0.5;

// Especial do chefe: só depois de 5 s encostado no dragão, depois entra em recarga
export const BOSS_SPECIAL = {
  startAfter: 5, // segundos de luta corpo a corpo
  cooldown: 12,
  slime: { damageMul: 2, selfCostPct: 0.05 }, // Explosão de geleca: custa 5% da vida máx. do chefe
  imp: { damageMul: 1.5, burnPct: 0.03, ticks: 3 }, // Pilar de fogo rosa: queima 3% da vida do dragão por tique
  skeleton: { bones: 5, damageMul: 0.6 }, // Chuva de ossos: 5 ossos caem do céu
};

// Chefe dourado: 3% de chance, mais forte que o chefe normal e com mais recompensa
export const GOLDEN_BOSS = {
  chance: 0.03,
  statMul: 1.3, // +30% vida e dano em cima do chefe
  rewardMul: 2, // 2x a recompensa do chefe
};

export const GOLDEN = {
  chance: 0.05, // 5% dos monstros normais
  rewardMul: 5, // dá 5x XP e ouro
  color: 0xffd23f,
};

export const PHASE = {
  monstersPerPhase: 10, // o 10º é o chefe
  hpGrowth: 0.12, // +12% de vida dos monstros por fase (composto)
  damageGrowth: 0.08, // +8% de dano dos monstros por fase (composto)
  healOnNewPhase: 0.15, // dragão recupera 15% da vida máxima ao mudar de fase
  biomeChangeEvery: 5, // troca o cenário a cada 5 fases completas
};

export const REVIVE = {
  costPerPhase: 10, // renascer custa 10 × fase em ouro
  autoReturnSeconds: 4, // sem escolha, tenta o mesmo estágio de novo
};

export const REWARDS = {
  xpPerKill: 1,
  goldPerKill: 1,
};

export const XP_CURVE = {
  base: 30, // níveis 1–10 pedem 30 de XP
  stepEvery: 10, // a cada 10 níveis…
  stepAmount: 20, // …a barra aumenta 20 (30, 50, 70…)
};

export const AWAKENINGS = [
  { level: 20, scale: 1.25, aura: false, label: '1º Despertar!' },
  { level: 45, scale: 1.55, aura: true, label: '2º Despertar!' },
];

// =====================================================================
//  ITENS, DROPS, RUNAS E LOJA
// =====================================================================
export const INVENTORY = {
  bagSize: 30, // "Dropados"
  storageSize: 30, // "Armazém"
  maxStack: 999,
  quickSlots: 3, // atalhos de consumíveis
};

export const DROPS = {
  chance: 0.1, // 10% dos monstros dropam um item
  bossRuneChance: 1, // chefe sempre dropa 1 runa
  runeMin: 1, // runa branca: atributo de 1…
  runeMax: 10, // …a 10
};

// Raridades de runa: faixa do atributo sorteado, cor e preço de venda
export type Rarity = 'white' | 'green' | 'blue';
export const RARITY_ORDER: Rarity[] = ['white', 'green', 'blue'];
export const RARITIES: Record<Rarity, { name: string; min: number; max: number; color: number; css: string; sell: number }> = {
  white: { name: 'branca', min: 1, max: 10, color: 0xf4f4f6, css: '#f4f4f6', sell: 12 },
  green: { name: 'verde', min: 8, max: 18, color: 0x4ade80, css: '#4ade80', sell: 40 },
  blue: { name: 'azul', min: 16, max: 30, color: 0x60a5fa, css: '#60a5fa', sell: 120 },
};

// Quanto cada ponto de runa vale
export const RUNE_BONUS = {
  attackPerPoint: 1, // Runa 1: +N de ataque
  moveAndAttackSpeedPctPerPoint: 1, // Runa 2: +N% de velocidade de movimento e de ataque
  defensePerPoint: 1, // Runa 3: +N de defesa
  critPctPerPoint: 1, // Runa 4: +N% de crítico…
  cdrPctPerPoint: 0.5, // …e −N/2 % de recarga das habilidades
  hpPerPoint: 5, // Runa 5: +N×5 de vida máxima
};

// Efeitos dos consumíveis
export const CONSUMABLES = {
  slimeGoo: { healPct: 0.15 }, // gosma de slime: cura 15% da vida
  potionRed: { healPct: 0.3 },
  potionFury: { damagePct: 0.1, duration: 30 }, // +10% de dano por 30 s
  potionSpeed: { moveSpeedPct: 0.1, cdrPct: 0.1, duration: 30 }, // +10% movimento e −10% recarga por 30 s
};

// Quando o atalho está em "auto"
export const AUTO_USE = {
  healBelowPct: 0.5, // cura sozinho abaixo de 50% da vida
  checkEvery: 0.25, // segundos
};

// Preços: compra (loja) e venda (cada item)
export const SHOP = {
  buy: { potionRed: 20, potionFury: 40, potionSpeed: 40 },
  sell: { slimeGoo: 2, bone: 3, skull: 8, impHorn: 6, impTail: 6, potionRed: 8, potionFury: 16, potionSpeed: 16, rune: 12 },
};

// =====================================================================
//  MUNDO 1: ESTÁGIOS E DIFICULDADES
//  Cada estágio = 10 monstros (o 10º é o chefe), que se repetem sem parar.
//  "power" = força dos monstros, na mesma escala das antigas "fases"
//  (vida +12% e dano +8% por ponto). Calibrado com tools/sim.ts.
// =====================================================================
export const DIFFICULTIES = [
  // chances de cada raridade da runa do chefe (pesos)
  { id: 1, name: 'Fácil', stars: 1, rewardMul: 1, rarity: { white: 100 } as Partial<Record<Rarity, number>> },
  { id: 2, name: 'Normal', stars: 2, rewardMul: 2.5, rarity: { green: 90, white: 10 } as Partial<Record<Rarity, number>> },
  { id: 3, name: 'Difícil', stars: 3, rewardMul: 5, rarity: { green: 50, blue: 25, white: 25 } as Partial<Record<Rarity, number>> },
];

export interface StageDef {
  id: string; // "1-1"
  name: string;
  biome: 'forest' | 'stone' | 'desert' | 'ice' | 'volcano';
  rune: 1 | 2 | 3 | 4 | 5; // a única runa que o chefe dropa aqui
  power: [number, number, number]; // força dos monstros: fácil, normal, difícil
  recLevel: [number, number, number]; // nível recomendado do dragão
  rewardMul: number; // XP e ouro
}

export const STAGE_DEFS: StageDef[] = [
  { id: '1-1', name: 'Floresta', biome: 'forest', rune: 1, power: [1, 13, 21], recLevel: [1, 10, 20], rewardMul: 1 },
  { id: '1-2', name: 'Pedreira', biome: 'stone', rune: 2, power: [3, 15, 22.5], recLevel: [3, 14, 26], rewardMul: 1.5 },
  { id: '1-3', name: 'Deserto', biome: 'desert', rune: 3, power: [5, 16.5, 24], recLevel: [6, 18, 32], rewardMul: 2 },
  { id: '1-4', name: 'Gelo', biome: 'ice', rune: 4, power: [7, 18, 26], recLevel: [9, 22, 38], rewardMul: 2.5 },
  { id: '1-5', name: 'Vulcão', biome: 'volcano', rune: 5, power: [9, 19.5, 29], recLevel: [12, 26, 44], rewardMul: 3 },
];
