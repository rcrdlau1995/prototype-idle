import { ITEM_ART } from '../src/art/items';
import { writeFileSync } from 'node:fs';
const out: Record<string, { w: number; h: number; px: (number | null)[] }> = {};
for (const [k, f] of Object.entries(ITEM_ART)) { const a = f(); out[k] = { w: a.w, h: a.h, px: a.pixels() }; }
writeFileSync('/tmp/items.json', JSON.stringify(out));
