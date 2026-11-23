// Renderiza as propostas do dragão final fora do Phaser: JSON → PNG (via tools/render-final.py)
import { FINAL_VARIANTS, OLD_VARIANTS, FINAL_POSES } from '../src/art/dragonFinal';
import { writeFileSync } from 'node:fs';
const out: Record<string, { w: number; h: number; px: (number | null)[] }> = {};
for (const v of [...OLD_VARIANTS, ...FINAL_VARIANTS]) for (const p of FINAL_POSES) {
  const art = v.draw(p);
  out[`${v.id}-${p}`] = { w: art.w, h: art.h, px: art.pixels() };
}
writeFileSync('/tmp/final.json', JSON.stringify(out));
console.log(Object.keys(out).join(','));
