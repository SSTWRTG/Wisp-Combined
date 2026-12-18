"""Rebuild both Normal sheets, authored anchors and shard colors only from the signed S1 master."""
from pathlib import Path
from dataclasses import asdict
import sys, json, hashlib
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]
assets=root/'assets'
originals=root/'originals'
def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()
def main():
    locks={'assets/Wisp_Base_Front_Pose.png':'2be661c8b27c4b5daa990c9ca608117856dc0a4818d69c5ae9b77585a4c37d91',
           'render_wisp.py':'38e98944fa40e7b270166fbe80fe9d5d6da40ced87fec9f25f191c276864a9ba'}
    for file,claimed in locks.items():
        if sha(originals/file)!=claimed:raise ValueError('Expected reviewed S1 source: '+file)
    sys.path.insert(0,str(originals))
    import render_wisp as n
    from wisp_palette import recolor
    expected=json.loads((root/'tests/reference/S1-240.json').read_text())
    assert len(expected)==n.N==240
    layout=json.loads((originals/'Wisp_Atlas_Layout.json').read_text())
    work=Image.open(originals/layout['texture']).convert('RGBA')
    layout['texture']='actions.png'
    cfg=json.loads((originals/'stage.json').read_text())
    # Channel lookup for the exact round-to-even step at the end of a notch.
    # Browser source-atop with a fractional opacity can round this differently.
    cfg['repairRGB']=np.rint(.82*np.arange(256,dtype=np.uint8)[:,None]+.18*n.INK).astype(np.uint8).T.tolist()
    cfg.update(layout=layout,workTexture='actions.png',normalTexture='normal.png',normalCycle='normal-cycle.png',
               gazeTexture='gaze.png',normalCell=[106,114,8],normalIds=[],events=[asdict(e) for e in n.events],
               anchors=[],workAnchors={})
    frames={};sheet=Image.new('RGBA',(106*16,114*15))
    for i in range(n.N):
        full,_,ref,_=n.frame(i/n.FPS)
        assert hashlib.sha256(full.tobytes()).hexdigest()==expected[i]['rgba'],('S1 RGBA',i)
        small=ref[2::4,2::4].tobytes()
        cfg['normalIds'].append(frames.setdefault(small,len(frames)))
        body,_,dy=n.render_sprite(i/n.FPS)
        cfg['anchors'].append([n.live_anchor(e,body,dy) for e in n.events])
        sheet.paste(Image.fromarray(np.asarray(full)[2::4,2::4]),(i%16*106,i//16*114))
    plain=Image.new('RGBA',(106*8,114*((len(frames)+7)//8)))
    for raw,i in frames.items():
        plain.paste(Image.frombytes('RGBA',(106,114),raw),(i%8*106,i//8*114))
    fw,fh=layout['frameWidth'],layout['frameHeight']
    left,top,width,height=cfg['stage']['workRect']
    for row in range(layout['rows']):
        for col in range(layout['columns']):
            cell=work.crop((col*fw,row*fh,(col+1)*fw,(row+1)*fh))
            if not cell.getbbox():continue
            layer=Image.new('RGBA',(n.W,n.H))
            layer.paste(cell.resize((width,height),Image.Resampling.NEAREST),(left,top))
            mask=np.asarray(layer)[:,:,3]>=115
            rows=np.flatnonzero(mask.any(axis=1));loc=[]
            for e in n.events:
                y=e.ref_y
                if row==layout['animationRows']['review']['row']:
                    y=np.interp(y,[119,155,230,349],[rows[0]+13,rows[0]+45,rows[0]+80,rows[-1]-7])
                y=n.pixel_position(y)
                x=n.contour(mask,e.s,y)
                loc.append([int(e.src_x if x is None else x),int(y)])
            cfg['workAnchors'][f'{row},{col}']=loc
    assets.mkdir(exist_ok=True)
    sheet.save(assets/'normal-cycle.png',optimize=True)
    plain.save(assets/'normal.png',optimize=True)
    recolor(work)[0].save(assets/'actions.png',optimize=True)
    (assets/'wisp.json').write_text(json.dumps(cfg,ensure_ascii=False,separators=(',',':')))
    print('S1: 240/240 full RGBA; held drawings',len(frames),'Work cells',len(cfg['workAnchors']))
if __name__=='__main__':main()
