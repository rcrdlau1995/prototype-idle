"""Recorta os sprites do Dragão Sombrio das folhas do Lau.
Saída: src/assets/dk/*.png + src/art/darkDragon.ts (chaves, pontos de boca e efeitos).
"""
import sys, os, json, glob
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cut import *          # load, mask_sheet3, clean, crop_rgba
from PIL import Image
import numpy as np
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = ROOT + '/src/assets/dk'
TS = ROOT + '/src/art/darkDragon.ts'
OUTLINE = (20, 14, 38, 255)
os.makedirs(OUT, exist_ok=True)
for f in glob.glob(OUT + '/*'):
    os.remove(f)


# ------------------------------------------------------------------ utilidades
def cut(a, fg_fn, box, keep=1, min_area=60, drop=None, fill=False, region=None):
    x0, y0, x1, y1 = box
    fg = fg_fn(a)
    sub = fg[y0:y1, x0:x1].copy()
    if drop is not None:
        sub &= ~drop(a[y0:y1, x0:x1])
    if region is not None:
        sub &= region(*np.mgrid[y0:y1, x0:x1])
    m = clean(sub, keep=keep, min_area=min_area, fill=fill)
    full = np.zeros(fg.shape, bool)
    full[y0:y1, x0:x1] = m
    return crop_rgba(a, full, box)


def bleed(im):
    """Pinta os pixels transparentes com a cor do vizinho opaco mais próximo (evita halo escuro ao reduzir)."""
    a = np.array(im.convert('RGBA'))
    solid = a[..., 3] > 0
    if solid.all() or not solid.any(): return im
    idx = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    a[..., :3] = a[idx[0], idx[1], :3]
    return Image.fromarray(a, 'RGBA').convert('RGBA') if False else Image.fromarray(np.dstack([a[..., :3], np.array(im.split()[3])]), 'RGBA')


def resize(im, factor):
    im = bleed(im)
    w = max(1, round(im.width * factor))
    h = max(1, round(im.height * factor))
    rgb = im.convert('RGB').resize((w, h), Image.LANCZOS)
    al = im.split()[3].resize((w, h), Image.BOX)
    return rgb, al


def shared_palette(rgbs, colors):
    """Uma paleta só pra todos os quadros (evita piscar de cor entre eles)."""
    tw = sum(r.width for r in rgbs)
    th = max(r.height for r in rgbs)
    mosaic = Image.new('RGB', (tw, th), (0, 0, 0))
    x = 0
    for r in rgbs:
        mosaic.paste(r, (x, 0)); x += r.width
    return mosaic.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE)


def finish(rgb, al, pal, thr):
    q = rgb.quantize(palette=pal, dither=Image.NONE).convert('RGB').convert('RGBA')
    q.putalpha(al.point(lambda v: 255 if v > thr else 0))
    return q


def add_outline(im):
    a = np.array(im)
    al = a[..., 3] > 0
    pad = np.pad(al, 1)
    grown = ndi.binary_dilation(pad, structure=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))
    edge = grown & ~pad
    big = np.pad(a, ((1, 1), (1, 1), (0, 0)))
    big[edge] = OUTLINE
    return Image.fromarray(big, 'RGBA')


def body_anchor(im):
    """x do centro do corpo (ignora a fumacinha azul e as pontas)."""
    a = np.array(im)
    al = a[..., 3] > 0
    h = a.shape[0]
    rows = np.zeros_like(al)
    rows[int(h * 0.5):int(h * 0.92)] = True
    dark = (a[..., 2] < 150)  # fumacinha azul-clara fica de fora
    m = al & rows & dark
    xs = np.where(m)[1]
    return float(xs.mean()) if len(xs) else im.width / 2


def canvas(frames, anchor=True):
    """Todos no mesmo tamanho, pés no chão e corpo no mesmo x."""
    anchors = [body_anchor(f) if anchor else f.width / 2 for f in frames]
    left = max(anchors)
    right = max(f.width - a for f, a in zip(frames, anchors))
    W = int(np.ceil(left + right))
    H = max(f.height for f in frames)
    outs = []
    for f, a in zip(frames, anchors):
        c = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        c.paste(f, (int(round(left - a)), H - f.height), f)
        outs.append(c)
    return outs


def mouth_of(im):
    a = np.array(im)[..., 3] > 0
    H, W = a.shape
    ys = list(range(int(H * 0.12), int(H * 0.62)))
    cols = np.where(a[ys].any(axis=0))[0]
    rx = cols.max()
    band = np.where(a[:, max(0, rx - 2):rx + 1].any(axis=1))[0]
    band = band[(band >= ys[0]) & (band <= ys[-1])]
    return int(rx), int(band.mean())


def rotate_dead(im):
    r = im.rotate(-90, expand=True)
    return r.crop(r.getbbox())


meta = {}

# ============================================================== FORMA 0 (bebê)
S1 = HERE + '/src/s1'
def s1(r, c): return Image.open(f'{S1}/r{r}c{c}.png')

F0 = 40 / 195.0  # um fator só pra todos os quadros (nada muda de tamanho entre poses)
names0 = {}
for c in range(5): names0[f'idle{c}'] = (0, c)
for c in range(5): names0[f'walk{c}'] = (1, c)
names0.update({'attack': (2, 0), 'cast': (2, 2), 'ult': (2, 3), 'hurt': (3, 0), 'ko': (3, 1)})
dead0 = {'dead': (3, 2), 'dead2': (3, 3)}

rgb0, al0 = {}, {}
for n, (r, c) in {**names0, **dead0}.items():
    rgb0[n], al0[n] = resize(s1(r, c), F0)
pal0 = shared_palette(list(rgb0.values()), 48)
fin0 = {n: add_outline(finish(rgb0[n], al0[n], pal0, 110)) for n in rgb0}

stand = list(names0.keys())
cv = canvas([fin0[n] for n in stand])
for n, im in zip(stand, cv):
    im.save(f'{OUT}/dk0-{n}.png')
for n in dead0:
    fin0[n].save(f'{OUT}/dk0-{n}.png')
mx, my = mouth_of(cv[stand.index('cast')])
meta[0] = {'w': cv[0].width, 'h': cv[0].height, 'mouth': [mx, my], 'frames': stand + list(dead0)}
print('forma 0', meta[0]['w'], meta[0]['h'], 'boca', mx, my)

# ============================================== FORMAS 1 e 2 + efeitos (folha 3)
a3 = load('e3b545c0')
def bright(rgb):
    r, g, b = [rgb[..., i].astype(int) for i in range(3)]
    return (r > 215) & (g > 175) & (b < 170)

def mkbody(box, keep=2, drop=None, region=None):
    return cut(a3, mask_sheet3, box, keep=keep, drop=drop, region=region)

def mkfx(box, keep=4, region=None, only=None, fill=False):
    hot = lambda a: a[..., 0].astype(int) >= 120
    fg_fn = (lambda a: mask_sheet3(a) & hot(a)) if only is None else (lambda a: mask_sheet3(a) & hot(a) & only(a))
    return cut(a3, fg_fn, box, keep=keep, min_area=25, region=region, fill=fill)

def hot_origin(im):
    """x/y (0-1) do núcleo mais quente: de onde o efeito 'sai'."""
    a = np.array(im.convert('RGBA'))
    m = (a[..., 3] > 0) & (a[..., 0] > 235) & (a[..., 1] > 215) & (a[..., 2] > 90)
    ys, xs = np.where(m)
    if len(xs) < 4: return 0.7, 0.5
    return float(xs.mean() / im.width), float(ys.mean() / im.height)

def dropfire(x_min, y_min):
    def f(rgb):
        h, w = rgb.shape[:2]
        ys, xs = np.mgrid[0:h, 0:w]
        return ((xs + OFFX >= x_min) & (ys + OFFY >= y_min)) & (rgb[..., 0].astype(int) > 150)
    return f

fx_meta = {}
specs = {
    1: dict(target=58,
            idle=(18, 208, 162, 344),
            attack=dict(box=(188, 208, 340, 344), drop=lambda rgb: ndi.binary_dilation(bright(rgb), iterations=2), region=lambda ys, xs: xs <= 337),
            cast=(418, 208, 542, 344),
            ult=(676, 208, 802, 344),
            claw=dict(box=(300, 205, 392, 342), only=lambda a: (a[..., 0] > 205) & (a[..., 1] > 140) & (a[..., 2] < 175), region=lambda ys, xs: (xs >= 316) & ~((xs < 342) & (ys >= 262) & (ys <= 302)), fill=True),
            fire=dict(box=(538, 230, 658, 306)),
            head=dict(box=(802, 212, 1002, 334))),
    2: dict(target=72,
            idle=(8, 392, 178, 548),
            attack=None,
            cast=(405, 392, 556, 548),
            ult=(676, 392, 814, 548),
            claw=dict(box=(232, 388, 400, 548), region=lambda ys, xs: ((xs >= 318) | ((ys >= 510) & (xs >= 300)))),
            fire=dict(box=(546, 392, 672, 530)),
            head=dict(box=(806, 378, 1012, 545))),
    0: dict(target=40,
            claw=dict(box=(272, 54, 380, 154)),
            fire=dict(box=(536, 70, 644, 128)),
            head=dict(box=(783, 40, 994, 148))),
}

# fator = alvo / altura do corpo parado na folha (o mesmo vale pro efeito daquele estágio)
body_h = {0: 88.0}
for f in (1, 2):
    sp = specs[f]
    idle_raw = mkbody(sp['idle'])
    body_h[f] = float(idle_raw.height)
factors = {f: specs[f]['target'] / body_h[f] for f in (0, 1, 2)}
print('fatores', factors, body_h)

for f in (1, 2):
    sp = specs[f]
    raw = {'walk0': mkbody(sp['idle'])}
    if sp['attack']:
        raw['attack'] = mkbody(sp['attack']['box'], keep=1, drop=sp['attack']['drop'], region=sp['attack'].get('region'))
    else:
        raw['attack'] = raw['walk0']
    OFFX, OFFY = sp['cast'][0], sp['cast'][1]
    if f == 2:
        raw['cast'] = mkbody(sp['cast'], keep=1, region=lambda ys, xs: ~((xs >= 526) & (ys >= 455)))
    else:
        raw['cast'] = mkbody(sp['cast'])
    raw['ult'] = mkbody(sp['ult'])
    rg, al = {}, {}
    for n, im in raw.items():
        rg[n], al[n] = resize(im, factors[f])
    pal = shared_palette(list(rg.values()), 44)
    fin = {n: add_outline(finish(rg[n], al[n], pal, 110)) for n in rg}
    # o chão do desenho fica nos pés: alinha pelo corpo
    order = ['walk0', 'attack', 'cast', 'ult']
    cvs = canvas([fin[n] for n in order])
    for n, im in zip(order, cvs): im.save(f'{OUT}/dk{f}-{n}.png')
    mx, my = mouth_of(cvs[order.index('cast')])
    meta[f] = {'w': cvs[0].width, 'h': cvs[0].height, 'mouth': [mx, my], 'frames': order}
    print('forma', f, meta[f]['w'], meta[f]['h'], 'boca', mx, my)

# efeitos
for f in (0, 1, 2):
    sp = specs[f]
    fx_meta[f] = {}
    for kind, keep in (('claw', 6), ('fire', 8), ('head', 4)):
        d = sp[kind]
        im = mkfx(d['box'], keep=keep, region=d.get('region'), only=d.get('only'), fill=d.get('fill', False))
        rgb, al = resize(im, factors[f])
        pal = shared_palette([rgb], 40)
        fin = finish(rgb, al, pal, 70)
        fin.save(f'{OUT}/dkfx{f}-{kind}.png')
        ox, oy = hot_origin(im)
        fx_meta[f][kind] = {'w': fin.width, 'h': fin.height, 'ox': round(ox, 2), 'oy': round(oy, 2)}
    print('fx', f, fx_meta[f])

json.dump({'forms': meta, 'fx': fx_meta}, open(f'{OUT}/meta.json', 'w'), indent=1)

# ------------------------------------------------ TypeScript gerado
lines = ['// Sprites do Dragão Sombrio (feitos pelo Lau). Gerado por tools/dk-sprites/build.py: não edite à mão.', '']
imports, files = [], []
def reg(key, path):
    var = 'img_' + key.replace('-', '_')
    imports.append(f"import {var} from '../assets/dk/{path}';")
    files.append(f"  ['{key}', {var}],")
for p in sorted(os.listdir(OUT)):
    if p.endswith('.png'): reg(p[:-4], p)
lines += imports
lines += ['', '/** [chave da textura, arquivo embutido] de todos os quadros e efeitos. */', 'export const DK_FILES: [string, string][] = [', *files, '];', '']
lines.append('export interface DkForm {')
lines.append('  w: number;')
lines.append('  h: number;')
lines.append('  mouth: { x: number; y: number }; // boca na pose de magia (pixels do desenho)')
lines.append('  idle: string[]; // quadros parado (respiração)')
lines.append('  walk: string[]; // quadros de andar')
lines.append('  attack: string; // garrada')
lines.append('  cast: string; // bola de fogo')
lines.append('  ult: string; // cabeça de dragão')
lines.append('  hurt?: string;')
lines.append('  ko?: string;')
lines.append('  dead: string;')
lines.append('  fall?: boolean; // sem pose deitada: cai pra frente')
lines.append('  dead2?: string;')
lines.append('  sway: number; // balanço ao andar (graus), pra formas com 1 quadro só')
lines.append('}')
lines.append('')
lines.append('export interface DkFx { key: string; w: number; h: number; ox: number; oy: number }')
lines.append('')
lines.append('export const DK_FORMS: DkForm[] = [')
for f in (0, 1, 2):
    m = meta[f]
    if f == 0:
        idle = [f"'dk0-idle{c}'" for c in range(5)]
        walk = [f"'dk0-walk{c}'" for c in range(5)]
        extra = "hurt: 'dk0-hurt', ko: 'dk0-ko', dead2: 'dk0-dead2',"
        sway = 0
    else:
        idle = [f"'dk{f}-walk0'"]; walk = [f"'dk{f}-walk0'"]; extra = 'fall: true,'; sway = 3
    lines.append(f"  {{ w: {m['w']}, h: {m['h']}, mouth: {{ x: {m['mouth'][0]}, y: {m['mouth'][1]} }}, idle: [{', '.join(idle)}], walk: [{', '.join(walk)}], attack: 'dk{f}-attack', cast: 'dk{f}-cast', ult: 'dk{f}-ult', {extra} dead: '{'dk0-dead' if f == 0 else f'dk{f}-walk0'}', sway: {sway} }},")
lines.append('];')
lines.append('')
lines.append('/** Efeitos das skills de cada estágio (todos viram pra direita). */')
lines.append('export const DK_FX: Record<"claw" | "fire" | "head", DkFx>[] = [')
for f in (0, 1, 2):
    parts = []
    for k in ('claw', 'fire', 'head'):
        d = fx_meta[f][k]
        parts.append(f"{k}: {{ key: 'dkfx{f}-{k}', w: {d['w']}, h: {d['h']}, ox: {d['ox']}, oy: {d['oy']} }}")
    lines.append('  { ' + ', '.join(parts) + ' },')
lines.append('];')
open(TS, 'w').write('\n'.join(lines) + '\n')
print('ok', len(files), 'arquivos')
