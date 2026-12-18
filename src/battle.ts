// =====================================================================
//  REGRAS DA LUTA DO FARM (lógica pura, sem Phaser — dá pra testar).
//  Time de até 3 monstros contra ondas de monstros selvagens (as ondas de cada hunt ficam em src/hunts.ts).
//  Cada monstro age sozinho no ritmo da sua velocidade:
//   - Habilidade 1: golpe normal (toda ação)
//   - Habilidade 2: golpe forte (ou cura), com recarga
//   - Ultimate: acerta todos os inimigos quando a energia enche
// =====================================================================
import { BaseStats, Element, Species, elementMultiplier, statsAt } from './monsters';

export const BATTLE = {
  teamSize: 3,
  wavesPerHunt: 10, // a última onda é o chefe; depois a hunt recomeça
  // ritmo: intervalo entre ações = base × 10 / (velocidade + 2), em segundos
  actionBase: 1.3,
  skill1Mul: 1.0,
  skill2Mul: 1.7,
  skill2Cooldown: 6, // segundos
  ultMul: 2.2, // em cada inimigo
  healMul: 2.2, // cura = ataque × isto
  energyPerAction: 20,
  energyWhenHit: 8,
  energyMax: 100,
  defenseK: 30, // dano × K / (K + defesa)
  // selvagens
  wildStatMul: 0.7,
  bossHpMul: 2.0,
  bossAtkMul: 1.15,
  bossScale: 1.35,
  // recompensas
  xpPerKill: (level: number) => 6 + level * 2,
  goldPerKill: (level: number) => 2 + level,
  bossRewardMul: 5,
};

/** Segundos entre duas ações de um monstro. */
export function actionInterval(speed: number): number {
  return (BATTLE.actionBase * 10) / (speed + 2);
}

/** Dano de um golpe, já com defesa e elemento (mínimo 1). */
export function damage(attack: number, mul: number, defense: number, atkEl: Element, defEl: Element): number {
  const raw = attack * mul * (BATTLE.defenseK / (BATTLE.defenseK + defense)) * elementMultiplier(atkEl, defEl);
  return Math.max(1, Math.round(raw));
}

export interface WildSpec {
  species: Species;
  level: number;
  boss: boolean;
  stats: BaseStats;
}

/** Status de um selvagem (mais fraco que um monstro do jogador do mesmo nível; chefe é mais forte). */
export function wildStats(sp: Species, level: number, boss: boolean, mul = 1): BaseStats {
  const s = statsAt(sp, level);
  const k = BATTLE.wildStatMul * mul;
  return {
    hp: Math.round(s.hp * k * (boss ? BATTLE.bossHpMul : 1)),
    attack: Math.round(s.attack * k * (boss ? BATTLE.bossAtkMul : 1)),
    defense: Math.round(s.defense * k),
    speed: s.speed,
  };
}
