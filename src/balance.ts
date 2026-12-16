// Fórmulas puras (sem Phaser) — usadas pelo jogo e pelo simulador.
import { AWAKENINGS, DRAGON, MonsterDef, PHASE, REWARDS, SKILLS, XP_CURVE } from './config';
import { Talents, talentValue } from './talents';
import { NO_BONUS, StatBonus } from './items';

export function xpToNext(level: number): number {
  return XP_CURVE.base + XP_CURVE.stepAmount * Math.floor((level - 1) / XP_CURVE.stepEvery);
}

export type DragonStats = ReturnType<typeof dragonStats>;

/** `bonus` = runas equipadas + poções ativas (veja items.ts). */
export function dragonStats(level: number, t: Talents, bonus: StatBonus = NO_BONUS) {
  const l = level - 1;
  const speedMult = 1 + talentValue(t, 'wings');
  const attack = Math.round(((DRAGON.baseAttack + DRAGON.attackPerLevel * l) * (1 + talentValue(t, 'claw')) + bonus.attack) * (1 + bonus.damagePct));
  const cd = 1 - Math.min(0.8, bonus.cdr); // recarga das habilidades (máx. −80%)
  const fbLevel = t.fireball || 1;
  return {
    maxHp: DRAGON.baseHp + DRAGON.hpPerLevel * l + talentValue(t, 'scales') + bonus.hp,
    attack,
    defense: talentValue(t, 'armor') + bonus.defense,
    attackInterval: DRAGON.attackInterval / (speedMult * (1 + bonus.attackSpeedPct)),
    walkSpeed: DRAGON.walkSpeed * speedMult * (1 + bonus.moveSpeedPct),
    critChance: talentValue(t, 'critClaw') + bonus.critChance,
    doubleChance: talentValue(t, 'doubleClaw'),

    fireballDamage: Math.round((SKILLS.fireball.base + SKILLS.fireball.attackRatio * attack) * (talentValue(t, 'fireball') || 1)),
    fireballCooldown: SKILLS.fireball.cooldown * (1 - talentValue(t, 'cdr')) * cd,
    fireballRange: SKILLS.fireball.range + talentValue(t, 'range'),
    fireballScale: 1 + SKILLS.fireball.sizePerLevel * (fbLevel - 1),
    burnPct: talentValue(t, 'burn'),

    hasFlameClaw: t.flameClaw > 0,
    flameClawDamage: Math.round(SKILLS.flameClaw.attackRatio * attack * (talentValue(t, 'flameClaw') || 1)),
    flameClawCooldown: SKILLS.flameClaw.cooldown * cd,

    hasUltimate: t.ultimate > 0,
    ultimateDamage: Math.round((SKILLS.ultimate.base + SKILLS.ultimate.attackRatio * attack) * (talentValue(t, 'ultimate') || 1)),
    ultimateCooldown: SKILLS.ultimate.cooldown * cd,
    ultimateRange: SKILLS.ultimate.range,

    xpPerKill: REWARDS.xpPerKill + talentValue(t, 'scholar'),
    goldPerKill: REWARDS.goldPerKill + talentValue(t, 'greed'),
    killHealPct: talentValue(t, 'bloodlust'),
  };
}

/** Dano recebido depois da defesa (estilo LoL). */
export function applyDefense(damage: number, defense: number): number {
  return Math.max(1, Math.round((damage * 100) / (100 + defense)));
}

export function monsterStats(def: MonsterDef, phase: number) {
  const p = phase - 1;
  const hpMul = Math.pow(1 + PHASE.hpGrowth, p);
  const dmgMul = Math.pow(1 + PHASE.damageGrowth, p);
  return {
    maxHp: Math.round(def.baseHp * hpMul),
    attack: Math.max(1, Math.round(def.baseAttack * dmgMul)),
    skillDamage: Math.max(1, Math.round(def.baseSkillDamage * dmgMul)),
  };
}

export function awakeningFor(level: number) {
  let current: (typeof AWAKENINGS)[number] | null = null;
  for (const a of AWAKENINGS) if (level >= a.level) current = a;
  return current;
}
