// Itens, runas, inventário, drops e loja — lógica pura (sem Phaser), testada em tests/items.test.ts.
import { CONSUMABLES, DIFFICULTIES, DROPS, INVENTORY, MonsterKind, RARITIES, RARITY_ORDER, Rarity, RUNE_BONUS, SHOP } from './config';

// ---------------------------------------------------------------------
//  Tipos
// ---------------------------------------------------------------------
export type RuneType = 1 | 2 | 3 | 4 | 5; // 1 ataque, 2 velocidade, 3 defesa, 4 crítico/recarga, 5 vida
export const RUNE_TYPES: RuneType[] = [1, 2, 3, 4, 5];
export interface Rune {
  type: RuneType;
  value: number; // branca 1…10, verde 8…18, azul 16…30
  rarity?: Rarity; // sem isso = branca
}
export const rarityOf = (r: Rune): Rarity => r.rarity ?? 'white';

export type ItemId = 'slimeGoo' | 'bone' | 'skull' | 'impHorn' | 'impTail' | 'potionRed' | 'potionFury' | 'potionSpeed' | 'rune';
export interface Stack {
  id: ItemId;
  count: number;
  rune?: Rune; // só quando id === 'rune'
}
export type Slots = (Stack | null)[];
export interface Inventory {
  bag: Slots; // "Dropados"
  storage: Slots; // "Armazém"
}
export type Where = 'bag' | 'storage';

export interface ItemDef {
  id: ItemId;
  name: string;
  kind: 'consumable' | 'material' | 'rune';
  icon: string; // textura
  desc: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  slimeGoo: { id: 'slimeGoo', name: 'Gosma de slime', kind: 'consumable', icon: 'item-goo', desc: `Ao usar, restaura ${Math.round(CONSUMABLES.slimeGoo.healPct * 100)}% da vida.` },
  bone: { id: 'bone', name: 'Osso', kind: 'material', icon: 'item-bone', desc: 'Material do esqueleto. Ainda sem uso (dá pra vender).' },
  skull: { id: 'skull', name: 'Crânio', kind: 'material', icon: 'item-skull', desc: 'Material do esqueleto. Ainda sem uso (dá pra vender).' },
  impHorn: { id: 'impHorn', name: 'Chifre de diabinho', kind: 'material', icon: 'item-horn', desc: 'Material do diabinho. Ainda sem uso (dá pra vender).' },
  impTail: { id: 'impTail', name: 'Cauda de diabinho', kind: 'material', icon: 'item-tail', desc: 'Material do diabinho. Ainda sem uso (dá pra vender).' },
  potionRed: { id: 'potionRed', name: 'Poção vermelha', kind: 'consumable', icon: 'item-potion-red', desc: `Ao usar, restaura ${Math.round(CONSUMABLES.potionRed.healPct * 100)}% da vida.` },
  potionFury: {
    id: 'potionFury', name: 'Poção de fúria', kind: 'consumable', icon: 'item-potion-fury',
    desc: `+${Math.round(CONSUMABLES.potionFury.damagePct * 100)}% de dano por ${CONSUMABLES.potionFury.duration} s.`,
  },
  potionSpeed: {
    id: 'potionSpeed', name: 'Poção de velocidade', kind: 'consumable', icon: 'item-potion-speed',
    desc: `+${Math.round(CONSUMABLES.potionSpeed.moveSpeedPct * 100)}% de velocidade de movimento e −${Math.round(CONSUMABLES.potionSpeed.cdrPct * 100)}% de recarga das habilidades por ${CONSUMABLES.potionSpeed.duration} s.`,
  },
  rune: { id: 'rune', name: 'Runa', kind: 'rune', icon: 'rune-1', desc: '' },
};

export const CONSUMABLE_IDS: ItemId[] = ['slimeGoo', 'potionRed', 'potionFury', 'potionSpeed'];
export const SHOP_BUY_IDS = ['potionRed', 'potionFury', 'potionSpeed'] as const;

export const RUNE_INFO: Record<RuneType, { name: string; short: string }> = {
  1: { name: 'Ataque', short: 'ATQ' },
  2: { name: 'Velocidade', short: 'VEL' },
  3: { name: 'Defesa', short: 'DEF' },
  4: { name: 'Crítico/Recarga', short: 'CRI' },
  5: { name: 'Vida', short: 'VID' },
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

/** Texto do que a runa dá. */
export function runeEffectText(r: Rune): string {
  const v = r.value;
  switch (r.type) {
    case 1: return `+${v * RUNE_BONUS.attackPerPoint} de ataque`;
    case 2: return `+${fmt(v * RUNE_BONUS.moveAndAttackSpeedPctPerPoint)}% de velocidade de movimento e de ataque`;
    case 3: return `+${v * RUNE_BONUS.defensePerPoint} de defesa`;
    case 4: return `+${fmt(v * RUNE_BONUS.critPctPerPoint)}% de crítico e −${fmt(v * RUNE_BONUS.cdrPctPerPoint)}% de recarga`;
    case 5: return `+${v * RUNE_BONUS.hpPerPoint} de vida máxima`;
  }
}

// ---------------------------------------------------------------------
//  Info de um item/pilha
// ---------------------------------------------------------------------
export function stackKey(s: Stack): string {
  if (s.id === 'rune' && s.rune) {
    const r = rarityOf(s.rune);
    return `rune-${s.rune.type}-${s.rune.value}${r === 'white' ? '' : '-' + r}`;
  }
  return s.id;
}
export function itemName(s: Stack): string {
  return s.id === 'rune' && s.rune ? `Runa de ${RUNE_INFO[s.rune.type].name} (${RARITIES[rarityOf(s.rune)].name}) +${s.rune.value}` : ITEMS[s.id].name;
}
export function itemIcon(s: Stack): string {
  if (s.id === 'rune' && s.rune) {
    const r = rarityOf(s.rune);
    return `rune-${s.rune.type}${r === 'white' ? '' : '-' + r}`;
  }
  return ITEMS[s.id].icon;
}
export function itemDesc(s: Stack): string {
  return s.id === 'rune' && s.rune ? runeEffectText(s.rune) : ITEMS[s.id].desc;
}
export function sellPrice(s: Stack): number {
  return s.id === 'rune' && s.rune ? RARITIES[rarityOf(s.rune)].sell : SHOP.sell[s.id];
}
export const makeStack = (id: ItemId, count = 1): Stack => ({ id, count });
export const makeRune = (type: RuneType, value: number, count = 1, rarity: Rarity = 'white'): Stack => ({
  id: 'rune',
  count,
  rune: rarity === 'white' ? { type, value } : { type, value, rarity },
});

// ---------------------------------------------------------------------
//  Inventário: pilhas, mover, consumir
// ---------------------------------------------------------------------
export function emptyInventory(): Inventory {
  return {
    bag: new Array(INVENTORY.bagSize).fill(null),
    storage: new Array(INVENTORY.storageSize).fill(null),
  };
}

/** Coloca numa lista de espaços: junta com pilha igual; senão usa o 1º vazio. Devolve o que sobrou. */
export function addToSlots(slots: Slots, s: Stack): number {
  let left = s.count;
  const key = stackKey(s);
  for (const slot of slots) {
    if (left <= 0) break;
    if (slot && stackKey(slot) === key && slot.count < INVENTORY.maxStack) {
      const put = Math.min(left, INVENTORY.maxStack - slot.count);
      slot.count += put;
      left -= put;
    }
  }
  for (let i = 0; i < slots.length && left > 0; i++) {
    if (slots[i] === null) {
      const put = Math.min(left, INVENTORY.maxStack);
      slots[i] = { id: s.id, count: put, ...(s.rune ? { rune: { ...s.rune } } : {}) };
      left -= put;
    }
  }
  return left;
}

/** Guarda um item: primeiro em "Dropados", se estiver cheio no "Armazém". Devolve o que não coube. */
export function addItem(inv: Inventory, s: Stack, prefer: Where = 'bag'): number {
  const order: Where[] = prefer === 'bag' ? ['bag', 'storage'] : ['storage', 'bag'];
  let left = s.count;
  for (const w of order) {
    if (left <= 0) break;
    left = addToSlots(inv[w], { ...s, count: left });
  }
  return left;
}

/** Move uma pilha (ou parte dela) pro outro lado. Devolve quantos foram. */
export function moveStack(inv: Inventory, from: Where, index: number, count?: number): number {
  const src = inv[from];
  const slot = src[index];
  if (!slot) return 0;
  const want = Math.min(count ?? slot.count, slot.count);
  const to: Where = from === 'bag' ? 'storage' : 'bag';
  const left = addToSlots(inv[to], { ...slot, count: want });
  const moved = want - left;
  if (moved <= 0) return 0;
  slot.count -= moved;
  if (slot.count <= 0) src[index] = null;
  return moved;
}

export function countOf(inv: Inventory, id: ItemId): number {
  let n = 0;
  for (const slots of [inv.bag, inv.storage]) for (const s of slots) if (s && s.id === id) n += s.count;
  return n;
}

function takeFrom(slots: Slots, match: (s: Stack) => boolean, n: number): number {
  let left = n;
  for (let i = 0; i < slots.length && left > 0; i++) {
    const s = slots[i];
    if (s && match(s)) {
      const t = Math.min(left, s.count);
      s.count -= t;
      left -= t;
      if (s.count <= 0) slots[i] = null;
    }
  }
  return n - left;
}

/** Tira n unidades de um item (primeiro de "Dropados", depois do "Armazém"). false se não tem tudo isso. */
export function takeItem(inv: Inventory, id: ItemId, n = 1): boolean {
  if (countOf(inv, id) < n) return false;
  const first = takeFrom(inv.bag, (s) => s.id === id, n);
  takeFrom(inv.storage, (s) => s.id === id, n - first);
  return true;
}

export interface Owned {
  key: string;
  stack: Stack; // count = total nos dois lados
}

/** Tudo que o jogador tem, juntando pilhas iguais de "Dropados" e "Armazém". */
export function listOwned(inv: Inventory, filter?: (s: Stack) => boolean): Owned[] {
  const map = new Map<string, Owned>();
  for (const slots of [inv.bag, inv.storage]) {
    for (const s of slots) {
      if (!s || (filter && !filter(s))) continue;
      const k = stackKey(s);
      const o = map.get(k);
      if (o) o.stack.count += s.count;
      else map.set(k, { key: k, stack: { id: s.id, count: s.count, ...(s.rune ? { rune: { ...s.rune } } : {}) } });
    }
  }
  return [...map.values()];
}

/** Tira n unidades de uma pilha pela chave (stackKey). */
export function takeByKey(inv: Inventory, key: string, n: number): number {
  const m = (s: Stack) => stackKey(s) === key;
  const a = takeFrom(inv.bag, m, n);
  return a + takeFrom(inv.storage, m, n - a);
}

// ---------------------------------------------------------------------
//  Drops
// ---------------------------------------------------------------------
const MONSTER_DROPS: Record<MonsterKind, ItemId[]> = {
  slime: ['slimeGoo'],
  skeleton: ['bone', 'skull'],
  imp: ['impHorn', 'impTail'],
};

/** 10% de chance: sorteia um item do monstro. */
export function rollDrop(kind: MonsterKind, rng: () => number): Stack | null {
  if (rng() >= DROPS.chance) return null;
  const table = MONSTER_DROPS[kind];
  return makeStack(table[Math.min(table.length - 1, Math.floor(rng() * table.length))]);
}

/** Valor sorteado dentro da faixa da raridade. */
export function rollRuneValue(rarity: Rarity, rng: () => number): number {
  const { min, max } = RARITIES[rarity];
  return min + Math.min(max - min, Math.floor(rng() * (max - min + 1)));
}

/** Runa aleatória: tipo 1…5 (ou o pedido) e valor da raridade (padrão: branca, 1…10). */
export function rollRune(rng: () => number, type?: RuneType, rarity: Rarity = 'white'): Stack {
  const t = type ?? RUNE_TYPES[Math.min(4, Math.floor(rng() * 5))];
  return makeRune(t, rollRuneValue(rarity, rng), 1, rarity);
}

/** Sorteia a raridade pelos pesos da dificuldade (1 fácil, 2 normal, 3 difícil). */
export function rollRarity(difficulty: number, rng: () => number): Rarity {
  const weights = DIFFICULTIES[Math.max(0, Math.min(2, difficulty - 1))].rarity;
  let total = 0;
  for (const r of RARITY_ORDER) total += weights[r] ?? 0;
  let x = rng() * total;
  // do mais raro pro mais comum não importa; percorre na ordem de RARITY_ORDER
  for (const r of RARITY_ORDER) {
    const w = weights[r] ?? 0;
    if (w <= 0) continue;
    if (x < w) return r;
    x -= w;
  }
  return 'white';
}

/** Contexto do estágio: o chefe só dropa a runa do estágio, com a raridade da dificuldade. */
export interface StageLoot {
  runeType: RuneType;
  difficulty: number;
}

/** Tudo que um monstro derrotado deixa: 10% de item e, se for chefe, 1 runa. */
export function rollDrops(kind: MonsterKind, boss: boolean, rng: () => number, stage?: StageLoot): Stack[] {
  const out: Stack[] = [];
  const d = rollDrop(kind, rng);
  if (d) out.push(d);
  if (boss && rng() < DROPS.bossRuneChance) {
    out.push(stage ? rollRune(rng, stage.runeType, rollRarity(stage.difficulty, rng)) : rollRune(rng));
  }
  return out;
}

// ---------------------------------------------------------------------
//  Runas equipadas e bônus de atributos
// ---------------------------------------------------------------------
export type Equipped = (Rune | null)[]; // índice = tipo − 1

export function emptyEquipped(): Equipped {
  return [null, null, null, null, null];
}

export interface StatBonus {
  attack: number; // soma
  defense: number; // soma
  hp: number; // soma
  moveSpeedPct: number; // 0,05 = +5%
  attackSpeedPct: number;
  critChance: number; // 0,05 = +5 pontos de chance
  cdr: number; // redução de recarga (0,1 = −10%)
  damagePct: number; // +% de dano (poção de fúria)
}

export const NO_BONUS: StatBonus = { attack: 0, defense: 0, hp: 0, moveSpeedPct: 0, attackSpeedPct: 0, critChance: 0, cdr: 0, damagePct: 0 };

export function runeBonus(eq: Equipped): StatBonus {
  const b = { ...NO_BONUS };
  for (const r of eq) {
    if (!r) continue;
    const v = r.value;
    switch (r.type) {
      case 1: b.attack += v * RUNE_BONUS.attackPerPoint; break;
      case 2: b.moveSpeedPct += (v * RUNE_BONUS.moveAndAttackSpeedPctPerPoint) / 100; b.attackSpeedPct += (v * RUNE_BONUS.moveAndAttackSpeedPctPerPoint) / 100; break;
      case 3: b.defense += v * RUNE_BONUS.defensePerPoint; break;
      case 4: b.critChance += (v * RUNE_BONUS.critPctPerPoint) / 100; b.cdr += (v * RUNE_BONUS.cdrPctPerPoint) / 100; break;
      case 5: b.hp += v * RUNE_BONUS.hpPerPoint; break;
    }
  }
  return b;
}

export interface Buffs {
  fury: number; // segundos restantes
  speed: number;
}

/** Soma dos bônus das runas com os das poções ativas. */
export function totalBonus(eq: Equipped, buffs: Buffs): StatBonus {
  const b = runeBonus(eq);
  if (buffs.fury > 0) b.damagePct += CONSUMABLES.potionFury.damagePct;
  if (buffs.speed > 0) {
    b.moveSpeedPct += CONSUMABLES.potionSpeed.moveSpeedPct;
    b.cdr += CONSUMABLES.potionSpeed.cdrPct;
  }
  return b;
}

/** Veste uma runa que está no inventário. A que estava no lugar volta pro inventário. */
export function equipRune(inv: Inventory, eq: Equipped, key: string): boolean {
  const owned = listOwned(inv, (s) => s.id === 'rune').find((o) => o.key === key);
  if (!owned?.stack.rune) return false;
  const rune = owned.stack.rune;
  const old = eq[rune.type - 1];
  // precisa caber a antiga (a nova libera 1 espaço se for a última da pilha)
  if (takeByKey(inv, key, 1) !== 1) return false;
  if (old) {
    const left = addItem(inv, makeRune(old.type, old.value, 1, rarityOf(old)), 'storage');
    if (left > 0) {
      addItem(inv, makeRune(rune.type, rune.value, 1, rarityOf(rune))); // desfaz
      return false;
    }
  }
  eq[rune.type - 1] = { ...rune };
  return true;
}

/** Tira a runa do boneco e guarda no inventário. */
export function unequipRune(inv: Inventory, eq: Equipped, type: RuneType): boolean {
  const r = eq[type - 1];
  if (!r) return false;
  if (addItem(inv, makeRune(r.type, r.value, 1, rarityOf(r)), 'storage') > 0) return false;
  eq[type - 1] = null;
  return true;
}

// ---------------------------------------------------------------------
//  Loja
// ---------------------------------------------------------------------
export function buyPrice(id: (typeof SHOP_BUY_IDS)[number]): number {
  return SHOP.buy[id];
}

/** Compra 1. Devolve o ouro novo, ou null se faltou ouro ou espaço. */
export function buyItem(inv: Inventory, gold: number, id: (typeof SHOP_BUY_IDS)[number]): number | null {
  const price = SHOP.buy[id];
  if (gold < price) return null;
  if (addItem(inv, makeStack(id)) > 0) return null;
  return gold - price;
}

/** Vende n unidades de uma pilha (chave). Devolve o ouro ganho. */
export function sellItem(inv: Inventory, key: string, n: number): number {
  const o = listOwned(inv).find((x) => x.key === key);
  if (!o) return 0;
  const sold = takeByKey(inv, key, Math.min(n, o.stack.count));
  return sold * sellPrice(o.stack);
}

/** Um espaço escolhido pra venda em lote. */
export interface SlotPick {
  where: Where;
  index: number;
}

/** Quanto rende vender esses espaços (pilha inteira de cada um) e se tem runa rara no meio. */
export function sellQuote(inv: Inventory, picks: SlotPick[]): { gold: number; items: number; rare: boolean } {
  let gold = 0;
  let items = 0;
  let rare = false;
  const seen = new Set<string>();
  for (const p of picks) {
    const k = `${p.where}:${p.index}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const st = inv[p.where][p.index];
    if (!st) continue;
    gold += sellPrice(st) * st.count;
    items += st.count;
    if (st.rune && rarityOf(st.rune) !== 'white') rare = true;
  }
  return { gold, items, rare };
}

/** Vende em lote: esvazia os espaços escolhidos e devolve o ouro ganho. */
export function sellSlots(inv: Inventory, picks: SlotPick[]): number {
  const { gold } = sellQuote(inv, picks);
  for (const p of picks) {
    if (inv[p.where][p.index]) inv[p.where][p.index] = null;
  }
  return gold;
}

// ---------------------------------------------------------------------
//  Atalhos (3 espaços de consumíveis)
// ---------------------------------------------------------------------
export interface QuickSlot {
  id: ItemId | null;
  auto: boolean;
}
export function defaultQuick(): QuickSlot[] {
  return Array.from({ length: INVENTORY.quickSlots }, () => ({ id: null, auto: false }));
}

/** O auto-uso deve disparar agora? */
export function shouldAutoUse(id: ItemId, ctx: { hpRatio: number; fighting: boolean; buffs: Buffs; healBelow: number }): boolean {
  switch (id) {
    case 'slimeGoo':
    case 'potionRed':
      return ctx.hpRatio < ctx.healBelow;
    case 'potionFury':
      return ctx.fighting && ctx.buffs.fury <= 0;
    case 'potionSpeed':
      return ctx.fighting && ctx.buffs.speed <= 0;
    default:
      return false;
  }
}

// ---------------------------------------------------------------------
//  Save: valida o que veio do localStorage (nunca confia)
// ---------------------------------------------------------------------
const isId = (x: unknown): x is ItemId => typeof x === 'string' && x in ITEMS;
const isRuneType = (x: unknown): x is RuneType => typeof x === 'number' && x >= 1 && x <= 5 && Number.isInteger(x);

function cleanRune(r: unknown): Rune | null {
  const o = r as Partial<Rune> | null;
  if (!o || !isRuneType(o.type) || typeof o.value !== 'number') return null;
  const rarity: Rarity = o.rarity && RARITY_ORDER.includes(o.rarity) ? o.rarity : 'white';
  const { min, max } = RARITIES[rarity];
  const value = Math.max(min, Math.min(max, Math.round(o.value)));
  return rarity === 'white' ? { type: o.type, value } : { type: o.type, value, rarity };
}

function cleanSlots(raw: unknown, size: number): Slots {
  const out: Slots = new Array(size).fill(null);
  if (!Array.isArray(raw)) return out;
  for (let i = 0; i < size; i++) {
    const s = raw[i] as Partial<Stack> | null | undefined;
    if (!s || !isId(s.id) || typeof s.count !== 'number' || s.count < 1) continue;
    const count = Math.min(INVENTORY.maxStack, Math.floor(s.count));
    if (s.id === 'rune') {
      const r = cleanRune(s.rune);
      if (r) out[i] = { id: 'rune', count, rune: r };
    } else out[i] = { id: s.id, count };
  }
  return out;
}

export interface InventorySave {
  bag: Slots;
  storage: Slots;
  equipped: Equipped;
  quick: QuickSlot[];
}

export function sanitizeInventory(raw: unknown): { inv: Inventory; equipped: Equipped; quick: QuickSlot[] } {
  const o = (raw ?? {}) as Partial<InventorySave>;
  const equipped = emptyEquipped();
  if (Array.isArray(o.equipped)) {
    for (let i = 0; i < 5; i++) {
      const r = cleanRune(o.equipped[i]);
      if (r && r.type === i + 1) equipped[i] = r;
    }
  }
  const quick = defaultQuick();
  if (Array.isArray(o.quick)) {
    for (let i = 0; i < quick.length; i++) {
      const q = o.quick[i] as Partial<QuickSlot> | undefined;
      if (q && isId(q.id) && CONSUMABLE_IDS.includes(q.id)) quick[i] = { id: q.id, auto: !!q.auto };
    }
  }
  return { inv: { bag: cleanSlots(o.bag, INVENTORY.bagSize), storage: cleanSlots(o.storage, INVENTORY.storageSize) }, equipped, quick };
}
