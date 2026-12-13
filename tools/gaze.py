"""Register the authored eyes on one unchanged body, keeping originals intact."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import binary_dilation
root=Path(__file__).resolve().parents[1]
atlas=np.array(Image.open(root/'assets/actions.png'))
frames=np.array([atlas[(9+i//8)*208:(10+i//8)*208,(i%8)*192:(i%8+1)*192] for i in range(16)])
def eye(c):
    mask=(c[:,:,:3].min(2)>100)&(c[:,:,3]>125)
    mask[90:]=False
    return binary_dilation(mask,iterations=2)
body=frames[0].copy()
# The downward-facing drawing exposes the original fur beneath the upward eyes.
body[eye(frames[0])]=frames[8][eye(frames[0])]
sheet=Image.new('RGBA',(1536,416))
for i,c in enumerate(frames):
    out=body.copy();mask=eye(c)
    out[mask,:3]=c[mask,:3]
    assert np.array_equal(out[:,:,3],body[:,:,3])
    sheet.paste(Image.fromarray(out),(i%8*192,i//8*208))
sheet.save(root/'assets/gaze.png',optimize=True)
