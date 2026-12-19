// Perfil do jogador (fora da luta): se já falou com o Doutor, o monstro inicial, a coleção, gemas.
// Fica separado do save da jornada (src/save.ts).
import { clearSave } from './save';
import { OwnedMonster, speciesById } from './monsters';
import { BATTLE } from './battle';
import { Items, MAX_STARS } from './evolution';

const KEY = 'prototype-idle-profile-v1';

export interface Profile {
  name: string;
  introDone: boolean; // já recebeu o primeiro monstro do Doutor
  starter: string | null; // espécie do monstro inicial (src/monsters.ts)
  monsters: OwnedMonster[]; // a coleção
  team: string[]; // uids dos monstros do time (até 3), na ordem: o 1º vai na frente
  gold: number;
  gems: number;
  tutorialDone: boolean; // venceu a hunt tutorial (libera as hunts Nv 1–10)
  tutorialGifts: number; // quantos monstros o tutorial já deu (0–2)
  cleared: string[]; // hunts vencidas até a luta 10 (src/hunts.ts)
  items: Items; // fragmentos e pedras (src/evolution.ts)
}

const fresh = (): Profile => ({
  name: 'Treinador', introDone: false, starter: null, monsters: [], team: [], gold: 0, gems: 0,
  tutorialDone: false, tutorialGifts: 0, cleared: [], items: {},
});

const num = (v: unknown, min: number, def: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : def);

function sanitizeMonsters(raw: unknown): OwnedMonster[] {
  if (!Array.isArray(raw)) return [];
  const out: OwnedMonster[] = [];
  for (const m of raw) {
    if (!m || typeof m !== 'object') continue;
    const r = m as Partial<OwnedMonster>;
    if (typeof r.species !== 'string' || !speciesById(r.species)) continue;
    out.push({
      uid: typeof r.uid === 'string' && r.uid ? r.uid : newUid(),
      species: r.species,
      level: num(r.level, 1, 1),
      xp: num(r.xp, 0, 0),
      stars: Math.min(MAX_STARS, num(r.stars, 1, speciesById(r.species)!.stars)),
      evo: Math.min(2, num(r.evo, 0, 0)),
    });
  }
  return out;
}

function sanitizeItems(raw: unknown): Items {
  const out: Items = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
  }
  return out;
}

/** Lê o perfil. Se não existir, é um jogo novo: começa sem nenhum recurso (zera o save da jornada). */
export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<Profile>;
      const p: Profile = {
        name: typeof d.name === 'string' && d.name ? d.name : 'Treinador',
        introDone: d.introDone === true,
        starter: typeof d.starter === 'string' && speciesById(d.starter) ? d.starter : null,
        monsters: sanitizeMonsters(d.monsters),
        team: [],
        gold: num(d.gold, 0, 0),
        gems: num(d.gems, 0, 0),
        tutorialDone: d.tutorialDone === true,
        tutorialGifts: Math.min(2, num(d.tutorialGifts, 0, 0)),
        cleared: Array.isArray(d.cleared) ? d.cleared.filter((c): c is string => typeof c === 'string') : [],
        items: sanitizeItems(d.items),
      };
      p.team = sanitizeTeam(d.team, p);
      // perfis antigos (inicial era o dragão): o Doutor pergunta o elemento de novo
      if (p.introDone && !p.starter) p.introDone = false;
      return p;
    }
  } catch {
    /* sem perfil neste navegador */
  }
  const p = fresh();
  clearSave();
  saveProfile(p);
  return p;
}

/** Apaga o perfil (dev: volta o jogo pro começo). O próximo loadProfile cria um novo. */
export function resetProfile() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignora */
  }
}

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* sem save neste navegador */
  }
}

export function newUid(): string {
  return `m${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** Dá um monstro novo pro jogador (nível 1). Se o time tiver vaga, ele entra. */
export function addMonster(p: Profile, species: string): OwnedMonster {
  const m: OwnedMonster = { uid: newUid(), species, level: 1, xp: 0, stars: speciesById(species)?.stars ?? 1, evo: 0 };
  p.monsters.push(m);
  if (p.team.length < BATTLE.teamSize) p.team.push(m.uid);
  return m;
}

/** Time válido: só uids que existem, sem repetir, no máximo 3; vazio → o primeiro monstro. */
export function sanitizeTeam(raw: unknown, p: Profile): string[] {
  const owned = new Set(p.monsters.map((m) => m.uid));
  const team = Array.isArray(raw) ? [...new Set(raw.filter((u): u is string => typeof u === 'string' && owned.has(u)))] : [];
  if (!team.length && p.monsters.length) team.push(p.monsters[0].uid);
  return team.slice(0, BATTLE.teamSize);
}

/** Põe ou tira um monstro do time. Devolve false se o time estiver cheio (ou se tirar o último). */
export function toggleTeam(p: Profile, uid: string): boolean {
  const i = p.team.indexOf(uid);
  if (i >= 0) {
    if (p.team.length <= 1) return false; // o time não pode ficar vazio
    p.team.splice(i, 1);
    return true;
  }
  if (p.team.length >= BATTLE.teamSize) return false;
  p.team.push(uid);
  return true;
}

export const teamMonsters = (p: Profile): OwnedMonster[] =>
  p.team.map((u) => p.monsters.find((m) => m.uid === u)).filter((m): m is OwnedMonster => !!m);
