import json, sys
from PIL import Image
d = json.load(open('/tmp/final.json'))
scale = int(sys.argv[2]) if len(sys.argv) > 2 else 8
only = sys.argv[3].split(',') if len(sys.argv) > 3 else None
keys = [k for k in d if (not only or k.split('-')[0] in only)]
bg = (59, 74, 94)
W = sum(d[k]['w'] * scale + 12 for k in keys) + 12
H = max(d[k]['h'] for k in keys) * scale + 24
im = Image.new('RGB', (W, H), bg)
x = 12
for k in keys:
    s = d[k]
    for i, c in enumerate(s['px']):
        if c is None: continue
        px, py = i % s['w'], i // s['w']
        col = ((c >> 16) & 255, (c >> 8) & 255, c & 255)
        for dy in range(scale):
            for dx in range(scale):
                im.putpixel((x + px * scale + dx, 12 + py * scale + dy), col)
    x += s['w'] * scale + 12
im.save(sys.argv[1])
