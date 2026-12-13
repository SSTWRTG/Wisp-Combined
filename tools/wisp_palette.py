"""Calibrate Work Pet coat colors to the unchanged CAT-normal reference."""
from pathlib import Path
from collections import Counter
from PIL import Image
import numpy as np, json
ROOT=Path(__file__).resolve().parent
# Curves on linear input code values, measured between both cels in a shared
# stage. They bring brown-black mids onto Normal's cool charcoal tones, keeping
# the violet edge lighting and deliberately preserving all bright expression pixels.
CURVES=[
 ([0,15,31,37,40,49,64,82,105,125,150,255],[0,10,18,22,28,36,52,70,94,117,150,255]),
 ([0,12,20,25,28,32,42,49,62,83,104,135,255],[0,9,13,15,21,24,33,41,55,76,100,135,255]),
 ([0,15,23,27,30,34,47,61,72,91,120,150,255],[0,14,22,25,29,34,47,60,72,91,120,150,255]),
]
def recolor(im):
    original=np.array(im.convert('RGBA'))
    p=original[:,:,:3].astype(np.int32)
    r,g,b=np.moveaxis(p,-1,0)
    # Do not touch white eyes, antialiasing near white pupils, heart/tongue
    # reds, or transparent pixels. Dark shaded areas remain locally detailed.
    visible=original[:,:,3]>0
    eye=(p.min(2)>=128)
    pink=(r>=81)&(r-g>=18)&(r-b>=7)
    protected=(~visible)|eye|pink
    table=np.stack([np.rint(np.interp(np.arange(256),xs,ys)) for xs,ys in CURVES]).astype('uint8')
    mapped=original.copy()
    for k in range(3):
       mapped[:,:,k][~protected]=table[k,p[:,:,k][~protected]]
    assert np.array_equal(mapped[:,:,3],original[:,:,3])
    assert np.array_equal(mapped[protected],original[protected])
    return Image.fromarray(mapped), int(np.count_nonzero(eye&visible)), int(np.count_nonzero(pink&visible))
def fur_stats(a):
    a=np.asarray(a).astype(int); q=a[:,:,:3];mask=(a[:,:,3]>=246)&(q.max(2)<100)
    pixels=q[mask]
    return np.median(pixels,axis=0), np.percentile(pixels,[10,90],axis=0)
if __name__=='__main__':
    old=Image.open(ROOT/'pet/Wisp_Action_Atlas.png').convert('RGBA')
    new, eyes, accents=recolor(old)
    new.save(ROOT/'Wisp_Action_Atlas_Normal_Palette.png',optimize=True)
    stats=[]
    cfg=json.loads((ROOT/'pet/Wisp_Atlas_Layout.json').read_text())
    for row in range(cfg['rows']):
        for col in range(cfg['columns']):
            tile=(col*192,row*208,(col+1)*192,(row+1)*208)
            a,b=old.crop(tile),new.crop(tile)
            if not a.getbbox():continue
            before,_=fur_stats(a)
            after,_=fur_stats(b)
            stats.append((row,col,before.tolist(),after.tolist()))
    assert len(stats)==73
    for row,col,before,after in stats:
        assert after[0] <= 31 and after[1] <= 24 and after[2] >= 26, (row,col,before,after)
    print(json.dumps({'all_poses':len(stats),'white_pixels_unchanged':eyes,'pink_detail_pixels_unchanged':accents,'first':stats[0],'median_range_after':np.array([s[3] for s in stats]).min(0).tolist()+np.array([s[3] for s in stats]).max(0).tolist()}))
