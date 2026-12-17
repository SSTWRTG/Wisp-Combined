"""Animate the approved seated cat; no profile writes."""
from pathlib import Path
from dataclasses import dataclass
from PIL import Image, ImageDraw, ImageFont
import math as m, random, json, sys, bisect
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter, label, distance_transform_edt

ROOT=Path(__file__).resolve().parent
src=ROOT/'assets'/'Wisp_Base_Front_Pose.png'
cat=np.asarray(Image.open(src).convert('RGBA'),dtype=np.float32)/255
H,W=cat.shape[:2]
Y,X=np.mgrid[:H,:W].astype('float32')
T,FPS=9.6,25
N=round(T*FPS)
def clamp(val): return np.clip(val,0.,1.)
def smooth(val):
    val=clamp(val); return val*val*(3-2*val)
def bell(a,mu,w):return np.exp(-((a-mu)/w)**2)

# Dark slate from the prior preview, with soft light around the soot.
bgweight=bell(X,215,182)*bell(Y,174,227)
fall=smooth((Y-330)/120)
bg=np.stack([64+32*bgweight-5*fall,70+32*bgweight-5*fall,84+35*bgweight-6*fall],axis=-1)/255
shadow=bell(X,211,86)*bell(Y,365,9.8)
bg=np.clip(bg*(1-.20*shadow[...,None]),0,1)
BG=Image.fromarray(np.uint8(np.rint(bg*255))).convert('RGBA')

alpha=cat[...,3]
catPM=cat.copy(); catPM[...,:3]*=alpha[:,:,None]
# Separate both complete eyes: suppress underlying whites (including their
# dark AA fringes) before applying the mobile-sized eyelid, not just center pixels.
EYES=[]; empty=cat.copy()
for x0,x1 in [(179,211),(228,260)]:
    y0,y1=109,157
    patch=cat[y0:y1,x0:x1].copy()
    yy,xx=np.mgrid[y0:y1,x0:x1]
    core=np.clip((patch[...,0]-.145)/.40,0,1)
    hot=np.where(patch[...,:3].min(axis=2)>.42)
    eye_cy=float(hot[0].mean())+y0; eye_cx=float(hot[1].mean())+x0
    soft_radius=np.sqrt(((xx-eye_cx)/16.0)**2+((yy-eye_cy)/22.0)**2)
    coverage=np.maximum(1-smooth((soft_radius-.79)/.30),smooth((patch[...,:3].min(axis=2)-.22)/.08))
    known=smooth((soft_radius-.74)/.29)
    value=gaussian_filter(known,4.3)
    shade=np.stack([gaussian_filter(known*patch[...,c],4.3)/np.maximum(1.e-5,value) for c in range(3)],axis=2)
    empty[y0:y1,x0:x1,:3]=patch[...,:3]*(1-coverage[...,None])+shade*coverage[...,None]
    EYES.append((x0,y0,x1,y1,patch,core,shade))
def phase(t):return (t%T)/T*m.tau
def wind(t):
    p=phase(t)
    return .60*m.sin(p-.48)+.22*m.sin(2*p+.75)+.16*m.sin(4*p-1.1)
def twitch(t,at,width):
    a=(t-at+T*.5)%T-T*.5
    return m.exp(-((a/width)**2))
def breath(t):
    # Anatomical timing: draw in, soften very briefly, then let it out more slowly.
    a=t%4.8
    if a<1.48:return smooth(a/1.48)
    if a<1.64:return 1.
    return 1-smooth((a-1.64)/2.73)
def outflow(t):
    a=(t%4.8-1.56)/2.52
    if not 0.<a<1.:return 0.
    return m.sin(m.pi*a)**2
def tail(t):
    # One lift and settle, then a small delayed bounce at the free end.
    return .94*twitch(t,5.62,.48)-.22*twitch(t,6.22,.24)+.47*twitch(t,8.18,.42)
def blinker(t,center):
    dt=round((t-center+T/2)%T-T/2,5)
    if -.08<=dt<.08:return 1.
    if -.19<=dt<.16:return .59
    return 0.
def eye_shift(t):
    # The cat glances towards the first fragments its tail sends past its left flank.
    if 5.81<=t<6.22:return -4.,2.
    if 5.66<=t<5.81 or 6.22<=t<6.38:return -2.,1.
    return 0.,0.
def source(t):
    shut=max(blinker(t,2.12),blinker(t,7.20))
    dx,dy=eye_shift(t)
    if shut<=0 and abs(dx)<.09:return catPM
    a=empty.copy()
    for x0,y0,x1,y1,patch,core,shade in EYES:
        hh,ww=patch.shape[:2]; yy,xx=np.mgrid[:hh,:ww].astype('float32')
        mid=28.5
        if shut<.998:
            sy=max(.11,1.-.98*shut)
            newY=mid+(yy-mid-dy)/sy;newX=xx-dx
            light=map_coordinates(core,(newY,newX),order=1,mode='constant',cval=0.)
            a[y0:y1,x0:x1,:3]=a[y0:y1,x0:x1,:3]*(1-light[...,None])+light[...,None]*np.array([.967,.960,.982])
        else:
            # Use a charcoal-lavender eyelid curve. No white eye pixels anywhere.
            eye_cx=14.1+dx if x0==179 else 14.25+dx
            eyelid=(np.abs(yy-(mid+.015*(xx-eye_cx)**2+dy))<1.05)&(np.abs(xx-eye_cx)<8)
            a[y0:y1,x0:x1,:3][eyelid]=[.31,.265,.38]
    a[...,:3]*=alpha[...,None]
    return a
def deform(t):
    p=phase(t)
    # Authored poses with long holds: chest gently lifts, pauses, recedes.
    q=t%4.8
    inhale=([0.,.40,1.,.60,.23,0.][bisect.bisect_right([.88,1.25,1.90,2.48,3.13],q)])
    lag=inhale
    # Seated silhouette remains fixed at feet. Most movement is ribcage lift
    # and outward flank expansion. Head doesn't rock with every breath.
    chest=bell(Y,231,49)
    chest_mid=218.
    torso_weight=smooth((Y-167)/38)*(1-smooth((Y-307)/48))
    breathing_width=(.068+.020*lag)*chest+(.021+.010*inhale)*bell(Y,273,43)
    body_dx=(X-chest_mid)*breathing_width*torso_weight
    body_dy=-inhale*2.65*bell(Y,224,44)*torso_weight-.7*inhale*bell(Y,168,32)
    headweight=1-smooth((Y-142)/72)
    body_dx+=.90*wind(t-.1)*headweight
    body_dy+=1.20*twitch(t,5.94,.45)*headweight
    earW=1.-smooth((Y-62)/41)
    for side,cx,lagtime,at in [(-1,168,.15,1.53),(1,263,.34,5.82)]:
        ew=earW*bell(X,cx,24)
        impulse=twitch(t,at,.20)-.30*twitch(t,at+.19,.17)
        body_dx+=ew*(4.6*wind(t-lagtime)+side*4.3*impulse)
        body_dy+=ew*(.8*wind(t-lagtime)+3.0*impulse)
    for side,cx,cy in [(-1,151,153),(1,285,153),(-1,172,219),(1,270,222)]:
        w=bell(X,cx,13)*bell(Y,cy,19)
        lag=wind(t-.1-side*.06)
        r=np.sin(4*p+Y*.13+side*.6)
        body_dx+=w*(3.9*lag+.88*r+side*.9*outflow(t))
        body_dy+=w*(-2.0*side*lag+1.23*r)
    # Base hidden behind the haunch; curled outside/loose tip can sway freely.
    # Exclude the front paws at x >= 191 and keep root at the hip y <= 310.
    tailMask=bell(Y,345,20)*(1-smooth((X-171)/22))*smooth((Y-309)/20)
    lift=tail(t)
    body_dx-= (6.2*lift-2.75*tail(t-.14))*tailMask
    body_dy-= (10.8*lift+3.4*tail(t-.18))*tailMask
    return body_dx.astype('float32'),body_dy.astype('float32')

# Crisp, screen-space 3 x 3 tiles, shared by sprite contour and emitted pieces.
G=4
INK=np.array([17,14,23],dtype=np.float32)
gY=np.clip((Y//G)*G+G//2,0,H-1).astype(np.int16)
gX=np.clip((X//G)*G+G//2,0,W-1).astype(np.int16)
def pixel_position(p):return int(m.floor(p/G))*G

def render_sprite(t):
    t=round(t%T,7)
    body=source(t)
    # The body clock holds between deliberately spaced authored poses, while
    # the eyes can blink as separate layers without nudging the whole sprite.
    k=[0.,.62,.88,1.25,1.72,1.90,2.48,3.13,3.72,4.20,4.80,
       5.28,5.44,5.64,5.84,6.05,6.24,6.70,7.28,7.91,8.13,8.34,8.61,9.12]
    idx=bisect.bisect_right(k,t+1e-7)-1
    tt=k[max(0,idx)]
    ddx,ddy=deform(tt)
    coords=(gY-np.round(ddy[gY,gX]),gX-np.round(ddx[gY,gX]))
    w=np.stack([map_coordinates(body[...,k],coords,order=1,mode='constant',cval=0.) for k in range(4)],axis=-1)
    mask=w[...,3]>.46
    colors=w[...,:3]/np.maximum(w[...,3,None],1e-6)
    pix=np.zeros((H,W,4),dtype=np.uint8)
    rgb=np.clip(np.rint(colors*255),0,255)
    # Fixed color rungs prevent subtle crawling gradients between poses.
    shades=np.rint(rgb/7)*7
    bright=np.min(rgb,axis=2)>140
    shades=np.where(bright[...,None],rgb,shades)
    pix[...,:3]=np.clip(shades,0,255).astype(np.uint8)
    pix[...,3]=np.where(mask,255,0)
    return pix,ddx,ddy

# Select rows from actual safe edges of the previous cat, never center, eyes, or paws.
rim_sites=[(.11,-1,226),(.47,1,207),(.87,-1,151),(1.14,1,154),
    (1.56,-1,221),(1.83,1,228),(2.12,-1,244),(2.47,1,155),(2.82,-1,164),
    (3.19,1,265),(3.51,-1,196),(3.85,1,119),(4.14,-1,135),(4.51,1,165),
    (4.84,-1,233),(5.15,1,244),(5.34,-1,340),(5.58,-1,349),(5.95,1,154),
    (6.25,-1,176),(6.54,1,221),(6.86,-1,220),(7.17,1,251),(7.52,-1,149),
    (7.83,1,127),(8.11,-1,344),(8.43,1,230),(8.76,-1,173),(9.11,1,182),(9.40,-1,241)]
@dataclass
class Tile:
    dx:int;dy:int;depth:int;repair:float;color:tuple
@dataclass
class Shard:
    t:float;s:int;ref_y:int;src_x:int;hold:float;life:float;drift:float;rise:float;curve:float
    tiles:list;order:list;fx:int;fy:int;tail:bool

def contour(mask,s,y):
    y=int(np.clip(pixel_position(y)+G//2,1,H-2))
    ix=np.flatnonzero(mask[y]>0)
    if not len(ix):return None
    return pixel_position(ix[0] if s<0 else ix[-1])
def live_anchor(e,pix,ddy):
    yy=pixel_position(e.ref_y+ddy[e.ref_y,e.src_x])
    xx=contour(pix[...,3],e.s,yy)
    return (e.src_x if xx is None else int(xx),yy)
def neighbors(c):
    x,y=c
    return [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]
def count_connected(cells):
    if not cells:return 0
    remain=set(cells);queue=[remain.pop()];i=0
    while i<len(queue):
        n=queue[i];i+=1
        for p in neighbors(n):
            if p in remain:
                remain.remove(p);queue.append(p)
    return len(queue)
def erosion_order(tiles,rng):
    xy=[(a.dx//G,a.dy//G) for a in tiles]
    active=set(xy);core=min(active,key=lambda a:sum(abs(j) for j in a))
    sequence=[]
    while len(active)>1:
        edge=[c for c in sorted(active) if c!=core and sum(k in active for k in neighbors(c))<4]
        edge.sort(key=lambda c: -(1.15*(abs(c[0]-core[0])+abs(c[1]-core[1]))+rng.uniform(-.63,.63)))
        for c in edge:
            if count_connected(active-{c})==len(active)-1:
                sequence.append(xy.index(c));active.remove(c);break
        else:raise RuntimeError('Lost connected erosion path')
    sequence.append(xy.index(core));return sequence
def setup():
    rng=random.Random(32151)
    ev=[]
    for i,(t,s,y) in enumerate(rim_sites):
        x=np.flatnonzero(alpha[y]>.46)
        x=int(x[0] if s<0 else x[-1])
        hold=.48
        tail_site=y>=333
        e=Shard(t,s,y,x,hold,rng.uniform(1.63,2.10),rng.uniform(10,17),rng.uniform(19,30),
                rng.uniform(-1,1),[],[],0,0,tail_site)
        art,_,dy=render_sprite(round((t+hold)%T,7))
        ax,ay=live_anchor(e,art,dy);e.fx,e.fy=ax,ay
        tall=(i%6==0 or (tail_site and i%2==0))
        # Notch made out of whole tiles. The template follows the genuine stepped
        # rim at the moment of release, preserving its original coat colors.
        for j,d in enumerate(([1,2,3,2,1] if tall else ([1,3,2] if i%3==0 else [2,3,2]))):
            iy=(j-(2 if tall else 1))*G
            ox=contour(art[...,3],s,ay+iy)
            if ox is None or abs(ox-ax)>12:continue
            for k in range(d):
                px=ox-s*G*k; py=ay+iy
                col=tuple(int(v) for v in np.round(.56*art[py+G//2,px+G//2,:3]+.44*INK))
                e.tiles.append(Tile(px-ax,iy,k,
                  round(.13+.146*(2-k)+.062*abs(iy//G)+rng.uniform(0,.090),2),col))
        # Keep the connected central piece; trim a stray contact at a pointed ear if needed.
        index={(z.dx//G,z.dy//G):z for z in e.tiles}
        start=(0,0) if (0,0) in index else min(index,key=lambda k:abs(k[0])+abs(k[1]))
        seen={start};queue=[start]
        for p0 in queue:
            for n in neighbors(p0):
                if n in index and n not in seen:seen.add(n);queue.append(n)
        e.tiles=[z for z in e.tiles if (z.dx//G,z.dy//G) in seen]
        e.order=erosion_order(e.tiles,rng)
        ev.append(e)
    return ev
events=setup()

def block(draw,x,y,col):draw.rectangle((x,y,x+G-1,y+G-1),fill=(*col,255))
def frame(t, transparent=True):
    t=round(t%T,8)
    # 12.5 drawings per second, held for two display frames; intended sprite animation cadence.
    pix,_,body_dy=render_sprite(t)
    ref=pix.copy()
    airborne=Image.new('RGBA',(W,H)); dr=ImageDraw.Draw(airborne)
    skin_cache=[]; data=[]
    for i,e in enumerate(events):
        raw_age=(t-e.t)%T
        # Each mote holds its own pixel pose for four display frames, out
        # of phase with neighbors. No time interpolation or sub-pixel motion.
        age=round(m.floor((raw_age+1e-8)/.16)*.16,5)
        r=(e.t+age)%T
        if age>e.hold+e.life:continue
        ax,ay=live_anchor(e,ref,body_dy)
        # Visible preparation: actual patch leaves the boundary, first connected
        # by a two-pixel bridge. On break, its source becomes a true alpha notch.
        xoff=yoff=0
        u=age/e.hold
        if u<.24:continue
        air=max(0.,age-e.hold)
        if u<1:
            stage=0 if u<.50 else (1 if u<.74 else 2)
            xoff=e.s*(1+stage)*G; yoff=-(stage//1)*G
            px,py=ax+xoff,ay+yoff
            living=e.tiles
        else:
            rr=air/e.life
            flags=outflow(e.t+e.hold+.14)*float(bell(e.ref_y,220,62))
            tail_v=(tail(e.t+e.hold+.08)-tail(e.t+e.hold-.08))/.16 if e.tail else 0.
            puff=outflow(r-.08)*float(bell(e.ref_y-air*20.,214,69))*smooth(air/.47)
            dx=e.s*(9.+(e.drift+9*flags)*air+13.5*puff)+10*wind(r-.20)*air+5.0*e.curve*m.sin(m.pi*rr)
            dy=-6.-(e.rise+8*flags)*air-6.0*air**1.37
            if e.tail:
                dx-= (14+max(0.,tail_v)*10)*(1-m.exp(-3*air))
                dy-= (4+max(0.,tail_v)*12)*(1-m.exp(-2.4*air))
            px=pixel_position(e.fx+dx+1.5);py=pixel_position(e.fy+dy+1.5)
            # Remove one pre-ordered boundary pixel at each erode stage.
            # The remaining cluster never changes relative tile positions or splits.
            lost=min(len(e.tiles),int(clamp((rr-.22)/.78)*len(e.tiles)+1e-6))
            alive=set(range(len(e.tiles)))-set(e.order[:lost])
            living=[z for td,z in enumerate(e.tiles) if td in alive]
        cut_count=0; repair_count=0
        for tile in e.tiles:
            # Fixing starts with the deepest pixels and reaches the silhouette last.
            ix,iy=ax+tile.dx,ay+tile.dy
            if not (0<=ix<W-G and 0<=iy<H-G):continue
            if u<1 or air<tile.repair:
                if ref[iy:iy+G,ix:ix+G,3].any():
                    pix[iy:iy+G,ix:ix+G,3]=0;cut_count+=1
            elif air<tile.repair+.161:
                # One solid dark tile joins the edge, then switches to coat palette.
                pxs=pix[iy:iy+G,ix:ix+G]
                pxs[...,:3]=np.rint(.82*pxs[...,:3]+.18*INK).astype(np.uint8);repair_count+=1
        for tile in living:block(dr,px+tile.dx,py+tile.dy,tile.color)
        if u<1:
            # Same dark coat: a short, step-shaped attachment. This is drawn in
            # the very gap the displaced fragment opened, not in parallel to it.
            main=[a for a in e.tiles if a.dy==0]
            if main:
                fill=min(main,key=lambda a:a.depth).color
                cut_inside=max((z.depth for z in main),default=1)
                end=ax-e.s*(cut_inside+1)*G
                for jx in range(min(end,px),max(end,px)+1,G):
                    f=abs(jx-end)/max(G,abs(px-end))
                    jy=ay+pixel_position(f*yoff+G*.5)
                    block(dr,jx,jy,fill)
                    if f<.32 and u<.72:block(dr,jx,jy+G,fill)
        if living or cut_count or repair_count:
            data.append(dict(id=i,stage=('attached' if u<1 else 'detached'),size=len(living),cut=cut_count,repair=repair_count,pos=[px,py]))
    scene=Image.new('RGBA',(W,H),(0,0,0,0)) if transparent else BG.copy()
    scene.alpha_composite(airborne); scene.alpha_composite(Image.fromarray(pix))
    return scene,data,ref,pix


def main():
    import argparse
    p=argparse.ArgumentParser(description="Export the original Wisp pixel animation as registered 25fps PNG frames with optional transparency.")
    p.add_argument("--output",type=Path,default=Path("output_idle"))
    p.add_argument("--background",choices=("transparent","slate"),default="transparent")
    args=p.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    is_transparent=args.background=="transparent"
    assert frame(0,is_transparent)[0].tobytes()==frame(T,is_transparent)[0].tobytes()
    for i in range(N):
        picture,*_=frame(i/FPS,is_transparent)
        picture.crop((24,12,400,436)).save(args.output/f"Wisp_{i:04d}.png",optimize=True)
    print(f"{N} PNGs | {FPS} fps | {T} s")

if __name__=="__main__":
    main()
