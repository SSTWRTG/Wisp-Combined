"""Bake and compare the untouched upstream Normal cycle at its native 4 px grid."""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'originals'))
import render_wisp as n
sheet=Image.new('RGBA',(106*16,114*15))
diff=[]
for i in range(240):
    ref=np.asarray(n.frame(i/25)[0])
    small=ref[2::4,2::4]
    sheet.paste(Image.fromarray(small),(i%16*106,i//16*114))
    if len(sys.argv)>1:
        got=np.asarray(Image.open(Path(sys.argv[1])/f'{i}.png'))
        diff.append(int(np.any(ref!=got,axis=-1).sum()))
sheet.save(root/'assets/normal-cycle.png',optimize=True)
print('rendered 240 Normal ticks', 'differing pixel range', (min(diff),max(diff)) if diff else None)
