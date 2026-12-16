import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

def load(n): return np.array(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'src',f'{n}.png')).convert('RGB'))

def mask_sheet1(a):
    r,g,b=[a[...,i].astype(int) for i in range(3)]
    mx=np.maximum(np.maximum(r,g),b); mn=np.minimum(np.minimum(r,g),b)
    bg=(mx<125)&(mx>45)&(g>=r-2)&((b-r)<30)&((mx-mn)<45)
    return ~bg

def mask_sheet3(a):
    r,g,b=[a[...,i].astype(int) for i in range(3)]
    mx=np.maximum(np.maximum(r,g),b); mn=np.minimum(np.minimum(r,g),b)
    bg=(mx<90)&((mx-mn)<12)
    return ~bg

def clean(fg, keep=1, min_area=200, fill=True):
    fg=ndi.binary_opening(fg,iterations=1)
    fg=ndi.binary_closing(fg,iterations=2)
    lab,n=ndi.label(fg)
    if n==0: return fg
    sizes=ndi.sum(fg,lab,range(1,n+1))
    order=np.argsort(sizes)[::-1]
    out=np.zeros_like(fg)
    for k in order[:keep]:
        if sizes[k]>=min_area: out|=lab==(k+1)
    if fill: out=ndi.binary_fill_holes(out)
    return out

def crop_rgba(a, fg, box):
    x0,y0,x1,y1=box
    sub=a[y0:y1,x0:x1]; m=fg[y0:y1,x0:x1]
    ys,xs=np.where(m)
    if len(ys)==0: return None
    y0b,y1b,x0b,x1b=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    rgba=np.dstack([sub,(m*255).astype(np.uint8)])[y0b:y1b,x0b:x1b]
    return Image.fromarray(rgba,'RGBA')
