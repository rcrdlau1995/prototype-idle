import { describe, expect, it } from 'vitest';
import { BATTLE, actionInterval, damage } from '../src/battle';
import { HUNTS, TUTORIAL, TUTORIAL_GIFT_WAVES, huntById, huntSpecies, huntState, makeHuntWave, pickGift, waveLevel } from '../src/hunts';
import { BEATS, ELEMENT_ORDER, STARTERS, elementMultiplier, gainXp, speciesById, statsAt, xpToNext } from '../src/monsters';
import {
  FRAGMENTS_PER_STONE, MYTHIC, craftStone, evoChecks, fragmentDrop, fragmentKey, starLabel, starTier, stoneKey,
} from '../src/evolution';
import { sanitizeTeam, toggleTeam, Profile } from '../src/profile';

const fixed = (v: number) => () => v;

describe('elementos', () => {
  it('ciclo fecha: Fogo > Planta > Pedra > Raio > Água > Fogo', () => {
    let el = BEATS.fire;
    const seen = ['fire'];
    while (el !== 'fire') {
      seen.push(el);
      el = BEATS[el];
    }
    expect(seen).toEqual(['fire', 'plant', 'rock', 'thunder', 'water']);
    expect(new Set(seen)).toEqual(new Set(ELEMENT_ORDER));
  });

  it('vantagem, desvantagem e neutro', () => {
    expect(elementMultiplier('fire', 'plant')).toBe(1.25);
    expect(elementMultiplier('plant', 'fire')).toBe(0.8);
    expect(elementMultiplier('fire', 'thunder')).toBe(1);
    expect(elementMultiplier('water', 'water')).toBe(1);
  });

  it('dano: elemento a favor bate mais forte, defesa reduz, mínimo 1', () => {
    const neutral = damage(20, 1, 10, 'fire', 'thunder');
    expect(damage(20, 1, 10, 'fire', 'plant')).toBeGreaterThan(neutral);
    expect(damage(20, 1, 10, 'plant', 'fire')).toBeLessThan(neutral);
    expect(damage(20, 1, 30, 'fire', 'thunder')).toBeLessThan(neutral);
    expect(damage(1, 0.1, 999, 'fire', 'water')).toBe(1);
  });
});

describe('ritmo e XP', () => {
  it('mais velocidade = ações mais rápidas', () => {
    expect(actionInterval(14)).toBeLessThan(actionInterval(5));
  });

  it('XP sobe de nível e guarda a sobra', () => {
    const m = { uid: 'a', species: 'bode-chamas', level: 1, xp: 0, stars: 3, evo: 0 };
    expect(gainXp(m, xpToNext(1) + 5)).toBe(1);
    expect(m.level).toBe(2);
    expect(m.xp).toBe(5);
    expect(gainXp(m, 1000)).toBeGreaterThan(1);
  });

  it('status crescem com o nível', () => {
    const sp = speciesById('tigre-eletrico')!;
    expect(statsAt(sp, 10).hp).toBeGreaterThan(statsAt(sp, 1).hp);
  });
});

describe('hunts', () => {
  const none = { tutorialDone: false, cleared: [] as string[] };
  const afterTutorial = { tutorialDone: true, cleared: ['tutorial'] };

  it('tem tutorial + 3 faixas de nível pra cada um dos 5 elementos', () => {
    expect(HUNTS[0]).toBe(TUTORIAL);
    expect(HUNTS).toHaveLength(1 + 3 * 5);
    expect(huntById('water-2')).toMatchObject({ element: 'water', min: 11, max: 20 });
  });

  it('antes do tutorial só o tutorial abre', () => {
    for (const h of HUNTS) expect(huntState(h, none).state).toBe(h === TUTORIAL ? 'open' : 'locked');
  });

  it('o tutorial libera todas as Nv 1–10; a faixa seguinte pede vencer a anterior', () => {
    for (const h of HUNTS.filter((x) => x.tier === 1)) expect(huntState(h, afterTutorial).state).toBe('open');
    expect(huntState(TUTORIAL, afterTutorial).state).toBe('done');
    expect(huntState(huntById('fire-2')!, afterTutorial).state).toBe('locked');
    expect(huntState(huntById('fire-2')!, { tutorialDone: true, cleared: ['fire-1'] }).state).toBe('open');
    expect(huntState(huntById('water-2')!, { tutorialDone: true, cleared: ['fire-1'] }).state).toBe('locked');
  });

  it('hunt de elemento só tem monstros daquele elemento', () => {
    for (const h of HUNTS.filter((x) => x.element)) {
      for (let w = 1; w <= BATTLE.wavesPerHunt; w++) {
        for (const m of makeHuntWave(h, w, 'fire', Math.random)) expect(m.species.element).toBe(h.element);
      }
    }
  });

  it('10 lutas: nível sobe do mínimo ao máximo e a 10ª é um chefe sozinho', () => {
    const h = huntById('rock-2')!;
    expect(waveLevel(h, 1)).toBe(11);
    expect(waveLevel(h, 10)).toBe(20);
    const boss = makeHuntWave(h, 10, null, fixed(0.3));
    expect(boss).toHaveLength(1);
    expect(boss[0].boss).toBe(true);
  });

  it('tutorial: 1 inimigo por luta no começo, sem o elemento que tem vantagem sobre o inicial', () => {
    for (let w = 1; w <= 6; w++) expect(makeHuntWave(TUTORIAL, w, 'plant', Math.random)).toHaveLength(1);
    const els = huntSpecies(TUTORIAL, 'plant').map((s) => s.element);
    expect(els).not.toContain('fire'); // fogo vence planta
    expect(els).not.toContain('plant');
    expect(TUTORIAL_GIFT_WAVES).toEqual([5, 10]);
  });

  it('presente: sempre um elemento que o jogador ainda não tem', () => {
    const first = pickGift(['panda-bambu'], fixed(0.99))!;
    expect(first.element).not.toBe('plant');
    const second = pickGift(['panda-bambu', first.id], fixed(0))!;
    expect(['plant', first.element]).not.toContain(second.element);
  });

  it('todos os iniciais são 3 estrelas', () => {
    for (const id of Object.values(STARTERS)) expect(speciesById(id)!.stars).toBe(3);
  });
});

describe('time', () => {
  const profile = (): Profile => ({
    name: 'T', introDone: true, starter: 'bode-chamas', gold: 0, gems: 0, tutorialDone: false, tutorialGifts: 0, cleared: [], items: {}, team: [],
    monsters: ['a', 'b', 'c', 'd'].map((uid) => ({ uid, species: 'bode-chamas', level: 1, xp: 0, stars: 3, evo: 0 })),
  });

  it('limpa uids inválidos e repetidos, máximo 3, nunca vazio', () => {
    const p = profile();
    expect(sanitizeTeam(['x', 'a', 'a', 'b', 'c', 'd'], p)).toEqual(['a', 'b', 'c']);
    expect(sanitizeTeam([], p)).toEqual(['a']);
  });

  it('põe e tira do time, respeitando o limite e o mínimo de 1', () => {
    const p = profile();
    p.team = ['a'];
    expect(toggleTeam(p, 'a')).toBe(false); // último não sai
    expect(toggleTeam(p, 'b')).toBe(true);
    expect(toggleTeam(p, 'c')).toBe(true);
    expect(toggleTeam(p, 'd')).toBe(false); // cheio
    expect(toggleTeam(p, 'b')).toBe(true);
    expect(p.team).toEqual(['a', 'c']);
  });
});

describe('estrelas e evolução', () => {
  it('6 de ouro → platina → suprema, até 6 supremas', () => {
    expect(starTier(6)).toMatchObject({ count: 6, name: 'ouro' });
    expect(starTier(7)).toMatchObject({ count: 1, name: 'platina' });
    expect(starTier(12)).toMatchObject({ count: 6, name: 'platina' });
    expect(starTier(13)).toMatchObject({ count: 1, name: 'suprema' });
    expect(starTier(99)).toMatchObject({ count: 6, name: 'suprema' });
    expect(starLabel(12)).toBe('6★ platina');
  });

  it('30 fragmentos viram 1 pedra do elemento', () => {
    const items = { [fragmentKey('fire')]: 65 };
    expect(craftStone(items, 'fire')).toBe(true);
    expect(craftStone(items, 'fire')).toBe(true);
    expect(craftStone(items, 'fire')).toBe(false);
    expect(items[stoneKey('fire')]).toBe(2);
    expect(items[fragmentKey('fire')]).toBe(65 - 2 * FRAGMENTS_PER_STONE);
  });

  it('drop de fragmento: 30% de 1 na Nv 1–10, mais nas faixas altas', () => {
    expect(fragmentDrop(1, fixed(0.29))).toBe(1);
    expect(fragmentDrop(1, fixed(0.31))).toBe(0);
    expect(fragmentDrop(3, fixed(0.1))).toBeGreaterThan(fragmentDrop(1, fixed(0.1)));
  });

  it('1ª evolução: 6★ ouro + 1 pedra; final: 6★ platina + 30 pedras + 1 mítica', () => {
    const sp = speciesById('bode-chamas')!;
    const m = { uid: 'a', species: sp.id, level: 1, xp: 0, stars: 3, evo: 0 };
    const items = { [stoneKey('fire')]: 1 };
    let [first, final] = evoChecks(m, sp, items);
    expect(first.ready).toBe(false); // falta estrela
    m.stars = 6;
    [first, final] = evoChecks(m, sp, items);
    expect(first.ready).toBe(true);
    expect(final.ready).toBe(false);
    m.evo = 1;
    m.stars = 12;
    items[stoneKey('fire')] = 30;
    items[MYTHIC] = 1;
    [first, final] = evoChecks(m, sp, items);
    expect(first.done).toBe(true);
    expect(final.ready).toBe(true);
  });
});
