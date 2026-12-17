"""Register rigid eye pairs on the approved S1 face. No Work body is copied."""
from pathlib import Path
from PIL import Image
import numpy as np, sys, json, hashlib
from scipy.ndimage import binary_dilation
root=Path(__file__).resolve().parents[1]
assets=root/'assets'
sources=root/'originals'
cfg=json.loads((assets/'wisp.json').read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
if sha(sources/'assets/Wisp_Base_Front_Pose.png')!='2be661c8b27c4b5daa990c9ca608117856dc0a4818d69c5ae9b77585a4c37d91':
    raise ValueError('Unrecognized Normal master')
sys.path.insert(0,str(sources))
import render_wisp as n
def cells(name,cols):
    a=np.asarray(Image.open(assets/(name+'.png')).convert('RGBA'))
    return a.reshape(-1,114,cols,106,4).transpose(0,2,1,3,4).reshape(-1,114,106,4)
sheet=cells('grid',12)
names=json.loads((assets/'grid.json').read_text())['names']
s1=cells('normal',8)
full=cells('normal-cycle',16)
ids=cfg['normalIds']
safe=(s1[ids]==full).all((0,3))&(full[:,:,:,3]==255).all(0)
def paint(mask,img):
    return [[int(x),int(y),bytes(img[y,x,:3]).hex()] for y,x in zip(*np.where(mask))]
# Reuse the original authored underpaint at the exact deformation of each
# Normal cel. Do not synthesize a rectangular fur patch or modify the master.
clean=n.empty.copy()
clean[:,:,:3]*=clean[:,:,3,None]
orig=n.source
base=[]
Y,X=np.mgrid[:114,:106]
pockets=(((X>=43)&(X<=53))|((X>=56)&(X<=65)))&(Y>=26)&(Y<=39)
try:
    n.source=lambda t:clean
    for idx in range(max(ids)+1):
        blank=n.render_sprite(ids.index(idx)/n.FPS)[0][2::4,2::4]
        changed=(blank!=s1[idx]).any(2)
        assert not (changed&~pockets).any()
        assert safe[changed].all() and (blank[changed,3]==255).all()
        assert not (blank[pockets,:3].min(1)>=100).any()
        base.append(paint(changed,blank))
finally:
    n.source=orig
# The old grid provides the exact white and soft greys. Translate each pair
# as a unit. Bounds include all S1 particle cuts, attached tiles and repairs.
def white_center(image):
    y,x=np.where((image[:,:,:3].min(2)>=193)&(image[:,:,3]==255))
    return np.array([x.mean(),y.mean()])
center=white_center(s1[ids[0]])
pairs={}
targets={}
for name,image in zip(names,sheet):
    if not name.startswith(('gaze','cue/focus','cue/center')):continue
    l=image[:,:,:3].min(2)
    white=(l>=128)&(image[:,:,3]==255)
    mask=white|(binary_dilation(white)&(l>=81)&(image[:,:,3]==255))
    y,x=np.where(mask)
    if name=='cue/center':
        angle=rx=ry=0
    else:
        final=name.startswith('gaze')
        angle=int(name[4:] if final else name[9:])*np.pi/8
        rx=ry=4 if final else 2
    # Measure the white core, rather than a variable-width ring of grey.
    # Retain the full original pair and choose the nearest safe translation.
    origin=white_center(image)
    desired=center+np.array([rx*np.sin(angle),-ry*np.cos(angle)])-origin
    x0,y0=np.rint(desired).astype(int)
    candidates=[]
    for u in range(x0-1,x0+2):
        for v in range(y0-1,y0+2):
            if x.min()+u<41 or x.max()+u>66 or y.min()+v<24 or y.max()+v>40:continue
            if safe[y+v,x+u].all():
                candidates.append((float(np.sum((desired-[u,v])**2)),u,v))
    _,dx,dy=min(candidates)
    if name.startswith('gaze'):
        vx,vy=origin+[dx,dy]-center
        error=(np.arctan2(vx,-vy)-angle+np.pi)%(2*np.pi)-np.pi
        assert abs(error)<np.pi/16,(name,np.degrees(error))
    assert safe[y+dy,x+dx].all(),name
    assert (x+dx).min()>=41 and (x+dx).max()<=66
    assert (y+dy).min()>=24 and (y+dy).max()<=40
    pairs[name]=[[u+dx,v+dy,c] for u,v,c in paint(mask,image)]
    targets[name]=[dx,dy]
assert len(pairs)==33
# Use the actual S1 eyelid clock. When the lid closes the whole frame is
# the original S1 drawing. Half-shut eyes move only one cell toward the gaze.
blink=[]
for i in range(n.N):
    k=max(n.blinker(i/n.FPS,t) for t in (2.12,7.20))
    blink.append(2 if k==1 else 1 if k else 0)
half={}
for idx in sorted(set(ids[i] for i,k in enumerate(blink) if k==1)):
    pixels=s1[idx]
    m=(pixels[:,:,:3].min(2)>=81)&pockets
    half[idx]=paint(m,pixels)
result={'halfId':next(iter(half)),'blink':blink,'half':half,'source':'S1','erase':base,'eyes':pairs,'offsets':targets}
(assets/'eye-layer.json').write_text(json.dumps(result,separators=(',',':')))
print(len(base),'underpaint masks',max(map(len,base)),'cells max',len(pairs),'rigid pairs')
