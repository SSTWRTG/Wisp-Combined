from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont
p=Path(sys.argv[1]);out=Path('evidence')
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
def cel(name,bg,size):
    a=Image.open(p/(str(name)+'.png')).convert('RGBA')
    b=Image.new('RGB',a.size,bg);b.paste(a,mask=a.getchannel('A'))
    return b.resize(size,Image.Resampling.NEAREST)
names=['idle','movingLeft','movingRight','greeting','working','waiting','sad','hop','review','gaze']
sheet=Image.new('RGB',(1060,3*296+220),'#f2eee6');d=ImageDraw.Draw(sheet)
for row,bg in enumerate(['#aebbbd','#353740','#f3e7db']):
    for i,n in enumerate(names):
        x=i%5*212;y=row*296+i//5*148
        box=cel(n,bg,(112,120));sheet.paste(box,(x+50,y));d.text((x+50,y+121),n,font=font,fill='#233b32')
for i,t in enumerate([400,480,520,760,840,960,1040,1520,1640,1720,1840,1960,3440,3600,3800,4720,4800,4920,5000,5080]):
    x=i%10*106;y=888+(i//10)*110
    sheet.paste(cel(t,'#aebbbd',(93,100)),(x,y));d.text((x,y),str(t),font=font,fill='#233b32')
sheet.save(out/'Wisp-Combined-RC1-Contact.png')
frames=[]
for t in range(0,6561,40):
    im=cel(t,'#aebbbd',(318,342));dr=ImageDraw.Draw(im)
    name=next(n for stamp,n in reversed([(0,'Normal'),(400,'Hop'),(1520,'Lie down / sleep'),(3440,'Wake'),(4400,'Groom'),(4720,'Hop'),(4920,'Interrupt / meow')]) if t>=stamp)
    dr.text((10,8),name,font=font,fill='#233b32');frames.append(im)
frames[0].save(out/'Wisp-Combined-RC1-Replay.gif',save_all=True,append_images=frames[1:],duration=40,loop=0,optimize=True)
