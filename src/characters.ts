// Personagens jogáveis (lógica pura). Cada um tem o próprio nível, XP e runas equipadas.
// Ouro, talentos, inventário e mapa são compartilhados.
import { Equipped, emptyEquipped, sanitizeInventory } from './items';

export type CharacterId = 'ember' | 'shade';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  desc: string;
  /** textura do retrato (forma 0) */
  portrait: string;
}

export const CHARACTERS: CharacterDef[] = [
  { id: 'ember', name: 'Dragão Brasa', desc: 'O dragão laranja. Sopra fogo e arranha.', portrait: 'dragon0-walk1' },
  { id: 'shade', name: 'Dragão Sombrio', desc: 'Um dragão azul-noite, de olhos dourados.', portrait: 'dk0-idle0' },
];

export const DEFAULT_CHARACTER: CharacterId = 'ember';

export const characterById = (id: string): CharacterDef => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];

/** Lê o personagem salvo; ids desconhecidos voltam ao padrão. */
export function sanitizeCharacter(raw: unknown): CharacterId {
  return CHARACTERS.some((c) => c.id === raw) ? (raw as CharacterId) : DEFAULT_CHARACTER;
}

/** O que pertence a cada personagem. */
export interface CharState {
  level: number;
  xp: number;
  equipped: Equipped;
}
export type Roster = Record<CharacterId, CharState>;

export const freshCharState = (): CharState => ({ level: 1, xp: 0, equipped: emptyEquipped() });

export function emptyRoster(): Roster {
  return { ember: freshCharState(), shade: freshCharState() };
}

function cleanState(raw: unknown): CharState {
  const o = (raw ?? {}) as Partial<CharState>;
  const level = typeof o.level === 'number' && Number.isFinite(o.level) ? Math.max(1, Math.floor(o.level)) : 1;
  const xp = typeof o.xp === 'number' && Number.isFinite(o.xp) ? Math.max(0, Math.floor(o.xp)) : 0;
  return { level, xp, equipped: sanitizeInventory({ equipped: o.equipped }).equipped };
}

/**
 * Lê o elenco salvo. Save antigo (um nível/XP/runas só, compartilhados) vira o do personagem
 * que estava ativo; os outros começam do zero.
 */
export function sanitizeRoster(raw: unknown, legacy: { level: number; xp: number; equipped: unknown; active: CharacterId }): Roster {
  const roster = emptyRoster();
  if (raw && typeof raw === 'object') {
    for (const c of CHARACTERS) roster[c.id] = cleanState((raw as Record<string, unknown>)[c.id]);
    return roster;
  }
  roster[legacy.active] = cleanState({ level: legacy.level, xp: legacy.xp, equipped: legacy.equipped });
  return roster;
}
