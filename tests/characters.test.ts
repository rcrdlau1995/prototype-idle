import { describe, expect, it } from 'vitest';
import { CHARACTERS, DEFAULT_CHARACTER, characterById, emptyRoster, sanitizeCharacter, sanitizeRoster } from '../src/characters';

describe('personagens', () => {
  it('os dois vêm liberados e o padrão é o Dragão Brasa', () => {
    expect(CHARACTERS.map((c) => c.id)).toEqual(['ember', 'shade']);
    expect(DEFAULT_CHARACTER).toBe('ember');
  });
  it('id salvo inválido volta pro padrão', () => {
    expect(sanitizeCharacter('shade')).toBe('shade');
    expect(sanitizeCharacter('xyz')).toBe('ember');
    expect(sanitizeCharacter(undefined)).toBe('ember');
    expect(characterById('???').id).toBe('ember');
  });

  it('save antigo: nível, XP e runas viram do personagem ativo e o outro começa do zero', () => {
    const eq = [{ type: 1, value: 7 }, null, null, null, null];
    const r = sanitizeRoster(undefined, { level: 59, xp: 12, equipped: eq, active: 'shade' });
    expect(r.shade.level).toBe(59);
    expect(r.shade.xp).toBe(12);
    expect(r.shade.equipped[0]?.value).toBe(7);
    expect(r.ember).toEqual(emptyRoster().ember);
  });
  it('save novo: cada personagem guarda o próprio nível e runas', () => {
    const raw = {
      ember: { level: 30, xp: 4, equipped: [null, { type: 2, value: 9 }, null, null, null] },
      shade: { level: 5, xp: 0, equipped: [{ type: 1, value: 3, rarity: 'green' }, null, null, null, null] },
    };
    const r = sanitizeRoster(raw, { level: 1, xp: 0, equipped: [], active: 'ember' });
    expect(r.ember.level).toBe(30);
    expect(r.ember.equipped[1]?.value).toBe(9);
    expect(r.shade.level).toBe(5);
    expect(r.shade.equipped[0]?.rarity).toBe('green');
  });
  it('dados estragados viram nível 1 e sem runas', () => {
    const r = sanitizeRoster({ ember: { level: 'x', xp: -5, equipped: [{ type: 3, value: 999 }] }, shade: null }, { level: 1, xp: 0, equipped: [], active: 'ember' });
    expect(r.ember.level).toBe(1);
    expect(r.ember.xp).toBe(0);
    expect(r.ember.equipped.every((e) => e === null)).toBe(true);
    expect(r.shade.level).toBe(1);
  });
});
