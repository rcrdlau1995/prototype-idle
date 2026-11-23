// Regras do bestiário (sem Phaser, pra poder testar).
import type { MonsterKind } from './config';

export interface BestiaryEntry {
  kills: number;
  golden: number;
  boss: number;
}
export type Bestiary = Record<MonsterKind, BestiaryEntry>;

/** 100 = 1 bronze, 500 = 2 prata, 1000 = 3 ouro. */
export const STAR_TIERS = [
  { kills: 100, stars: 1, kind: 'bronze' },
  { kills: 500, stars: 2, kind: 'silver' },
  { kills: 1000, stars: 3, kind: 'gold' },
] as const;

export function emptyBestiary(): Bestiary {
  return {
    slime: { kills: 0, golden: 0, boss: 0 },
    skeleton: { kills: 0, golden: 0, boss: 0 },
    imp: { kills: 0, golden: 0, boss: 0 },
  };
}

/** Quantas estrelas e de qual tipo (as de nível mais alto substituem as anteriores). */
export function starsFor(kills: number): { stars: number; kind: 'bronze' | 'silver' | 'gold' | null } {
  let r: { stars: number; kind: 'bronze' | 'silver' | 'gold' | null } = { stars: 0, kind: null };
  for (const t of STAR_TIERS) if (kills >= t.kills) r = { stars: t.stars, kind: t.kind };
  return r;
}

/** Quantos abates faltam pra próxima estrela (null = já tem as 3 de ouro). */
export function nextStarAt(kills: number): number | null {
  for (const t of STAR_TIERS) if (kills < t.kills) return t.kills;
  return null;
}
