// Simulador de balanceamento: roda o idle "no fast-forward" sem gráficos.
// Uso: npm run sim  (opcional: npm run sim -- 0.12 0.08  -> crescimento vida/dano por fase)
import { DRAGON, MELEE_RANGE, MONSTER_WALK_SPEED, MONSTERS, PHASE, REWARDS, SLIME_GOO, MonsterKind } from '../src/config';
import { applyDefense, dragonStats, monsterStats, xpToNext } from '../src/balance';
import { defaultTalents } from '../src/talents';
const T = defaultTalents(); // só os talentos iniciais (sem gastar ouro)
const ds = (l: number) => dragonStats(l, T);

const [hpG, dmgG] = process.argv.slice(2).map(Number);
if (!isNaN(hpG)) PHASE.hpGrowth = hpG;
if (!isNaN(dmgG)) PHASE.damageGrowth = dmgG;

const DT = 0.05;
const START_GAP = (1020 - 250 - 52) / 6; // unidades entre os dois quando o monstro surge
const kinds = Object.keys(MONSTERS) as MonsterKind[];

let level = 1, xp = 0, phase = 1, kills = 0, deaths = 0, t = 0;
let hp = ds(1).maxHp;
let skillTimer = 1.5;
const milestones: string[] = [];
const checkpoints = [10, 30, 60, 180, 360, 720].map((m) => m * 60);
let wallPhase = 0, wallDeaths = 0;

function fmt(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m}min`;
}

while (t < 12 * 3600 && checkpoints.length) {
  // 1 luta
  t += 0.5; // animação de morte + spawn
  skillTimer -= 0.5;
  const def = MONSTERS[kinds[Math.floor(Math.random() * 3)]];
  const ms0 = monsterStats(def, phase);
  const boss = kills === PHASE.monstersPerPhase - 1;
  const ms = boss ? { maxHp: ms0.maxHp * 5, attack: ms0.attack * 2, skillDamage: ms0.skillDamage * 2 } : ms0;
  let mhp = ms.maxHp, mAtk = 0.6, mSkill = def.skillCooldown * 0.5, dAtk = 0.25, slow = 0, gap = START_GAP;
  let won = false;
  while (true) {
    t += DT;
    const f = slow > 0 ? 1 - SLIME_GOO.slowPercent : 1;
    slow -= DT;
    const st = ds(level);
    const melee = gap <= MELEE_RANGE;
    if (!melee) gap = Math.max(MELEE_RANGE, gap - (ds(level).walkSpeed * f + MONSTER_WALK_SPEED) * DT);
    skillTimer -= DT;
    if (melee) { dAtk -= DT * f; if (dAtk <= 0) { dAtk = st.attackInterval; mhp -= st.attack; } }
    if (skillTimer <= 0 && gap <= st.fireballRange) { skillTimer = st.fireballCooldown; mhp -= st.fireballDamage; }
    if (mhp <= 0) { won = true; break; }
    mSkill -= DT;
    if (melee) { mAtk -= DT; if (mAtk <= 0) { mAtk = def.attackInterval; hp -= applyDefense(ms.attack, st.defense); } }
    if (mSkill <= 0 && gap <= def.skillRange) { mSkill = def.skillCooldown; hp -= applyDefense(ms.skillDamage, st.defense); if (def.kind === 'slime') slow = SLIME_GOO.duration; }
    if (hp <= 0) break;
  }
  if (won) {
    kills++;
    xp += ds(level).xpPerKill;
    while (xp >= xpToNext(level)) {
      xp -= xpToNext(level);
      const old = ds(level).maxHp;
      level++;
      hp += ds(level).maxHp - old;
      if (level === 20 || level === 45) milestones.push(`Nível ${level} em ${fmt(t)} (fase ${phase})`);
    }
    if (kills >= PHASE.monstersPerPhase) {
      phase++; kills = 0;
      hp = Math.min(ds(level).maxHp, hp + Math.round(ds(level).maxHp * PHASE.healOnNewPhase));
    }
  } else {
    deaths++;
    if (phase !== wallPhase) { wallPhase = phase; wallDeaths = 0; }
    wallDeaths++;
    kills = 0; hp = ds(level).maxHp; t += 1.6;
  }
  if (t >= checkpoints[0]) {
    const c = checkpoints.shift()!;
    console.log(`${fmt(c).padStart(6)}  fase ${String(phase).padStart(3)}  nível ${String(level).padStart(3)}  mortes ${deaths}`);
  }
}
console.log(milestones.join('\n') || '(nível 20 não alcançado em 12h)');
const ex = [1, 5, 10, 20, 30, 50].map((p) => { const s = monsterStats(MONSTERS.slime, p); return `fase ${p}: vida ${s.maxHp}, dano ${s.attack}/${s.skillDamage}`; });
console.log('Monstros -> ' + ex.join(' | '));
