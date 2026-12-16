import { describe, expect, it } from 'vitest';
import { dragonStats } from '../src/balance';
import { INVENTORY } from '../src/config';
import {
  addItem, addToSlots, buyItem, countOf, emptyEquipped, emptyInventory, equipRune, listOwned, makeRune, makeStack, moveStack,
  rollDrop, rollDrops, sellQuote, sellSlots, rollRune, runeBonus, sanitizeInventory, sellItem, shouldAutoUse, stackKey, takeItem, totalBonus, unequipRune,
} from '../src/items';
import { defaultTalents } from '../src/talents';

/** Gerador "aleatório" previsível: devolve os valores da lista, na ordem. */
const seq = (...v: number[]) => {
  let i = 0;
  return () => v[i++ % v.length];
};

describe('pilhas', () => {
  it('itens iguais ficam no mesmo espaço e somam', () => {
    const inv = emptyInventory();
    addItem(inv, makeStack('bone', 2));
    addItem(inv, makeStack('bone', 3));
    expect(inv.bag.filter(Boolean)).toHaveLength(1);
    expect(inv.bag[0]?.count).toBe(5);
  });

  it('runas só empilham se forem iguais (mesmo tipo e valor)', () => {
    const inv = emptyInventory();
    addItem(inv, makeRune(1, 5));
    addItem(inv, makeRune(1, 5));
    addItem(inv, makeRune(1, 6));
    expect(inv.bag.filter(Boolean)).toHaveLength(2);
    expect(inv.bag[0]?.count).toBe(2);
    expect(stackKey(makeRune(3, 7))).toBe('rune-3-7');
  });

  it('pilha cheia (999) abre outro espaço', () => {
    const slots = emptyInventory().bag;
    const left = addToSlots(slots, makeStack('bone', 1500));
    expect(left).toBe(0);
    expect(slots[0]?.count).toBe(INVENTORY.maxStack);
    expect(slots[1]?.count).toBe(501);
  });

  it('com "Dropados" cheio, o item vai pro armazém; com os dois cheios, sobra', () => {
    const inv = emptyInventory();
    for (let i = 0; i < INVENTORY.bagSize; i++) inv.bag[i] = makeRune(1, (i % 10) + 1, 1);
    // 30 runas todas diferentes? só há 10 valores: cada espaço tem tipo/valor repetido — força espaços distintos
    inv.bag = inv.bag.map((_, i) => makeRune(((i % 5) + 1) as 1, 1 + Math.floor(i / 5), 1));
    const left = addItem(inv, makeStack('bone'));
    expect(left).toBe(0);
    expect(inv.storage[0]?.id).toBe('bone');
    inv.storage = inv.storage.map((_, i) => makeRune(((i % 5) + 1) as 1, 1 + Math.floor(i / 5), 1));
    expect(addItem(inv, makeStack('skull', 4))).toBe(4);
  });
});

describe('mover entre Dropados e Armazém', () => {
  it('move a pilha toda e junta com a que já existe do outro lado', () => {
    const inv = emptyInventory();
    addItem(inv, makeStack('bone', 4));
    addItem(inv, makeStack('bone', 6), 'storage');
    // addItem(...,'storage') junta no armazém; o osso de "Dropados" continua com 4
    expect(moveStack(inv, 'bag', 0)).toBe(4);
    expect(inv.bag[0]).toBeNull();
    expect(inv.storage[0]?.count).toBe(10);
  });

  it('move só uma unidade (Shift)', () => {
    const inv = emptyInventory();
    addItem(inv, makeStack('skull', 3));
    expect(moveStack(inv, 'bag', 0, 1)).toBe(1);
    expect(inv.bag[0]?.count).toBe(2);
    expect(inv.storage[0]?.count).toBe(1);
  });

  it('não move se o outro lado está cheio', () => {
    const inv = emptyInventory();
    inv.storage = inv.storage.map((_, i) => makeRune(((i % 5) + 1) as 1, 1 + Math.floor(i / 5), 1));
    addItem(inv, makeStack('skull', 3));
    expect(moveStack(inv, 'bag', 0)).toBe(0);
    expect(inv.bag[0]?.count).toBe(3);
  });
});

describe('consumir', () => {
  it('tira primeiro de Dropados e depois do Armazém', () => {
    const inv = emptyInventory();
    addItem(inv, makeStack('potionRed', 2));
    addItem(inv, makeStack('potionRed', 3), 'storage');
    expect(countOf(inv, 'potionRed')).toBe(5);
    expect(takeItem(inv, 'potionRed', 3)).toBe(true);
    expect(inv.bag[0]).toBeNull();
    expect(inv.storage[0]?.count).toBe(2);
    expect(takeItem(inv, 'potionRed', 3)).toBe(false); // só tem 2
    expect(countOf(inv, 'potionRed')).toBe(2);
  });
});

describe('drops', () => {
  it('monstro dropa com 10% de chance', () => {
    expect(rollDrop('slime', seq(0.099, 0))).not.toBeNull();
    expect(rollDrop('slime', seq(0.1, 0))).toBeNull();
    expect(rollDrop('slime', seq(0.5, 0))).toBeNull();
  });

  it('cada monstro dropa os seus itens', () => {
    expect(rollDrop('slime', seq(0, 0))?.id).toBe('slimeGoo');
    expect(rollDrop('skeleton', seq(0, 0))?.id).toBe('bone');
    expect(rollDrop('skeleton', seq(0, 0.99))?.id).toBe('skull');
    expect(rollDrop('imp', seq(0, 0))?.id).toBe('impHorn');
    expect(rollDrop('imp', seq(0, 0.99))?.id).toBe('impTail');
  });

  it('runa branca: tipo de 1 a 5 e valor de 1 a 10', () => {
    expect(rollRune(seq(0, 0)).rune).toEqual({ type: 1, value: 1 });
    expect(rollRune(seq(0.99, 0.99)).rune).toEqual({ type: 5, value: 10 });
    for (let i = 0; i < 300; i++) {
      const r = rollRune(Math.random).rune!;
      expect(r.type).toBeGreaterThanOrEqual(1);
      expect(r.type).toBeLessThanOrEqual(5);
      expect(r.value).toBeGreaterThanOrEqual(1);
      expect(r.value).toBeLessThanOrEqual(10);
    }
  });

  it('chefe sempre dropa uma runa (e ainda pode dropar item)', () => {
    const d = rollDrops('imp', true, seq(0.9, 0.2, 0.5));
    expect(d).toHaveLength(1);
    expect(d[0].id).toBe('rune');
    expect(rollDrops('imp', true, seq(0.01, 0, 0.2, 0.5))).toHaveLength(2);
    expect(rollDrops('imp', false, seq(0.9))).toHaveLength(0);
  });
});

describe('runas e atributos', () => {
  it('cada runa dá o seu bônus', () => {
    const eq = emptyEquipped();
    eq[0] = { type: 1, value: 7 };
    eq[1] = { type: 2, value: 4 };
    eq[2] = { type: 3, value: 3 };
    eq[3] = { type: 4, value: 10 };
    eq[4] = { type: 5, value: 6 };
    const b = runeBonus(eq);
    expect(b.attack).toBe(7);
    expect(b.moveSpeedPct).toBeCloseTo(0.04);
    expect(b.attackSpeedPct).toBeCloseTo(0.04);
    expect(b.defense).toBe(3);
    expect(b.critChance).toBeCloseTo(0.1);
    expect(b.cdr).toBeCloseTo(0.05);
    expect(b.hp).toBe(30);
  });

  it('poções somam com as runas e só valem enquanto ativas', () => {
    const eq = emptyEquipped();
    expect(totalBonus(eq, { fury: 0, speed: 0 }).damagePct).toBe(0);
    expect(totalBonus(eq, { fury: 5, speed: 0 }).damagePct).toBeCloseTo(0.1);
    const s = totalBonus(eq, { fury: 0, speed: 9 });
    expect(s.moveSpeedPct).toBeCloseTo(0.1);
    expect(s.cdr).toBeCloseTo(0.1);
  });

  it('os atributos do dragão mudam com o bônus', () => {
    const t = defaultTalents();
    const base = dragonStats(10, t);
    const eq = emptyEquipped();
    eq[0] = { type: 1, value: 10 };
    eq[4] = { type: 5, value: 10 };
    eq[2] = { type: 3, value: 5 };
    const s = dragonStats(10, t, runeBonus(eq));
    expect(s.attack).toBe(base.attack + 10);
    expect(s.maxHp).toBe(base.maxHp + 50);
    expect(s.defense).toBe(base.defense + 5);
    const fury = dragonStats(10, t, totalBonus(emptyEquipped(), { fury: 10, speed: 0 }));
    expect(Math.abs(fury.attack - base.attack * 1.1)).toBeLessThanOrEqual(1); // +10% (com o arredondamento)
    expect(fury.attack).toBeGreaterThan(base.attack);
    const fast = dragonStats(10, t, totalBonus(emptyEquipped(), { fury: 0, speed: 10 }));
    expect(fast.walkSpeed).toBeCloseTo(base.walkSpeed * 1.1);
    expect(fast.fireballCooldown).toBeCloseTo(base.fireballCooldown * 0.9);
    expect(fast.ultimateCooldown).toBeCloseTo(base.ultimateCooldown * 0.9);
  });

  it('vestir: a runa sai do inventário; trocar devolve a antiga', () => {
    const inv = emptyInventory();
    const eq = emptyEquipped();
    addItem(inv, makeRune(1, 3));
    addItem(inv, makeRune(1, 8));
    expect(equipRune(inv, eq, 'rune-1-3')).toBe(true);
    expect(eq[0]).toEqual({ type: 1, value: 3 });
    expect(equipRune(inv, eq, 'rune-1-8')).toBe(true);
    expect(eq[0]).toEqual({ type: 1, value: 8 });
    // a de valor 3 voltou
    expect(listOwned(inv, (s) => s.id === 'rune').map((o) => o.key)).toEqual(['rune-1-3']);
    expect(equipRune(inv, eq, 'rune-1-99')).toBe(false);
  });

  it('tirar a runa devolve pro inventário', () => {
    const inv = emptyInventory();
    const eq = emptyEquipped();
    addItem(inv, makeRune(5, 9));
    equipRune(inv, eq, 'rune-5-9');
    expect(countOf(inv, 'rune')).toBe(0);
    expect(unequipRune(inv, eq, 5)).toBe(true);
    expect(eq[4]).toBeNull();
    expect(countOf(inv, 'rune')).toBe(1);
    expect(unequipRune(inv, eq, 5)).toBe(false);
  });
});

describe('loja', () => {
  it('comprar gasta ouro e põe o item no inventário', () => {
    const inv = emptyInventory();
    expect(buyItem(inv, 100, 'potionRed')).toBe(80);
    expect(countOf(inv, 'potionRed')).toBe(1);
    expect(buyItem(inv, 10, 'potionFury')).toBeNull(); // falta ouro
    expect(countOf(inv, 'potionFury')).toBe(0);
  });

  it('vender junta Dropados e Armazém e paga por unidade', () => {
    const inv = emptyInventory();
    addItem(inv, makeStack('bone', 2));
    addItem(inv, makeStack('bone', 3), 'storage');
    expect(sellItem(inv, 'bone', 4)).toBe(12); // 4 × 3
    expect(countOf(inv, 'bone')).toBe(1);
    expect(sellItem(inv, 'bone', 99)).toBe(3);
    expect(sellItem(inv, 'bone', 1)).toBe(0);
  });
});

describe('uso automático', () => {
  const buffs = { fury: 0, speed: 0 };
  it('cura quando a vida está abaixo do limite', () => {
    expect(shouldAutoUse('potionRed', { hpRatio: 0.4, fighting: true, buffs, healBelow: 0.5 })).toBe(true);
    expect(shouldAutoUse('slimeGoo', { hpRatio: 0.6, fighting: true, buffs, healBelow: 0.5 })).toBe(false);
  });
  it('buffs só em luta e só se não estiverem ativos', () => {
    expect(shouldAutoUse('potionFury', { hpRatio: 1, fighting: true, buffs, healBelow: 0.5 })).toBe(true);
    expect(shouldAutoUse('potionFury', { hpRatio: 1, fighting: false, buffs, healBelow: 0.5 })).toBe(false);
    expect(shouldAutoUse('potionSpeed', { hpRatio: 1, fighting: true, buffs: { fury: 0, speed: 8 }, healBelow: 0.5 })).toBe(false);
  });
});

describe('save', () => {
  it('lixo no localStorage vira inventário vazio, sem quebrar', () => {
    const r = sanitizeInventory({ bag: 'x', storage: [{ id: 'nada', count: 5 }, { id: 'bone', count: -3 }], equipped: [{ type: 9, value: 1 }], quick: 7 });
    expect(r.inv.bag.every((s) => s === null)).toBe(true);
    expect(r.inv.storage.every((s) => s === null)).toBe(true);
    expect(r.equipped.every((x) => x === null)).toBe(true);
    expect(r.quick.every((q) => q.id === null)).toBe(true);
    expect(sanitizeInventory(undefined).inv.bag).toHaveLength(INVENTORY.bagSize);
  });

  it('dados bons passam; valor de runa é limitado a 1–10', () => {
    const inv = emptyInventory();
    addItem(inv, makeStack('potionRed', 4));
    addItem(inv, makeRune(2, 6));
    const raw = JSON.parse(JSON.stringify({ ...inv, equipped: [{ type: 1, value: 99 }, null, null, null, null], quick: [{ id: 'potionRed', auto: true }, { id: 'bone', auto: true }, { id: null, auto: false }] }));
    const r = sanitizeInventory(raw);
    expect(countOf(r.inv, 'potionRed')).toBe(4);
    expect(r.equipped[0]).toEqual({ type: 1, value: 10 });
    expect(r.quick[0]).toEqual({ id: 'potionRed', auto: true });
    expect(r.quick[1].id).toBeNull(); // osso não é consumível
  });
});

describe('venda em lote (multiselect)', () => {
  it('soma o valor das pilhas marcadas e esvazia só elas', () => {
    const inv = emptyInventory();
    addItem(inv, makeStack('bone', 4)); // bag[0]: 4 × 3
    addItem(inv, makeStack('skull', 2)); // bag[1]: 2 × 8
    addItem(inv, makeStack('slimeGoo', 5)); // bag[2]
    addItem(inv, makeStack('impHorn', 3), 'storage'); // storage[0]: 3 × 6
    const picks = [{ where: 'bag' as const, index: 0 }, { where: 'bag' as const, index: 1 }, { where: 'storage' as const, index: 0 }, { where: 'bag' as const, index: 0 }];
    const q = sellQuote(inv, picks);
    expect(q).toEqual({ gold: 12 + 16 + 18, items: 9, rare: false });
    expect(sellSlots(inv, picks)).toBe(46);
    expect(inv.bag[0]).toBeNull();
    expect(inv.bag[1]).toBeNull();
    expect(inv.storage[0]).toBeNull();
    expect(inv.bag[2]?.count).toBe(5); // não marcado
  });

  it('avisa quando tem runa verde ou azul', () => {
    const inv = emptyInventory();
    addItem(inv, makeRune(1, 5));
    addItem(inv, makeRune(2, 12, 1, 'green'));
    expect(sellQuote(inv, [{ where: 'bag', index: 0 }]).rare).toBe(false);
    expect(sellQuote(inv, [{ where: 'bag', index: 1 }]).rare).toBe(true);
    expect(sellQuote(inv, [{ where: 'bag', index: 1 }]).gold).toBe(40);
  });

  it('espaço vazio ou repetido não rende nada a mais', () => {
    const inv = emptyInventory();
    expect(sellSlots(inv, [{ where: 'bag', index: 7 }])).toBe(0);
  });
});
