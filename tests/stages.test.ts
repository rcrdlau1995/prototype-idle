import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, RARITIES, STAGE_DEFS } from '../src/config';
import { emptyInventory, makeRune, rarityOf, rollDrops, rollRarity, rollRune, sellPrice, stackKey, itemIcon, itemName, sanitizeInventory, equipRune, emptyEquipped, addItem, runeBonus } from '../src/items';
import { defaultChoice, emptyProgress, isCleared, isDifficultyUnlocked, isUnlocked, journeyDone, markCleared, monsterPower, sanitizeProgress, stageRewardMul, stageRuneType, starsOf, unlockAll } from '../src/stages';
import { monsterStats } from '../src/balance';
import { MONSTERS } from '../src/config';
import { simulateLoop } from '../tools/sim';

const seq = (...v: number[]) => {
  let i = 0;
  return () => v[i++ % v.length];
};

describe('estágios e progresso', () => {
  it('só o 1-1 Fácil está liberado no começo', () => {
    const p = emptyProgress();
    expect([0, 1, 2, 3, 4].map((i) => isUnlocked(p, i, 1))).toEqual([true, false, false, false, false]);
    expect(isUnlocked(p, 0, 2)).toBe(false);
    expect(isUnlocked(p, 0, 3)).toBe(false);
  });

  it('vencer um estágio libera o próximo na MESMA dificuldade', () => {
    const p = emptyProgress();
    expect(markCleared(p, 0, 1)).toEqual({ stage: 1, difficulty: null });
    expect(isUnlocked(p, 1, 1)).toBe(true);
    expect(isUnlocked(p, 2, 1)).toBe(false);
    expect(markCleared(p, 0, 1)).toEqual({ stage: null, difficulty: null }); // repetir não libera nada de novo
    expect(starsOf(p, 0)).toBe(1);
    expect(isCleared(p, 0, 3)).toBe(false);
  });

  it('Normal só abre depois de vencer os 5 estágios do Fácil; Difícil depois do Normal', () => {
    const p = emptyProgress();
    for (let i = 0; i < 4; i++) markCleared(p, i, 1);
    expect(isDifficultyUnlocked(p, 2)).toBe(false); // faltou o 1-5
    expect(journeyDone(p, 1)).toBe(false);
    const r = markCleared(p, 4, 1);
    expect(r.difficulty).toBe(2);
    expect(isDifficultyUnlocked(p, 2)).toBe(true);
    expect(isDifficultyUnlocked(p, 3)).toBe(false);
    expect(isUnlocked(p, 0, 2)).toBe(true);
    expect(isUnlocked(p, 1, 2)).toBe(false); // no Normal começa de novo do 1-1
    for (let i = 0; i < 4; i++) markCleared(p, i, 2);
    expect(isDifficultyUnlocked(p, 3)).toBe(false);
    expect(markCleared(p, 4, 2).difficulty).toBe(3);
    expect(isDifficultyUnlocked(p, 3)).toBe(true);
  });

  it('vencer só o 1-1 no Difícil sem ter a jornada não conta (nada libera)', () => {
    const p = emptyProgress();
    markCleared(p, 2, 1);
    expect(isUnlocked(p, 2, 1)).toBe(false);
    expect(isDifficultyUnlocked(p, 2)).toBe(false);
  });

  it('liberar tudo (teste) abre as 3 dificuldades', () => {
    const p = emptyProgress();
    unlockAll(p);
    expect(isUnlocked(p, 4, 3)).toBe(true);
    expect(isDifficultyUnlocked(p, 3)).toBe(true);
  });

  it('cada estágio tem bioma e runa certos', () => {
    expect(STAGE_DEFS.map((s) => s.biome)).toEqual(['forest', 'stone', 'desert', 'ice', 'volcano']);
    expect([0, 1, 2, 3, 4].map(stageRuneType)).toEqual([1, 2, 3, 4, 5]);
  });

  it('dificuldade maior = monstros mais fortes e mais recompensa', () => {
    for (let i = 0; i < 5; i++) {
      expect(monsterPower(i, 2)).toBeGreaterThan(monsterPower(i, 1));
      expect(monsterPower(i, 3)).toBeGreaterThan(monsterPower(i, 2));
      expect(stageRewardMul(i, 3)).toBeGreaterThan(stageRewardMul(i, 1));
    }
    for (let i = 1; i < 5; i++) expect(monsterPower(i, 1)).toBeGreaterThan(monsterPower(i - 1, 1));
    expect(monsterStats(MONSTERS.slime, monsterPower(0, 1)).maxHp).toBe(10); // 1-1 fácil = valores base
  });

  it('save: lixo vira o padrão, e não abre estágio ou dificuldade bloqueados', () => {
    expect(sanitizeProgress(undefined).choice).toEqual(defaultChoice());
    const r = sanitizeProgress({ cleared: { '1-1': [true, 'x', 0], '9-9': [true] }, index: 3, difficulty: 7 });
    expect(r.progress.cleared['1-1']).toEqual([true, true, false]);
    expect(r.progress.cleared['9-9']).toBeUndefined();
    expect(r.choice).toEqual({ index: 0, difficulty: 1 });
    const ok = sanitizeProgress({ cleared: { '1-1': [true], '1-2': [true], '1-3': [true] }, index: 3, difficulty: 1 });
    expect(ok.choice).toEqual({ index: 3, difficulty: 1 });
    // escolheu o Normal sem ter zerado o Fácil: volta pro padrão
    expect(sanitizeProgress({ cleared: { '1-1': [true] }, index: 0, difficulty: 2 }).choice).toEqual({ index: 0, difficulty: 1 });
  });
});

describe('raridade das runas', () => {
  it('fácil: só branca. normal: verde e pouca branca. difícil: verde, azul e branca', () => {
    const count = (d: number) => {
      const c = { white: 0, green: 0, blue: 0 };
      for (let i = 0; i < 6000; i++) c[rollRarity(d, Math.random)]++;
      return c;
    };
    const f = count(1);
    expect(f.green + f.blue).toBe(0);
    const n = count(2);
    expect(n.blue).toBe(0);
    expect(n.green).toBeGreaterThan(n.white * 4);
    expect(n.white).toBeGreaterThan(200); // ~10%
    const h = count(3);
    expect(h.green).toBeGreaterThan(h.blue);
    expect(h.green).toBeGreaterThan(h.white);
    expect(h.blue).toBeGreaterThan(1000); // ~25%: "não tão baixa"
    expect(h.white).toBeGreaterThan(1000);
  });

  it('pesos exatos com rng controlado', () => {
    // normal: branca 10%, verde 90%
    expect(rollRarity(2, seq(0.05))).toBe('white');
    expect(rollRarity(2, seq(0.5))).toBe('green');
    expect(rollRarity(2, seq(0.99))).toBe('green');
    // difícil: branca 25%, verde 50%, azul 25%
    expect(rollRarity(3, seq(0.1))).toBe('white');
    expect(rollRarity(3, seq(0.5))).toBe('green');
    expect(rollRarity(3, seq(0.9))).toBe('blue');
    expect(DIFFICULTIES).toHaveLength(3);
  });

  it('valor da runa dentro da faixa da raridade', () => {
    for (const r of ['white', 'green', 'blue'] as const) {
      for (let i = 0; i < 300; i++) {
        const v = rollRune(Math.random, 1, r).rune!.value;
        expect(v).toBeGreaterThanOrEqual(RARITIES[r].min);
        expect(v).toBeLessThanOrEqual(RARITIES[r].max);
      }
    }
  });

  it('chefe dropa só a runa do estágio, com a raridade da dificuldade', () => {
    for (let i = 0; i < 200; i++) {
      const d = rollDrops('slime', true, Math.random, { runeType: 3, difficulty: 2 }).find((x) => x.id === 'rune')!;
      expect(d.rune!.type).toBe(3);
      expect(['white', 'green']).toContain(rarityOf(d.rune!));
    }
    for (let i = 0; i < 100; i++) {
      const d = rollDrops('imp', true, Math.random, { runeType: 5, difficulty: 1 }).find((x) => x.id === 'rune')!;
      expect(d.rune!.type).toBe(5);
      expect(rarityOf(d.rune!)).toBe('white');
    }
    // monstro comum nunca dropa runa
    for (let i = 0; i < 300; i++) expect(rollDrops('slime', false, Math.random, { runeType: 1, difficulty: 3 }).some((x) => x.id === 'rune')).toBe(false);
  });

  it('runas de raridades diferentes não se misturam, têm ícone, nome e preço próprios', () => {
    const w = makeRune(1, 9);
    const g = makeRune(1, 9, 1, 'green');
    expect(stackKey(w)).toBe('rune-1-9');
    expect(stackKey(g)).toBe('rune-1-9-green');
    expect(itemIcon(w)).toBe('rune-1');
    expect(itemIcon(g)).toBe('rune-1-green');
    expect(itemName(makeRune(2, 14, 1, 'blue'))).toContain('azul');
    expect(sellPrice(g)).toBeGreaterThan(sellPrice(w));
  });

  it('equipar e guardar mantém a raridade; save aceita e limita pela raridade', () => {
    const inv = emptyInventory();
    const eq = emptyEquipped();
    addItem(inv, makeRune(1, 15, 1, 'green'));
    addItem(inv, makeRune(1, 4));
    expect(equipRune(inv, eq, 'rune-1-4')).toBe(true);
    expect(equipRune(inv, eq, 'rune-1-15-green')).toBe(true);
    expect(eq[0]).toEqual({ type: 1, value: 15, rarity: 'green' });
    expect(runeBonus(eq).attack).toBe(15);
    const r = sanitizeInventory(JSON.parse(JSON.stringify({ ...inv, equipped: [{ type: 1, value: 99, rarity: 'blue' }, null, null, null, null] })));
    expect(r.equipped[0]).toEqual({ type: 1, value: 30, rarity: 'blue' });
    expect(sanitizeInventory({ equipped: [{ type: 1, value: 50, rarity: 'ouro' }] }).equipped[0]).toEqual({ type: 1, value: 10 });
  });
});

describe('dificuldade calibrada (simulador)', () => {
  const rec = STAGE_DEFS.map((s) => s.recLevel);
  STAGE_DEFS.forEach((s, i) => {
    it(`${s.id}: fácil passa sem runas no nível recomendado`, () => {
      const r = simulateLoop({ level: rec[i][0], runeAvg: 0, power: s.power[0] });
      expect(r.won).toBe(true);
      expect(r.minPct).toBeGreaterThan(0.4);
    });
    it(`${s.id}: normal pede runas brancas`, () => {
      const withRunes = simulateLoop({ level: rec[i][1], runeAvg: 7, runeTypes: i + 1, power: s.power[1] });
      const without = simulateLoop({ level: rec[i][1], runeAvg: 0, power: s.power[1] });
      expect(withRunes.won).toBe(true);
      expect(withRunes.minPct).toBeGreaterThan(0.2);
      expect(without.minPct).toBeLessThan(withRunes.minPct);
    });
    it(`${s.id}: difícil pede runas verdes e poções`, () => {
      const good = simulateLoop({ level: rec[i][2], runeAvg: 13, runeTypes: i + 1, potions: 3, power: s.power[2] });
      const whites = simulateLoop({ level: rec[i][2], runeAvg: 7, runeTypes: 5, power: s.power[2] });
      expect(good.won).toBe(true);
      expect(good.minPct).toBeGreaterThan(0.25);
      expect(whites.won).toBe(false);
    });
  });
});
