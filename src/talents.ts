// =====================================================================
//  ÁRVORE DE TALENTOS
//  Cada talento vai do nível 1 ao 5. Ao cumprir o requisito, ele é
//  liberado já no nível 1 (de graça). Subir de nível custa UPGRADE_COST.
// =====================================================================

export type Branch = 'skills' | 'attack' | 'economy' | 'status';

export type TalentId =
  | 'fireball' | 'burn' | 'range' | 'cdr' | 'ultimate'
  | 'claw' | 'flameClaw' | 'doubleClaw' | 'critClaw'
  | 'scales' | 'armor' | 'wings' | 'bloodlust'
  | 'scholar' | 'greed' | 'chest';

export const MAX_TALENT_LEVEL = 5;
export const UPGRADE_COST = [5, 10, 25, 50]; // nível 1→2, 2→3, 3→4, 4→5

export const BRANCH_INFO: Record<Branch, { name: string; color: number }> = {
  skills: { name: 'HABILIDADES', color: 0xf97316 },
  attack: { name: 'ATAQUE BÁSICO', color: 0xef4444 },
  economy: { name: 'XP E OURO', color: 0xfacc15 },
  status: { name: 'STATUS', color: 0x60a5fa },
};

export interface TalentDef {
  id: TalentId;
  name: string;
  branch: Branch;
  x: number; // posição na tela de talentos
  y: number;
  big?: boolean;
  startUnlocked?: boolean;
  requires?: { id: TalentId; level: number };
  requiresDragonLevel?: number;
  active?: boolean; // habilidade equipável (as outras são passivas)
  values: number[]; // valor no nível 1..5
  describe: (v: number) => string;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

export const TALENTS: TalentDef[] = [
  // ---------------- Habilidades ----------------
  {
    id: 'fireball', name: 'Bola de fogo', branch: 'skills', x: 480, y: 200, startUnlocked: true, active: true,
    values: [1, 1.15, 1.3, 1.45, 1.6],
    describe: (v) => `Dano ×${v.toFixed(2)} e bola maior`,
  },
  {
    id: 'burn', name: 'Queimadura', branch: 'skills', x: 345, y: 112, requires: { id: 'fireball', level: 3 },
    values: [0.03, 0.04, 0.05, 0.06, 0.07],
    describe: (v) => `Queima ${pct(v)} da vida do alvo por s, 3 s`,
  },
  {
    id: 'range', name: 'Distância', branch: 'skills', x: 435, y: 112, requires: { id: 'fireball', level: 3 },
    values: [3, 6, 9, 12, 15],
    describe: (v) => `+${v} de alcance na bola de fogo`,
  },
  {
    id: 'cdr', name: 'Recarga rápida', branch: 'skills', x: 525, y: 112, requires: { id: 'fireball', level: 3 },
    values: [0.04, 0.08, 0.12, 0.16, 0.2],
    describe: (v) => `-${pct(v)} na recarga da bola de fogo`,
  },
  {
    id: 'ultimate', name: 'Fogo do Dragão', branch: 'skills', x: 615, y: 112, big: true, active: true,
    requires: { id: 'fireball', level: 5 },
    values: [1, 1.25, 1.5, 1.75, 2],
    describe: (v) => `ULTIMATE: cabeça de dragão de fogo. Dano ×${v.toFixed(2)}`,
  },
  // ---------------- Ataque básico ----------------
  {
    id: 'claw', name: 'Garra', branch: 'attack', x: 590, y: 282, startUnlocked: true,
    values: [0.1, 0.2, 0.3, 0.4, 0.5],
    describe: (v) => `+${pct(v)} de ataque`,
  },
  {
    id: 'flameClaw', name: 'Garra flamejante', branch: 'attack', x: 700, y: 200, active: true,
    requires: { id: 'claw', level: 3 },
    values: [1, 1.2, 1.4, 1.6, 1.8],
    describe: (v) => `Golpe de fogo (recarga 8 s). Dano ×${v.toFixed(1)}`,
  },
  {
    id: 'doubleClaw', name: 'Garra dupla', branch: 'attack', x: 700, y: 282, requires: { id: 'claw', level: 3 },
    values: [0.03, 0.06, 0.09, 0.12, 0.15],
    describe: (v) => `${pct(v)} de chance de atacar 2 vezes`,
  },
  {
    id: 'critClaw', name: 'Garra crítica', branch: 'attack', x: 700, y: 364, requires: { id: 'claw', level: 5 },
    values: [0.03, 0.06, 0.09, 0.12, 0.15],
    describe: (v) => `${pct(v)} de chance de crítico (dano x2)`,
  },
  // ---------------- Status ----------------
  {
    id: 'scales', name: 'Escama', branch: 'status', x: 370, y: 282, startUnlocked: true,
    values: [10, 20, 40, 70, 100],
    describe: (v) => `+${v} de vida`,
  },
  {
    id: 'armor', name: 'Couraça', branch: 'status', x: 260, y: 200, requires: { id: 'scales', level: 2 },
    values: [5, 10, 15, 20, 25],
    describe: (v) => `+${v} de defesa (-${pct(1 - 100 / (100 + v))} de dano)`,
  },
  {
    id: 'wings', name: 'Asas', branch: 'status', x: 260, y: 364, requires: { id: 'scales', level: 2 },
    requiresDragonLevel: 10,
    values: [0.1, 0.2, 0.3, 0.4, 0.5],
    describe: (v) => `+${pct(v)} de velocidade (andar e atacar)`,
  },
  {
    id: 'bloodlust', name: 'Sede de sangue', branch: 'status', x: 150, y: 364, requires: { id: 'wings', level: 3 },
    values: [0.01, 0.02, 0.03, 0.04, 0.05],
    describe: (v) => `Cura ${pct(v)} da vida máxima ao matar`,
  },
  // ---------------- XP e ouro ----------------
  {
    id: 'scholar', name: 'Estudioso', branch: 'economy', x: 480, y: 352, startUnlocked: true,
    values: [1, 2, 3, 4, 5],
    describe: (v) => `+${v} de XP por monstro`,
  },
  {
    id: 'greed', name: 'Ganância', branch: 'economy', x: 480, y: 418, requires: { id: 'scholar', level: 3 },
    values: [1, 2, 3, 4, 5],
    describe: (v) => `+${v} de ouro por monstro`,
  },
  {
    id: 'chest', name: 'Baú', branch: 'economy', x: 480, y: 484, requires: { id: 'greed', level: 5 },
    values: [0.05, 0.1, 0.15, 0.2, 0.35],
    describe: (v) => `${pct(v)} de chance de baú (em breve)`,
  },
];

export const TALENT_BY_ID = Object.fromEntries(TALENTS.map((t) => [t.id, t])) as Record<TalentId, TalentDef>;

export type Talents = Record<TalentId, number>;

export function defaultTalents(): Talents {
  const t = {} as Talents;
  for (const d of TALENTS) t[d.id] = d.startUnlocked ? 1 : 0;
  return t;
}

/** Valor do talento no nível atual (0 se não liberado). */
export function talentValue(t: Talents, id: TalentId): number {
  const lvl = t[id] ?? 0;
  return lvl > 0 ? TALENT_BY_ID[id].values[lvl - 1] : 0;
}

export function requirementsMet(t: Talents, id: TalentId, dragonLevel: number): boolean {
  const d = TALENT_BY_ID[id];
  if (d.requires && (t[d.requires.id] ?? 0) < d.requires.level) return false;
  if (d.requiresDragonLevel && dragonLevel < d.requiresDragonLevel) return false;
  return true;
}

/** Libera (nível 1) todo talento cujo requisito foi cumprido. Retorna os novos. */
export function refreshUnlocks(t: Talents, dragonLevel: number): TalentId[] {
  const unlocked: TalentId[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const d of TALENTS) {
      if ((t[d.id] ?? 0) === 0 && requirementsMet(t, d.id, dragonLevel)) {
        t[d.id] = 1;
        unlocked.push(d.id);
        changed = true;
      }
    }
  }
  return unlocked;
}

export function upgradeCost(level: number): number | null {
  if (level < 1 || level >= MAX_TALENT_LEVEL) return null;
  return UPGRADE_COST[level - 1];
}
