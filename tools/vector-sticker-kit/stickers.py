#!/usr/bin/env python3
"""Offline sticker compiler; outputs standalone SVG + compact vector recipe."""
import argparse, hashlib, json, math, re, shutil
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
REGISTRY = ROOT / 'registry.json'
ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
PRESETS = {'micro': (18, 15, 10, 16, 13), 'inline': (36, 29, 12, 30, 25),
           'reaction': (108, 87, 20, 90, 75), 'large': (144, 118, 24, 240, 197)}
VERSION = 1

def read_registry():
    return json.loads(REGISTRY.read_text(encoding='utf-8'))

def dump(obj, path):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')

def safe_id(value):
    if not re.fullmatch(r'[a-zA-Z0-9_-]+', value):
        raise ValueError('Invalid sticker ID')
    return value

def num(x):
    return f'{x:.2f}'.rstrip('0').rstrip('.') or '0'

def compile_image(source, size, colors, dither=True):
    with Image.open(source) as im:
        im = ImageOps.exif_transpose(im).convert('RGBA')
        # Explicitly composite on white; transparent source support is not yet implemented.
        base = Image.new('RGBA', im.size, 'white')
        base.alpha_composite(im)
        im = base.convert('RGB').resize(size, Image.Resampling.LANCZOS)
        palette_img = im.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        indexed = im.quantize(palette=palette_img, dither=Image.Dither.FLOYDSTEINBERG if dither else Image.Dither.NONE)
        raw = indexed.getpalette()
        values = list(indexed.getdata())
        used = sorted(set(values))
        remap = {v:i for i,v in enumerate(used)}
        palette = ['#%02x%02x%02x'%tuple(raw[3*i:3*i+3]) for i in used]
        w,h=size
        rows = [''.join(ALPHABET[remap[v]] for v in values[y*w:(y+1)*w]) for y in range(h)]
    return {'version':VERSION, 'method':'curved-runs', 'width':w, 'height':h,
            'palette':palette,'rows':rows,'amplitude':0.12, 'dither':bool(dither)}

def make_paths(data):
    """Color runs become curved ribbons, with matching boundaries between rows."""
    w,h=data['width'],data['height']; a=data['amplitude']
    paths=[[] for _ in data['palette']]
    def edge_y(x,y):
        return y if y in (0,h) else y + a*math.sin(x*1.37+y*.83)
    def edge(x0,x1,y):
        xm=(x0+x1)/2; y0=edge_y(x0,y); y1=edge_y(x1,y)
        yc=2*edge_y(xm,y)-(y0+y1)/2
        return 'Q'+num(xm)+' '+num(yc)+' '+num(x1)+' '+num(y1)
    for y,row in enumerate(data['rows']):
        x=0
        while x<w:
            color=row[x]; start=x
            while x<w and row[x]==color: x+=1
            parts=['M'+num(start)+' '+num(edge_y(start,y))]
            # Each grid interval uses the same curve as its neighbour; no individual pixel boxes.
            parts.extend(edge(i,i+1,y) for i in range(start,x))
            parts.append('L'+num(x)+' '+num(edge_y(x,y+1)))
            parts.extend(edge(i,i-1,y+1) for i in range(x,start,-1))
            parts.append('Z')
            paths[ALPHABET.index(color)].append(''.join(parts))
    return [{'fill':color,'d':''.join(parts)} for color,parts in zip(data['palette'],paths) if parts]

def make_svg(data, paths=None, display=None):
    w,h=data['width'],data['height']; dw,dh=display or (w,h)
    paths=paths or make_paths(data)
    # Largest palette colour as background also avoids thin antialias gaps at shared edges.
    background=max(data['palette'],key=lambda c:sum(r.count(ALPHABET[data['palette'].index(c)]) for r in data['rows']))
    parts=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{dw}" height="{dh}" viewBox="0 0 {w} {h}">',f'<rect width="{w}" height="{h}" fill="{background}"/>']
    parts.extend(f'<path fill="{p["fill"]}" d="{p["d"]}"/>' for p in paths)
    return '\n'.join(parts+['</svg>'])+'\n'

def build_one(entry, names, dither):
    ident=safe_id(entry['id']); source=ROOT/entry['source']
    target=ROOT/'cache'/ident; target.mkdir(parents=True,exist_ok=True)
    sha=hashlib.sha256(source.read_bytes()).hexdigest(); stats={}
    for name in names:
        w,h,c,dw,dh=PRESETS[name]
        recipe=compile_image(source,(w,h),c,dither)
        recipe.update({'id':ident,'preset':name,'display':[dw,dh],'source_sha256':sha})
        paths=make_paths(recipe)
        compact=target/f'{name}.json'; svg=target/f'{name}.svg'
        dump(recipe,compact); svg.write_text(make_svg(recipe,paths,(dw,dh)),encoding='utf-8')
        stats[name]={'sampling':[w,h],'display':[dw,dh],'colors':len(recipe['palette']), 'compact_bytes':compact.stat().st_size,'svg_bytes':svg.stat().st_size}
    return stats

def main():
    p=argparse.ArgumentParser(description=__doc__); sub=p.add_subparsers(dest='cmd',required=True)
    b=sub.add_parser('build'); b.add_argument('id',nargs='?'); b.add_argument('--preset',choices=PRESETS); b.add_argument('--no-dither',action='store_true')
    g=sub.add_parser('get'); g.add_argument('id'); g.add_argument('--preset',choices=PRESETS,default='inline'); g.add_argument('--format',choices=['compact','svg','paths'],default='compact')
    s=sub.add_parser('search'); s.add_argument('query')
    sub.add_parser('list')
    a=sub.add_parser('add'); a.add_argument('id'); a.add_argument('source',type=Path); a.add_argument('--meaning',required=True); a.add_argument('--tags',default='')
    args=p.parse_args(); reg=read_registry(); entries=reg['stickers']
    if args.cmd=='build':
        selected=[e for e in entries if args.id is None or e['id']==args.id]
        if not selected: p.error('Unknown sticker ID')
        print(json.dumps({e['id']:build_one(e,[args.preset] if args.preset else PRESETS,not args.no_dither) for e in selected},ensure_ascii=False,indent=2))
    elif args.cmd=='get':
        directory=ROOT/'cache'/safe_id(args.id); path=directory/f'{args.preset}.json'
        if args.format=='svg': print((directory/f'{args.preset}.svg').read_text(encoding='utf-8'),end='')
        elif args.format=='compact': print(path.read_text(encoding='utf-8'),end='')
        else: print(json.dumps(make_paths(json.loads(path.read_text(encoding='utf-8'))),separators=(',',':')))
    elif args.cmd in ('list','search'):
        q=getattr(args,'query','').casefold(); print(json.dumps([e for e in entries if q in json.dumps(e,ensure_ascii=False).casefold()],ensure_ascii=False,indent=2))
    else:
        ident=safe_id(args.id)
        if any(e['id']==ident for e in entries): p.error('Sticker already exists')
        with Image.open(args.source) as im: im.verify()
        dest=ROOT/'sources'/f'{ident}{args.source.suffix.lower()}'
        if dest.exists(): p.error('Source already exists')
        shutil.copyfile(args.source,dest)
        entries.append({'id':ident,'source':str(dest.relative_to(ROOT)),'meaning':args.meaning,'tags':[s.strip() for s in args.tags.split(',') if s.strip()]})
        dump(reg,REGISTRY); print(ident)

if __name__=='__main__': main()
