#!/usr/bin/env python3
"""Low-bitrate static sticker encoder. Standard WebP and SVG; no browser extension."""
import argparse, base64, hashlib, io, json, math
from pathlib import Path
from PIL import Image, ImageChops, ImageOps

def sample(path, height):
    with Image.open(path) as source:
        im = ImageOps.exif_transpose(source).convert('RGBA')
        bg = Image.new('RGBA', im.size, 'white')
        bg.alpha_composite(im)
        im = bg.convert('RGB')
    return im.resize((max(1, round(im.width*height/im.height)), height), Image.Resampling.LANCZOS)

def encode(im, q):
    out = io.BytesIO()
    im.save(out, 'WEBP', quality=q, method=6)
    return out.getvalue()

def psnr(im, raw):
    with Image.open(io.BytesIO(raw)) as decoded:
        diff = ImageChops.difference(im, decoded.convert('RGB'))
        mse = sum((i%256)**2*n for i,n in enumerate(diff.histogram()))/(im.width*im.height*3)
    return None if mse == 0 else round(10*math.log10(255**2/mse), 3)

def describe(raw, display_height):
    with Image.open(io.BytesIO(raw)) as im:
        w,h = im.size
    return dict(format='webp', width=w, height=h, display_width=max(1,round(w*display_height/h)), display_height=display_height, bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest(), base64=base64.b64encode(raw).decode('ascii'))

def svg(d):
    w,h,dw,dh = (d[k] for k in ('width','height','display_width','display_height'))
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{dw}" height="{dh}" viewBox="0 0 {w} {h}"><image width="{w}" height="{h}" href="data:image/webp;base64,{d["base64"]}"/></svg>'

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('--height',type=int,default=74,help='display height')
    p.add_argument('--sample-height',type=int,help='encoded height; defaults to display height')
    p.add_argument('--quality',type=int,default=12)
    p.add_argument('--budget',type=int,help='maximum WebP bytes; search qualities 0..100 and keep highest PSNR')
    p.add_argument('--format',choices=('json','svg','base64','uri','webp','sweep'),default='json')
    p.add_argument('-o','--output',type=Path)
    a = p.parse_args()
    if a.height<1 or (a.sample_height is not None and a.sample_height<1) or not 0<=a.quality<=100 or (a.budget is not None and a.budget<1): p.error('invalid dimensions, quality or budget')
    im = sample(a.source,a.sample_height or a.height)
    if a.format=='sweep':
        rows=[]
        for q in (0,5,10,12,15,20,30,50,75,90,100):
            raw=encode(im,q); rows.append(dict(quality=q,bytes=len(raw),psnr_db=psnr(im,raw)))
        result=json.dumps(rows,indent=2)
    else:
        q=a.quality; raw=encode(im,q)
        if a.budget is not None:
            candidates=[]
            for q in range(101):
                b=encode(im,q)
                if len(b)<=a.budget:
                    s=psnr(im,b); candidates.append((float('inf') if s is None else s,q,b))
            if not candidates: p.error('no tested WebP fits budget')
            _,q,raw=max(candidates,key=lambda t:(t[0],-len(t[2]),t[1]))
        d=describe(raw,a.height); d.update(quality=q,psnr_db=psnr(im,raw))
        if a.format=='webp': result=raw
        elif a.format=='svg': result=svg(d)
        elif a.format=='base64': result=d['base64']
        elif a.format=='uri': result='data:image/webp;base64,'+d['base64']
        else: result=json.dumps(d,separators=(',',':'))
    if a.output:
        if isinstance(result,bytes): a.output.write_bytes(result)
        else: a.output.write_text(result+'\n',encoding='utf-8')
    elif isinstance(result,bytes): p.error('--format webp requires --output')
    else: print(result)

if __name__=='__main__': main()
