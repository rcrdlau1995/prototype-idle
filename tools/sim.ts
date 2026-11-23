// Simulador simples de combate (valor esperado) para calibrar as dificuldades dos estágios.
import { applyDefense, dragonStats, monsterStats } from '../src/balance';
import { BOSS, MONSTERS, MonsterKind, SLIME_GOO } from '../src/config';
import { Equipped, NO_BONUS, StatBonus, runeBonus } from '../src/items';
import { defaultTalents } from '../src/talents';

export interface SimCfg {
  level: number;
  runeAvg: number; // valor de cada runa equipada (0 = sem runas)
  runeTypes?: number; // quantos tipos de runa (1 = só ataque, 2 = ataque+velocidade…). Padrão 5
  potions?: number; // poções vermelhas disponíveis (usadas abaixo de 50%)
  fury?: boolean;
  power: number; // "fase efetiva"
}

function runeSet(avg: number, types = 5): StatBonus {
  if (!avg) return NO_BONUS;
  const eq: Equipped = [1, 2, 3, 4, 5].map((t) => (t <= types ? { type: t as 1, value: avg } : null));
  return runeBonus(eq);
}

/** Simula 10 monstros em sequência (o 10º é o chefe). Média sobre os 3 tipos. */
export function simulateLoop(cfg: SimCfg) {
  const kinds = Object.keys(MONSTERS) as MonsterKind[];
  const t = defaultTalents();
  const bonus = { ...runeSet(cfg.runeAvg, cfg.runeTypes) };
  if (cfg.fury) bonus.damagePct += 0.1;
  const st = dragonStats(cfg.level, t, bonus);
  let hp = st.maxHp;
  let potions = cfg.potions ?? 0;
  let minHp = hp;
  let time = 0;
  let fbCd = 0;
  const crit = Math.min(1, st.critChance);
  const critMul = 1 + crit; // crítico = dano em dobro
  for (let n = 0; n < 10; n++) {
    const boss = n === 9;
    const def = MONSTERS[kinds[n % 3]];
    const ms = monsterStats(def, cfg.power);
    let mhp = ms.maxHp * (boss ? BOSS.hpMul : 1);
    const mAtk = ms.attack * (boss ? BOSS.damageMul : 1);
    const mSkill = ms.skillDamage * (boss ? BOSS.damageMul : 1);
    let atkT = 0;
    let mAtkT = def.attackInterval * 0.5;
    let mSkT = def.skillCooldown * 0.5;
    let bossT = 0;
    let slow = 0;
    // caminhada até o próximo monstro (recarga corre, sem dano)
    fbCd -= 2.5;
    time += 2.5;
    const dt = 0.1;
    let guard = 0;
    while (mhp > 0 && guard++ < 20000) {
      const sf = slow > 0 ? 1 - SLIME_GOO.slowPercent : 1;
      slow -= dt;
      fbCd -= dt;
      atkT -= dt;
      mAtkT -= dt;
      mSkT -= dt;
      time += dt;
      if (atkT <= 0) {
        mhp -= st.attack * critMul;
        atkT += st.attackInterval / sf;
      }
      if (fbCd <= 0) {
        mhp -= st.fireballDamage * 1; // sem talentos de queimadura
        fbCd = st.fireballCooldown;
      }
      if (mhp <= 0) break;
      if (mAtkT <= 0) {
        hp -= applyDefense(mAtk, st.defense);
        mAtkT += def.attackInterval;
      }
      if (mSkT <= 0) {
        hp -= applyDefense(mSkill, st.defense);
        mSkT += def.skillCooldown;
        if (def.kind === 'slime') slow = SLIME_GOO.duration;
      }
      if (boss) {
        bossT += dt;
        if (bossT >= 5) {
          hp -= applyDefense(mSkill * 1.8, st.defense); // especial do chefe (médio entre os 3)
          bossT = -7;
        }
      }
      if (potions > 0 && hp < st.maxHp * 0.5) {
        hp = Math.min(st.maxHp, hp + st.maxHp * 0.3);
        potions--;
      }
      minHp = Math.min(minHp, hp);
      if (hp <= 0) return { won: false, hpLeft: 0, minPct: 0, kills: n, time };
    }
    hp = Math.min(st.maxHp, hp);
  }
  return { won: true, hpLeft: hp / st.maxHp, minPct: minHp / st.maxHp, kills: 10, time };
}

/** Maior "poder" em que o setup ainda passa com vida mínima >= target. */
export function maxPower(cfg: Omit<SimCfg, 'power'>, target: number) {
  let lo = 1;
  let hi = 80;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const r = simulateLoop({ ...cfg, power: mid });
    if (r.won && r.minPct >= target) lo = mid;
    else hi = mid;
  }
  return lo;
}

if (process.argv[1]?.endsWith('sim.ts')) {
  const lv = (name: string, cfg: Omit<SimCfg, 'power'>, target: number) => console.log(name.padEnd(34), 'poder máx.', maxPower(cfg, target).toFixed(1));
  console.log('--- fácil: sem runas, vida mínima >= 45%');
  [1, 4, 8, 12, 16].forEach((L, i) => lv(`1-${i + 1} fácil, nível ${L}`, { level: L, runeAvg: 0 }, 0.45));
  console.log('--- normal: runas brancas (valor 7) dos tipos já disponíveis, vida mínima >= 30%');
  [10, 14, 18, 22, 26].forEach((L, i) => lv(`1-${i + 1} normal, nível ${L}, ${i + 1} brancas`, { level: L, runeAvg: 7, runeTypes: i + 1 }, 0.3));
  console.log('--- difícil: runas verdes (valor 13), 3 poções, vida mínima >= 30%');
  [20, 26, 32, 38, 44].forEach((L, i) => lv(`1-${i + 1} difícil, nível ${L}, ${i + 1} verdes`, { level: L, runeAvg: 13, runeTypes: i + 1, potions: 3 }, 0.3));
}
