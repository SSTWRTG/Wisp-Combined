"""Rigid local cutouts, in Normal cells. The unchanged fur is never taken
from the Work atlas. Moving limbs keep their own alpha and contact shadows."""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np,json
root=Path(__file__).resolve().parents[1]
assets=root/'assets'
meta=json.loads((assets/'grid.json').read_text())
def cells(name,cols):
    a=np.asarray(Image.open(assets/(name+'.png')).convert('RGBA'))
    return a.reshape(-1,114,cols,106,4).transpose(0,2,1,3,4).reshape(-1,114,106,4)
original=dict(zip(meta['names'],cells('grid',12)))
roles=dict(zip(meta['names'],cells('roles',12)[:,:,:,0]))
Y,X=np.mgrid[:114,:106]
def polygon(*points):
    plane=Image.new('L',(106,114))
    ImageDraw.Draw(plane).polygon(points,fill=1)
    return np.asarray(plane)>0
def tabs(mask):
    runs=[]
    for y in np.flatnonzero(mask.any(1)):
        row=np.where(np.diff(np.r_[False,mask[y],False]))[0]
        for start,stop in row.reshape(-1,2):
            runs.extend(map(int,(start,y,stop-start)))
    return runs
# Neck joins are inside the opaque coat. All translations are integral and rigid.
spec={}
def stage(name,parts=None,head=(0,0),replace_head=False):
    role=roles[name]
    raw=original[name]
    face=(role>=9)&(role<=11)&(Y>=24)&(Y<=45)&(raw[:,:,3]==255)
    if parts is None:parts=np.zeros_like(face)
    if replace_head:parts=parts|(Y<=46)
    visible=parts|face
    assert not ((role==11)&~visible).any()
    # A few lavender paw highlights are above the atlas's white cutoff.
    # They belong to the support leg. Every actual white eye stays intact.
    assert not ((role==9)&(raw[:,:,3]==255)&(Y<60)&~visible).any(),name
    assert not ((raw[:,:,:3].min(2)>=160)&(raw[:,:,3]==255)&~visible).any(),name
    spec[name]={'head':head,'mask':tabs(visible),'cut':bool(parts.any() or any(head))}
# Unloaded shoulder, elbow and wrist are separate from the resting haunch
# and the weight-bearing foreleg. The patch must include empty space below a paw.
lift=polygon((44,52),(54,52),(55,65),(53,70),(53,90),(45,90),
             (43,86),(44,79),(39,74),(37,71),(37,65),(40,61))
down=polygon((45,56),(51,62),(54,70),(53,90),(45,90),(44,81),(38,75),
             (37,71),(38,64),(41,61))
for k in range(6):
    raised=k in (2,3)
    patch=lift if k in (1,2,3) else down if k==4 else None
    if raised:
        patch=patch|polygon((47,49),(55,49),(55,57),(44,56))
    stage('working'+str(k),patch,(0,4 if raised else 0))
# The working2 patch just catches the belly at its last corner.
# Match the fully exposed coat of the next pose, leaving row 90 alone.
edge=original['working3'][89,45]
assert edge[3]==255
spec['working2']['paint']=[[45,89,bytes(edge[:3]).hex()]]
stage('cue/lowerPaw',down)
# The heart and the head keep their own clock. A full rectangular tail cut
# erased the rear haunch behind it. Keep the active tail separate from the face.
for k,dy in enumerate([0,-1,-2,0]):
    stage('greeting'+str(k),head=(0,dy))
# One silhouette per exposure. The resting curl is removed up to the inner
# edge of the tail. The haunch at x35..38 above y79 and the attachment at
# x43 onward belong to the seated S1 drawing. Spaces outside the cut stay.
seated=cells('normal',8)
s1=seated[0]
key={'h':(34,77),'r':(31,81),'a':(33,86),'o':(32,83),'x':(33,80),
     'm':(34,85),'+':(34,80),'.':(35,80),'v':(32,81),'u':(36,88),'l':(33,78)}
colors={c:bytes(s1[y,x,:3]).hex() for c,(x,y) in key.items()}
assert all(s1[y,x,3]==255 for x,y in key.values())
# Rightmost cell belonging to the free length of the tail, by row.
border=[34]*7+[35,36,37,38,39,41,42,42,42,42,42]
erase=[v for y,last in enumerate(border,72) for v in (27,y,last-26)]
# At rest S1 has four real curl heights. Read the contact at x40 rather
# than assuming a flat tail, which would dangle below an already lifted curl.
spec['tail/lift']=[int(np.count_nonzero(im[87:90,40,3]==0)) for im in seated]
# Where a held mouth spans two S1 curls, the return can expose the last
# two cells of the underside. Only empty positions may receive that S1 ink.
spec['tail/join']=[tabs((X>=43)&(X<=44)&(Y>=87)&(Y<=89)&(im[:,:,3]==0))
                   for im in seated]
# The three raised returns share the leading bend. Shorten it where the
# original S1 haunch is visible and keep the seated root at x43 intact.
raised=[
 [(30,'rvax+..+a'),(30,'vooxm...+r'),(30,'vaoox+..+ar'),(31,'vaoxx+++mah')],
 [(30,'raox+..a'),(30,'vooxm...+a'),(30,'vaoox+..+ar'),(31,'vaoxx++..ah')],
 [(30,'raox...a'),(30,'vooxm...a'),(30,'uaoxx+...ar'),(31,'vaoox++..ah')],
 [(30,'oaox...+a'),(30,'aooxm...ar'),(31,'uaox+...ar'),(31,'vaoxx++..ah')],
 [(30,'aox+..+a'),(30,'aooxm...ar'),(31,'uaox+...ar'),(31,'vaoxx++..ah')]]
# Under-rim drawn in three contact positions for each beat, not scaled.
returning=[
 [[(32,'uuooxxxm+oa'),(33,'uaooxxooau'),(34,'mxouuaaau'),(36,'xmmoxmx')],
  [(32,'uuooxxxxmoa'),(34,'ouaoxxoau'),(35,'mxoouuau'),(39,'mxox')],
  [(33,'uaooxxxmoa'),(35,'ouaoxoau'),(37,'xouuau'),(41,'mx')],
  [(33,'uaooxxxmoa'),(35,'ouaoxoau'),(37,'xmouua'),(41,'mx')],
  [(34,'uooxxmooa'),(36,'ouoxxoa'),(39,'mxoa')]],
 [[(32,'uuooxxmoooa'),(34,'oaauoouua'),(36,'moxomxo')],
  [(33,'uuooxxmooa'),(34,'xouuooaua'),(37,'moxmxo')],
  [(33,'uaooxxmooa'),(35,'xouuouua'),(38,'moxmo')],
  [(34,'uaoxxmooa'),(36,'xuoooua'),(39,'mxmo')],
  [(34,'uaoxxmooa'),(37,'muoooa'),(40,'mxo')]],
 [[(33,'uuaoouuaaa'),(35,'xmoxomxo')],
  [(33,'uuaooouaua'),(36,'moxomxo')],
  [(34,'uuaoouaaa'),(37,'moxmxo')],
  [(34,'uuaoouaaa'),(38,'moxmo')],
  [(35,'uaaouaaa'),(39,'mxmo')]]]
def brush(y0,rows):
    painted=[]
    for y,(x,row) in enumerate(rows,y0):
        for j,c in enumerate(row):
            assert 27<=x+j<=42 and (y>78 or x+j<35),(x+j,y)
            painted.append([x+j,y,colors[c]])
    return painted
def swing(index,y0,rows):
    assert y0+len(rows)==90
    curls=[brush(81,rows[81-y0:])]
    for line in returning:
        curls.append(brush(81,raised[index-1]+line[index-1]))
    spec['tail/'+str(index)]=dict(clear=erase,paint=brush(y0,rows[:81-y0]),curl=curls)

# The bend leads. Keep the cap near the flank as the belly of the
# curl rolls out, then tuck it back over the bend, not past the rump.
swing(1,77,[
 (33,'hl'),(32,'llx'),(31,'lvx+m'),(30,'hvx+..m'),
 (30,'rvoxx...'),(30,'vooxm....r'),(30,'lvaxx+...or'),(31,'vaoxxx++..ah'),
 (32,'uaooxxxm+oa'),(32,'muaooxxxmoa'),(33,'oaaoxxxoaa'),
 (34,'mxouuuuau'),(38,'+mmox')])
swing(2,77,[
 (32,'hhl'),(31,'lvxm'),(30,'lvx+.m'),(29,'hvox+..m'),
 (29,'rvoxx+...'),(29,'vaoxxm....r'),(30,'lvaox+...or'),(31,'vaoxxx++..ah'),
 (31,'ouaooxxxm+oa'),(32,'muaooxxxmoa'),(34,'ouaoxxoau'),(35,'mouuuuau'),(39,'mmox')])
swing(3,76,[
 (31,'hhl'),(30,'lvaxm'),(29,'lvxx+m'),(29,'lvx+..m'),(29,'raox+..m'),
 (29,'raoxxm...'),(29,'vooxxm....r'),(30,'lvaox+...or'),(31,'vaoxxx++..ah'),
 (32,'uaooxxxm+oa'),(33,'uaooxxxxoa'),(34,'ouaoxxoau'),(36,'mxouuau'),(41,'mx')])
swing(4,75,[
 (31,'hhl'),(30,'llaxo'),(29,'lvox+m'),(29,'lvx+.m'),(29,'raox..m'),(29,'raox+..m'),
 (29,'raoxxm...'),(30,'vooxm....r'),(30,'lvaox+...or'),(31,'vaoxxx++..ah'),
 (32,'uaooxxxm+oa'),(33,'uaooxxxxoa'),(35,'ouaxxoau'),(37,'mxouua'),(42,'m')])
swing(5,74,[
 (32,'hh'),(30,'hlvo'),(29,'hvaox'),(29,'lvx+m'),(29,'raox+m'),(29,'raox..m'),(29,'raox+..m'),
 (30,'vaox+...'),(30,'vooxm....r'),(30,'lvaox+...or'),(31,'vaoxxx++..ah'),
 (33,'uaoxxxm+oa'),(35,'uaoxxxoa'),(37,'oaxoau'),(39,'mxoa'),(43,'')])

for k in range(8):
    stage('sad'+str(k),head=(0,int(2<=k<=5)))
for k in range(6):
    bent=k in (1,2,3,4)
    stage('waiting'+str(k),head=(0,0 if bent else 2),replace_head=bent)
stage('cue/level',replace_head=True)
# Left/right are the viewer's sides here. Each lift includes the gap between
# the lifted paw and the floor. Do not repaint the stationary opposite leg.
near=polygon((41,59),(46,60),(54,69),(54,92),(44,92),(41,84),(36,77),(37,65))
far=polygon((63,57),(70,62),(71,78),(66,86),(65,92),(53,92),(54,71))
fore=polygon((42,61),(46,60),(55,67),(55,92),(44,92),(39,81),(39,73))
back=polygon((61,60),(66,65),(66,76),(66,85),(65,92),(53,92),(53,68))
# A lifted forepaw uncovers the seated flank. working4 shows this layer
# directly, including the small dim crease along its lower edge. The same
# patch is visible as the wrist comes down, before the paw hides it again.
# Outside the paw socket keep the live S1 flank and moving tail. Row 90 is
# ground contact: leave the original space under an airborne paw untouched.
under=original['working4']
def reveal(area,near):
    seat=area&(Y>=82)&(Y<90)
    inset=seat&((X>=47)&(X<=53) if near else (X>=54)&(X<=60))
    paint=[]
    for y,x in np.argwhere(inset).tolist():
        pixel=under[y,x if near else 107-x]
        assert pixel[3]==255
        paint.append([x,y,bytes(pixel[:3]).hex()])
    return area&~seat,paint
def forefoot(name,k,area):
    # The Work sheet contains background between the floating paw and
    # the floor. Only copy the paw. Do not stamp that background on S1.
    src=original[name+str(k)]
    void=area&(src[:,:,3]<255)&(Y>=81)&(Y<90)
    # Composite soft toe edges over the revealed coat, never over the page.
    # Keep their exact alpha in the generated brush, including fractional ink.
    _,paint=reveal(void,k<4)
    paint.extend([x,y,bytes(src[y,x]).hex()]
                 for y,x in np.argwhere(void&(src[:,:,3]>0)).tolist())
    return area&~void,paint
for name,lead,other,side in [('movingLeft',near,far,-1),('movingRight',fore,back,1)]:
    for k in range(8):
        patch=lead if k in (1,2) else other if k in (4,5) else None
        paint=[]
        if patch is not None:patch,paint=forefoot(name,k,patch)
        stage(name+str(k),patch,(side if k in (2,3,4,5) else 0,0))
        if paint:spec[name+str(k)]['paint']=paint
# Compression, airborne and touchdown drawings are left intact.
for k in (0,8):stage('hop'+str(k))
for name in ('quiet','breath','blink','left','right','listen','settle','alert','nod','plantLeft','plantRight'):
    # A supporting wrist is already present on the live S1 base. Both
    # preparation and exit use its line. Only a raised limb gets a variant.
    stage('cue/'+name)
# The knuckles unfurl first. Leave the shoulder, rump and tail alone until
# the arm bends and weight actually transfers onto the elbows.
stage('cue/press',polygon((46,83),(54,83),(54,90),(46,90)),(0,1))
stage('cue/brace',polygon((45,82),(63,82),(63,90),(45,90)),(0,2))
stage('cue/elbows',polygon((42,57),(65,57),(65,66),(63,74),(65,83),(65,90),
                           (44,90),(44,83),(45,74),(42,66)),(0,5))
stage('cue/sitBack',polygon((44,83),(68,83),(68,92),(44,92)),(0,2))
# If the pickup coincides with an S1 blink, carry its actual lids into
# the bend. Limit the replacement to both pairs of eye ink and their
# contact rings. A half blink only needs carrying until the smaller slit.
eye_data=json.loads((assets/'eye-layer.json').read_text())
ids=json.loads((assets/'wisp.json').read_text())['normalIds']
eyes=set((x,y) for i,lid in enumerate(eye_data['blink']) if lid
         for x,y,_ in eye_data['erase'][ids[i]])
for name,dx,dy in [('press',0,1),('brace',0,2),('elbows',0,5),('shoulders',1,9),('foldLeft',1,14)]:
    role=roles['cue/'+name]
    zone=(role>=9)&(role<=10)&(Y<51)
    for x,y in eyes:zone[y+dy,x+dx]=True
    assert (original['cue/'+name][zone,3]==255).all()
    spec['lids/'+name]=dict(head=[dx,dy],mask=tabs(zone),slit=dy>=9)
# Interrupted steps. The lifted wrist travels half way back before contact.
# Use the actual paw in the current step. Only the wrist and the empty
# wedge below it are copied. The other leg, hip and curled tail stay seated.
for name,seq,cue in [('movingLeft',(1,2,4,5),'plantRight'),('movingRight',(1,2,4,5),'plantLeft')]:
    for k in seq:
        inward=k<4
        # destination polygons, then an integral offset from the original paw
        if name=='movingLeft' and inward:
            points=[(45,74),(51,74),(54,82),(54,91),(48,91),(48,88),(44,84)]
            dx,dy=2,4
        elif name=='movingLeft':
            points=[(55,73),(63,73),(64,84),(61,88),(61,91),(54,91),(54,80)]
            dx,dy=-1,4
        elif inward:
            points=[(46,74),(52,74),(54,82),(54,91),(47,91),(47,88),(44,84)]
            dx,dy=-2,3
        else:
            points=[(55,73),(64,73),(65,81),(63,86),(60,91),(54,91),(54,79)]
            dx,dy=-3,3
        # Do not move the back leg with the front paw. Open the space
        # below the toes to the floor along the edge of the grounded leg.
        bottom=85 if name=='movingLeft' else 86
        stamp=polygon(*points)&(Y<=bottom)
        if inward:
            clear=polygon((47,bottom+1),(53,bottom+1),(53,90),(47,90),(48,88))
        else:
            clear=polygon((55,bottom+1),(61,bottom+1),(60,90),(54,90))
        # Keep the 1-cell floor clearance, exposing actual fur behind the toe.
        clear,lining=reveal(clear,inward)
        layer=np.roll(original[name+str(k)],(dy,dx),axis=(0,1))
        # A partial wrist pixel covers opaque fur. Preserve its opacity
        # in the overlaid mark instead of clearing that grid cell first.
        lining.extend([x,y,bytes(layer[y,x]).hex()] for y,x in
                      np.argwhere(stamp&(layer[:,:,3]>=128)&(layer[:,:,3]<255)).tolist())
        stamp &= layer[:,:,3]==255
        nameKey='cue/'+cue
        variant=name+str(k)
        onlyEye=(roles[nameKey]>=9)&(roles[nameKey]<=11)&(Y>=24)&(Y<=45)&(original[nameKey][:,:,3]==255)
        spec[nameKey+'/'+variant]=dict(head=[0,0],cut=True,mask=tabs(onlyEye),paint=lining,
            detail=dict(n=name,k=k,dx=dx,dy=dy,runs=tabs(stamp),clear=tabs(clear)))
# The muzzle on the last two licking poses is four cells lower. Keep it
# half way down on an early release, before the existing nod, without
# moving a single frame or feature of the regular six-drawing clip.
li=roles['cue/lowerPaw']
glint=(li>=9)&(li<=11)&(Y>=24)&(Y<=45)&(original['cue/lowerPaw'][:,:,3]==255)
spec['cue/lowerPaw/lick']=dict(head=[0,2],cut=True,mask=tabs(down),
    detail=dict(n='working',k=4,dx=0,dy=4,runs=tabs(np.roll(glint,4,axis=0))))
# Local secondary drawings. Each entry is held for its own duration in
# assets/beats.json. Source positions are in logical (106 x 114) cells.
# The closing mouth uses only colors taken from the authored heart, never
# the old broad "reddish" test that also selected dark edge pixels.
def heart_pixel(clip,x,y):
    assert roles[clip][y,x]==11 and original[clip][y,x,3]==255
    return bytes(original[clip][y,x,:3]).hex()
ink={key:heart_pixel(*pos) for key,pos in {
 'a':('greeting1',52,38),'b':('greeting1',55,38),
 'c':('greeting1',51,39),'d':('greeting1',54,39),
 'e':('greeting1',53,40),'f':('greeting1',53,41),
 's':('greeting2',55,36)}.items()}
def mouth(x0,y0,rows):
    return [[x+x0,y+y0,ink[c]] for y,row in enumerate(rows) for x,c in enumerate(row) if c!=' ']
# The heart recoils toward the centre, then the last six cells tuck in.
for key,paint in [('halfMouth',mouth(52,38,[' ss ss ',' casbd ',' ceeed ','  dfd  ','   s   '])),
                  ('tip',mouth(53,39,[' cded','  fs ']))]:
    spec['local/'+key]=dict(spec['greeting3'],paint=paint)
# Retain the raised drawing, hooked elbow, light edge and contact gap of the
# appropriate source pose. Each joint moves by a whole number of cells.
def patch(n,k,mask,dx=0,dy=0):
    return dict(n=n,k=k,runs=tabs(mask),dx=dx,dy=dy)
def gesture(name,base,arm,head=0,eye=0):
    r=roles[base];im=original[base]
    m=(r>=9)&(r<=11)&(Y>=24)&(Y<=45)&(im[:,:,3]==255)
    spec['local/'+name]=dict(head=[0,head],cut=True,mask=tabs(np.roll(m,eye,axis=0)),eyeDy=eye,detail=arm)
# The stepping wrist is wider than the grooming wrist. Trim its copy only;
# x=54 is the contact line of the supporting paw, not part of the lift.
def grooming_wrist(key):
    arm=spec[key]['detail']
    runs=arm['runs']
    return dict(arm,runs=[v for x,y,w in zip(runs[::3],runs[1::3],runs[2::3])
                         if x<54 for v in (x,y,min(w,54-x))])
gesture('unweight','working0',grooming_wrist('cue/plantRight/movingLeft1'))
spec['local/unweight']['paint']=spec['cue/plantRight/movingLeft1']['paint']
gesture('elbow','working1',patch('working',4,down))
gesture('meet','working2',patch('working',1,lift),2,-4)
gesture('withdraw','working4',patch('working',1,lift),2,4)
gesture('pad','working5',grooming_wrist('cue/plantLeft/movingRight1'))
spec['local/pad']['paint']=spec['cue/plantLeft/movingRight1']['paint']
# Last raised step descends into contact. No later stamp on an already
# planted wrist. This also keeps early cancellation consistent with landing.
for name,cue in [('movingLeft','plantRight'),('movingRight','plantLeft')]:
    spec['local/'+name+'Land']=dict(head=[0,0],cut=True,mask=[],
        detail=spec['cue/'+cue+'/'+name+'5']['detail'],paint=spec['cue/'+cue+'/'+name+'5']['paint'])
# Blinking while stepping uses the live S1 lids without repainting any part
# of the foreleg. Keep just runs below the eye zone for that compound pose.
for name,part in spec.items():
    if name.startswith(('movingLeft','movingRight','cue/plant')):
        runs=part['mask']
        part['limb']=[v for i in range(0,len(runs),3) if runs[i+1]>45 for v in runs[i:i+3]]


# Stops are separate drawings. They do not replace a single ordinary clip.
# 'art' points at the full-resolution source for the masked eye/limb pixels.
def stop(tag,part,n=None,k=0,**kw):
    value={**spec[part],**kw}
    if n:value['art']=[n,k]
    spec['stop/'+tag]=value
# The first small mouth keeps the tip visible at the cut. The next
# two held poses unfold it one drawing at a time (see layers.js).
hi=original['greeting2']
open_eyes=(roles['greeting2']>=9)&(roles['greeting2']<=10)&(Y<35)&(hi[:,:,3]==255)
def lip(name,dy):
    return [[x,y+dy,c] for x,y,c in spec['local/'+name]['paint']]
stop('softNote','greeting2','greeting',2,mask=tabs(open_eyes),paint=lip('halfMouth',-2))
stop('tailCurl','greeting2','greeting',2,mask=tabs(open_eyes),paint=lip('tip',-2))
gesture('letGo','greeting3',None,-1,-1)
stop('letGo','local/letGo','greeting',3)
stop('lastTip','local/tip','greeting',3)
stop('endNote','greeting3','greeting',3)
# The nose rises while the wrist turns at the elbow. A horizontal paw,
# between the hooked paw and downward forearm, uses only existing coat ink.
def wrist():
    paw=original['working1']
    inks={c:bytes(paw[y,x,:3]).hex() for c,(x,y) in {
        '.':(48,58),',':(47,59),'+':(49,56),'o':(49,55),'*':(53,55)}.items()}
    rows=[
      '      ..........',
      '     ...........',
      '    .......,,,..',
      '   ...+ooo**oo..',
      '  ..+oo+++...oo.',
      '  .oo.........o+',
      ' .o+..........+o',
      ' ..........+..+o',
      '.........++o+ooo',
      '......+oooo+oo+.',
      '....+oo.........',
      '.++oo+..........',
      '++o+............',
      '................',
      '       .........',
      '       .........',
      '       .........',
      '       .........']
    result=[[39+x,59+y,inks[c]] for y,row in enumerate(rows) for x,c in enumerate(row) if c!=' ']
    assert all(original['working4'][y,x,3]==255 for x,y,_ in result)
    return result
gesture('swing','working4',patch('working',4,down),1,2)
spec['local/swing']['paint']=wrist()
# One more contact. Curl the paw upward by one cell toward the tongue;
# the source eye pair, cheek, support leg and the outer contour stay put.
knuckles=polygon((45,58),(48,55),(54,55),(55,58),(54,61),(48,63),(45,62))
assert (original['working3'][knuckles,3]==255).all()
spec['local/nuzzle']=dict(spec['working3'],detail=patch('working',3,knuckles,0,-1))
gesture('drawIn','working3',patch('working',1,lift),3,-2)
gesture('ease','working4',patch('working',1,lift),3,6)
stop('ease','local/ease','working',4)
stop('sideSweep','working4','working',4,paint=wrist())
stop('unhook','local/withdraw','working',4)
stop('swing','local/swing','working',4)
stop('fold','working4','working',4)
stop('toe','local/pad','working',5)
# Undo a tilted head through its less inclined drawing.
stop('incline','waiting4','waiting',4)
# Ears come up before the still-tilted gaze and ruff turn back together.
stop('perk','waiting4','waiting',4,head=[-1,1],mask=tabs((Y>=25)&(Y<=46)))
stop('steady','waiting5','waiting',5,head=[0,1])
stop('soften','sad6','sad',6)
# A lifted foot gets a half-contact drawing. Grounded feet never receive a
# stamp. The eyes lead, then the two ears, then the muzzle comes to centre.
ears=polygon((34,10),(73,10),(73,24),(62,23),(55,21),(45,23),(34,24))
for n,side,cue in [('movingLeft',-1,'plantRight'),('movingRight',1,'plantLeft')]:
    for k in (1,2,4,5):
        stop(n+'Toe'+str(k),'cue/'+cue+'/'+n+str(k),head=[side if k!=1 else 0,0],mask=[])
    stop(n+'Ears',n+'3',mask=[],home=tabs(ears))
    stop(n+'Balance',n+'0',mask=[],cut=False)


(assets/'parts.json').write_text(json.dumps(spec,separators=(',',':')))
print('Local part masks',len(spec))

