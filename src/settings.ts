// Configurações do jogador (salvas no navegador, separadas do progresso).
const KEY = 'dragon-idle-settings-v1';

export interface Settings {
  sfx: boolean;
  music: boolean;
}

export function loadSettings(): Settings {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { sfx: d.sfx ?? true, music: d.music ?? false };
  } catch {
    return { sfx: true, music: false };
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sem save */
  }
}
