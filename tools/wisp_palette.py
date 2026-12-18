"""Work-only registration transform. Preserves the original sampling, silhouette
and expression measurements. Actual coat inks are assigned by materials.cjs."""
from PIL import Image
import numpy as np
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
