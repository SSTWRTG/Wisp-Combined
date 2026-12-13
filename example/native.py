"""Extract one authored action cel and its duration; Pillow is optional for the web player."""
import json
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]/'assets'
cfg=json.loads((root/'wisp.json').read_text())
layout=cfg['layout']
clip=layout['animationRows']['greeting']
w,h=layout['frameWidth'],layout['frameHeight']
with Image.open(root/cfg['workTexture']) as atlas:
    for col,ms in enumerate(clip['durationsMs']):
        x,y=col*w,clip['row']*h
        cel=atlas.crop((x,y,x+w,y+h))
        print(col,ms,cel.getbbox())
        # Pass cel to the engine, use nearest filtering, hold for ms milliseconds.
