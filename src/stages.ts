// Estágios do mundo 1: progresso, desbloqueio e números por dificuldade (lógica pura, testada em tests/stages.test.ts).
import { DIFFICULTIES, STAGE_DEFS, StageDef } from './config';
import { RuneType } from './items';

export type Difficulty = 1 | 2 | 3;
export const DIFFICULTY_IDS: Difficulty[] = [1, 2, 3];
export const STAGES: StageDef[] = STAGE_DEFS;

export interface Progress {
  /** por estágio ("1-1"): quais dificuldades já foram vencidas [fácil, normal, difícil] */
  cleared: Record<string, [boolean, boolean, boolean]>;
}
export interface StageChoice {
  index: number; // 0…4
  difficulty: Difficulty;
}

export const emptyProgress = (): Progress => ({ cleared: {} });
export const defaultChoice = (): StageChoice => ({ index: 0, difficulty: 1 });

export const stageAt = (i: number): StageDef => STAGES[Math.max(0, Math.min(STAGES.length - 1, i))];

export function isCleared(p: Progress, index: number, d: Difficulty): boolean {
  return !!p.cleared[STAGES[index].id]?.[d - 1];
}

/** Terminou a jornada inteira (os 5 estágios) nessa dificuldade? */
export function journeyDone(p: Progress, d: Difficulty): boolean {
  return STAGES.every((_, i) => isCleared(p, i, d));
}

/** Fácil sempre livre. Normal só depois de vencer os 5 estágios no Fácil; Difícil, depois do Normal. */
export function isDifficultyUnlocked(p: Progress, d: Difficulty): boolean {
  return d === 1 || journeyDone(p, (d - 1) as Difficulty);
}

/** Dentro de uma dificuldade, o 1º estágio é livre e cada próximo abre ao vencer o anterior (na mesma dificuldade). */
export function isUnlocked(p: Progress, index: number, d: Difficulty = 1): boolean {
  if (index < 0 || index >= STAGES.length || !isDifficultyUnlocked(p, d)) return false;
  return index === 0 || isCleared(p, index - 1, d);
}

/** Quantas dificuldades já foram vencidas (0…3 estrelas). */
export function starsOf(p: Progress, index: number): number {
  return (p.cleared[STAGES[index].id] ?? []).filter(Boolean).length;
}

/** Resultado de vencer um estágio: o que foi liberado por causa disso. */
export interface Unlocked {
  stage: number | null; // próximo estágio (na mesma dificuldade)
  difficulty: Difficulty | null; // próxima dificuldade (jornada completa)
}

export function markCleared(p: Progress, index: number, d: Difficulty): Unlocked {
  const stageBefore = index + 1 < STAGES.length ? isUnlocked(p, index + 1, d) : true;
  const diffBefore = d < 3 ? isDifficultyUnlocked(p, (d + 1) as Difficulty) : true;
  const row = p.cleared[STAGES[index].id] ?? [false, false, false];
  row[d - 1] = true;
  p.cleared[STAGES[index].id] = row;
  return {
    stage: !stageBefore && isUnlocked(p, index + 1, d) ? index + 1 : null,
    difficulty: !diffBefore && d < 3 && isDifficultyUnlocked(p, (d + 1) as Difficulty) ? ((d + 1) as Difficulty) : null,
  };
}

/** Libera tudo (usado pelo botão de testes). */
export function unlockAll(p: Progress) {
  STAGES.forEach((s) => (p.cleared[s.id] = [true, true, true]));
}

export const monsterPower = (index: number, d: Difficulty) => stageAt(index).power[d - 1];
export const stageRewardMul = (index: number, d: Difficulty) => stageAt(index).rewardMul * DIFFICULTIES[d - 1].rewardMul;
export const stageRuneType = (index: number) => stageAt(index).rune as RuneType;
export const stageLabel = (index: number, d: Difficulty) => `${stageAt(index).id} ${DIFFICULTIES[d - 1].name}`;

const isDiff = (x: unknown): x is Difficulty => x === 1 || x === 2 || x === 3;

/** Lê o que veio do localStorage sem confiar em nada. */
export function sanitizeProgress(raw: unknown): { progress: Progress; choice: StageChoice } {
  const o = (raw ?? {}) as { cleared?: Record<string, unknown>; index?: unknown; difficulty?: unknown };
  const progress = emptyProgress();
  if (o.cleared && typeof o.cleared === 'object') {
    for (const s of STAGES) {
      const row = (o.cleared as Record<string, unknown>)[s.id];
      if (Array.isArray(row)) progress.cleared[s.id] = [!!row[0], !!row[1], !!row[2]];
    }
  }
  const idx = typeof o.index === 'number' && Number.isInteger(o.index) ? Math.max(0, Math.min(STAGES.length - 1, o.index)) : 0;
  const d: Difficulty = isDiff(o.difficulty) ? o.difficulty : 1;
  const choice: StageChoice = isUnlocked(progress, idx, d) ? { index: idx, difficulty: d } : defaultChoice();
  return { progress, choice };
}
