"""Verify author LUT, alpha masks, sleep eye maxima, and jump registration."""
from pathlib import Path
import sys,json
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from wisp_palette import recolor
cfg=json.loads((root/'assets/wisp.json').read_text())
orig=Image.open(root/'originals/Wisp_Action_Atlas.png')
atlas=Image.open(root/'assets/actions.png')
expected,white,pink=recolor(orig)
assert np.array_equal(expected,atlas)
print('LUT exact, protected white and pink counts:',white,pink)
gaze=np.asarray(Image.open(root/'assets/gaze.png'))
cells=[gaze[i//8*208:(i//8+1)*208,i%8*192:(i%8+1)*192] for i in range(16)]
assert len({c.tobytes() for c in cells})==16
for c in cells:
    assert np.array_equal(c[:,:,3],cells[0][:,:,3])
    assert np.array_equal(c[92:],cells[0][92:])
sleep=[]
for k in range(6):
    c=np.asarray(atlas.crop((192*k,8*208,192*(k+1),9*208)))
    face=c[:178]
    sleep.append(int(np.sum((face[:,:,:3].min(2)>=128)&(face[:,:,3]>=128))))
assert max(sleep)==0,sleep
ys=[]
for k,dy,ms in cfg['hop']:
    c=atlas.crop((192*k,4*208,192*(k+1),5*208)).resize((296,320),Image.Resampling.NEAREST)
    ys.append(52+dy+c.getbbox()[3]-1)
assert ys[0]==ys[-1]==ys[-2] and ys[4]<ys[0]
print('jump lower bounds:',ys,'sleep bright pixels:',sleep)
