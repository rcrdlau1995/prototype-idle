// Save simples no navegador (localStorage). Se o navegador bloquear, o jogo segue sem salvar.
const KEY = 'dragon-idle-save-v2';

export interface SaveData {
  level: number;
  xp: number;
  gold: number;
  phase?: number; // (saves antigos)
  character?: string;
  chars?: Record<string, { level: number; xp: number; equipped: unknown }>; // nível, XP e runas de cada personagem
  autoAdvance?: boolean;
  stage?: { index: number; difficulty: number };
  progress?: { cleared: Record<string, boolean[]> };
  totalKills: number;
  deaths: number;
  talents?: Record<string, number>;
  biome?: string;
  bestiary?: Record<string, { kills: number; golden: number; boss: number }>;
  inv?: unknown; // inventário, runas equipadas e atalhos (validado ao carregar)
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (typeof d.level !== 'number') return null;
    return d as SaveData;
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* sem save neste navegador */
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignora */
  }
}
