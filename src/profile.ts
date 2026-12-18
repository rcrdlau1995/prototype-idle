// Perfil do jogador (fora da luta): se já falou com o Doutor, o monstro inicial, a coleção, gemas.
// Fica separado do save da jornada (src/save.ts).
import { clearSave } from './save';
import { OwnedMonster, speciesById } from './monsters';

const KEY = 'prototype-idle-profile-v1';

export interface Profile {
  name: string;
  introDone: boolean; // já recebeu o primeiro monstro do Doutor
  starter: string | null; // espécie do monstro inicial (src/monsters.ts)
  monsters: OwnedMonster[]; // a coleção
  gems: number;
}

const fresh = (): Profile => ({ name: 'Treinador', introDone: false, starter: null, monsters: [], gems: 0 });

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
      level: typeof r.level === 'number' && r.level >= 1 ? Math.floor(r.level) : 1,
    });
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
        gems: typeof d.gems === 'number' && d.gems >= 0 ? d.gems : 0,
      };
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

/** Dá um monstro novo pro jogador (nível 1). */
export function addMonster(p: Profile, species: string): OwnedMonster {
  const m: OwnedMonster = { uid: newUid(), species, level: 1 };
  p.monsters.push(m);
  return m;
}
