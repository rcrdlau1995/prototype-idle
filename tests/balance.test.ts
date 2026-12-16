import { describe, expect, it } from 'vitest';
import { applyDefense, awakeningFor, dragonStats, monsterStats, xpToNext } from '../src/balance';
import { MONSTERS } from '../src/config';
import { defaultTalents } from '../src/talents';

describe('barra de XP', () => {
  it('pede 30 nos níveis 1–10, 50 nos 11–20, 70 nos 21–30', () => {
    expect(xpToNext(1)).toBe(30);
    expect(xpToNext(10)).toBe(30);
    expect(xpToNext(11)).toBe(50);
    expect(xpToNext(20)).toBe(50);
    expect(xpToNext(21)).toBe(70);
  });
});

describe('dragão', () => {
  it('nível 1 com os talentos iniciais', () => {
    const s = dragonStats(1, defaultTalents());
    expect(s.maxHp).toBe(110); // 100 + Escama Nv 1 (+10)
    expect(s.attack).toBe(3); // 3 × 1,10 (Garra Nv 1) = 3,3 → 3
    expect(s.fireballDamage).toBe(10); // (5 + 1,5 × 3) × 1,0 = 9,5 → 10
    expect(s.fireballRange).toBe(50);
    expect(s.xpPerKill).toBe(2); // 1 + Estudioso Nv 1
    expect(s.goldPerKill).toBe(1);
    expect(s.hasUltimate).toBe(false);
  });

  it('ganha +3 de vida e +1 de ataque base por nível', () => {
    const t = defaultTalents();
    const a = dragonStats(1, t);
    const b = dragonStats(11, t);
    expect(b.maxHp - a.maxHp).toBe(30);
    expect(b.attack).toBe(Math.round(13 * 1.1));
  });

  it('bola de fogo cresce com o ataque e com o nível do talento', () => {
    const t = defaultTalents();
    const base = dragonStats(1, t).fireballDamage;
    t.fireball = 5;
    expect(dragonStats(1, t).fireballDamage).toBeGreaterThan(base);
    expect(dragonStats(20, defaultTalents()).fireballDamage).toBeGreaterThan(base);
  });

  it('recarga rápida reduz até 20% no nível 5', () => {
    const t = defaultTalents();
    t.cdr = 5;
    expect(dragonStats(1, t).fireballCooldown).toBeCloseTo(4);
  });

  it('asas aumentam velocidade de andar e de ataque', () => {
    const t = defaultTalents();
    t.wings = 5;
    const s = dragonStats(10, t);
    expect(s.walkSpeed).toBeCloseTo(28 * 1.5);
    expect(s.attackInterval).toBeCloseTo(1 / 1.5);
  });
});

describe('defesa', () => {
  it('reduz o dano no estilo LoL', () => {
    expect(applyDefense(100, 0)).toBe(100);
    expect(applyDefense(100, 25)).toBe(80);
    expect(applyDefense(100, 100)).toBe(50);
  });
  it('nunca dá menos de 1 de dano', () => {
    expect(applyDefense(1, 1000)).toBe(1);
  });
});

describe('monstros', () => {
  it('fase 1 = valores base', () => {
    expect(monsterStats(MONSTERS.slime, 1)).toEqual({ maxHp: 10, attack: 1, skillDamage: 3 });
  });
  it('ficam mais fortes a cada fase', () => {
    const f10 = monsterStats(MONSTERS.slime, 10);
    expect(f10.maxHp).toBe(28);
    expect(monsterStats(MONSTERS.slime, 30).maxHp).toBeGreaterThan(f10.maxHp);
  });
});

describe('despertares', () => {
  it('nível 20 e 45', () => {
    expect(awakeningFor(19)).toBeNull();
    expect(awakeningFor(20)?.aura).toBe(false);
    expect(awakeningFor(45)?.aura).toBe(true);
  });
});
