import { FX_RENDER } from '../src/art/fx';
import { writeFileSync } from 'node:fs';
const out: Record<string, { w: number; h: number; px: (number | null)[] }> = {};
for (const f of [0, 1]) {
  const a = FX_RENDER.fireball(f); out[`F-${f}`] = { w: a.w, h: a.h, px: a.pixels() };
  const u = FX_RENDER.ultimate(f); out[`U-${f}`] = { w: u.w, h: u.h, px: u.pixels() };
}
writeFileSync('/tmp/fx.json', JSON.stringify(out));
