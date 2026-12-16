import { describe, expect, it } from 'vitest';
import { defaultTalents, refreshUnlocks, requirementsMet, TALENTS, talentValue, upgradeCost } from '../src/talents';
import { BIOMES, nextBiome } from '../src/biomes';

describe('talentos', () => {
  it('os 4 do centro começam no nível 1, o resto travado', () => {
    const t = defaultTalents();
    expect(t.fireball).toBe(1);
    expect(t.claw).toBe(1);
    expect(t.scales).toBe(1);
    expect(t.scholar).toBe(1);
    expect(t.armor).toBe(0);
    expect(t.ultimate).toBe(0);
  });

  it('custos: 5, 10, 25, 50 e nada depois do nível 5', () => {
    expect([1, 2, 3, 4].map(upgradeCost)).toEqual([5, 10, 25, 50]);
    expect(upgradeCost(5)).toBeNull();
    expect(upgradeCost(0)).toBeNull();
  });

  it('Couraça libera com Escama Nv 2, já no nível 1', () => {
    const t = defaultTalents();
    expect(refreshUnlocks(t, 1)).toEqual([]);
    t.scales = 2;
    expect(refreshUnlocks(t, 1)).toContain('armor');
    expect(t.armor).toBe(1);
  });

  it('Asas pedem Escama Nv 2 E Dragão Nv 10', () => {
    const t = defaultTalents();
    t.scales = 2;
    refreshUnlocks(t, 9);
    expect(t.wings).toBe(0);
    expect(requirementsMet(t, 'wings', 10)).toBe(true);
    refreshUnlocks(t, 10);
    expect(t.wings).toBe(1);
  });

  it('ultimate só com Bola de fogo Nv 5', () => {
    const t = defaultTalents();
    t.fireball = 4;
    refreshUnlocks(t, 1);
    expect(t.ultimate).toBe(0);
    t.fireball = 5;
    refreshUnlocks(t, 1);
    expect(t.ultimate).toBe(1);
  });

  it('valor 0 quando travado', () => {
    expect(talentValue(defaultTalents(), 'critClaw')).toBe(0);
  });

  it('todo talento tem 5 valores e requisito válido', () => {
    const ids = new Set(TALENTS.map((d) => d.id));
    for (const d of TALENTS) {
      expect(d.values).toHaveLength(5);
      if (d.requires) expect(ids.has(d.requires.id)).toBe(true);
      if (!d.startUnlocked) expect(d.requires).toBeDefined();
    }
  });
});

describe('biomas', () => {
  it('o próximo nunca repete o atual', () => {
    for (const b of BIOMES) for (let i = 0; i < 200; i++) expect(nextBiome(b)).not.toBe(b);
  });
  it('todos os outros 3 podem sair', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(nextBiome('forest'));
    expect([...seen].sort()).toEqual(['desert', 'ice', 'stone', 'volcano']);
  });
});
