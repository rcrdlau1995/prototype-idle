// Lógica dos biomas (sem Phaser, pra poder testar)
export type Biome = 'forest' | 'stone' | 'ice' | 'desert' | 'volcano';
export const BIOMES: Biome[] = ['forest', 'stone', 'ice', 'desert', 'volcano'];
export const BIOME_NAMES: Record<Biome, string> = {
  forest: 'Floresta',
  stone: 'Pedreira',
  ice: 'Gelo e Neve',
  desert: 'Deserto',
  volcano: 'Vulcão',
};

/** Sorteia um bioma diferente do atual. */
export function nextBiome(current: Biome): Biome {
  const options = BIOMES.filter((b) => b !== current);
  return options[Math.floor(Math.random() * options.length)];
}
