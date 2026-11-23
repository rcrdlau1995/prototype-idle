import { describe, expect, it } from 'vitest';
import { emptyBestiary, nextStarAt, starsFor } from '../src/bestiary';

describe('bestiário', () => {
  it('estrelas: 100 bronze, 500 duas de prata, 1000 três de ouro', () => {
    expect(starsFor(0)).toEqual({ stars: 0, kind: null });
    expect(starsFor(99)).toEqual({ stars: 0, kind: null });
    expect(starsFor(100)).toEqual({ stars: 1, kind: 'bronze' });
    expect(starsFor(499)).toEqual({ stars: 1, kind: 'bronze' });
    expect(starsFor(500)).toEqual({ stars: 2, kind: 'silver' });
    expect(starsFor(1000)).toEqual({ stars: 3, kind: 'gold' });
    expect(starsFor(50000)).toEqual({ stars: 3, kind: 'gold' });
  });
  it('próxima estrela', () => {
    expect(nextStarAt(0)).toBe(100);
    expect(nextStarAt(100)).toBe(500);
    expect(nextStarAt(999)).toBe(1000);
    expect(nextStarAt(1000)).toBeNull();
  });
  it('começa zerado pros 3 monstros', () => {
    const b = emptyBestiary();
    expect(Object.keys(b).sort()).toEqual(['imp', 'skeleton', 'slime']);
    expect(b.slime.kills).toBe(0);
  });
});
