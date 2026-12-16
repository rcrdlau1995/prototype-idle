// Perfil do jogador (fora da luta): se já falou com o Doutor, qual o monstro inicial, gemas.
// Fica separado do save da jornada (src/save.ts).
import { clearSave } from './save';

const KEY = 'prototype-idle-profile-v1';

export interface Profile {
  name: string;
  introDone: boolean; // já recebeu o primeiro monstro do Doutor
  starter: string | null; // id do monstro inicial (por enquanto, um personagem de characters.ts)
  gems: number;
}

const fresh = (): Profile => ({ name: 'Treinador', introDone: false, starter: null, gems: 0 });

/** Lê o perfil. Se não existir, é um jogo novo: começa sem nenhum recurso (zera o save da jornada). */
export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<Profile>;
      return {
        name: typeof d.name === 'string' && d.name ? d.name : 'Treinador',
        introDone: d.introDone === true,
        starter: typeof d.starter === 'string' ? d.starter : null,
        gems: typeof d.gems === 'number' && d.gems >= 0 ? d.gems : 0,
      };
    }
  } catch {
    /* sem perfil neste navegador */
  }
  const p = fresh();
  clearSave();
  saveProfile(p);
  return p;
}

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* sem save neste navegador */
  }
}
