"""The foreground curl. Drawn in S1 cells, 0-based. The planted end is at
(35,77). The rounded, free end rests by the near front toe at (43,84..89).
Only its authored, opaque cells and the floor it uncovers are replaced.
"""
import numpy as np

# A row of named inks always means the original S1 texels at these points.
# Two similar purples on adjacent strands can have different red/green.
INK = {
 '3':(35,78), '4':(37,81), '5':(34,80), '6':(35,83), '7':(35,86),
 '8':(33,81), '9':(39,87), 'A':(36,88), 'B':(41,87), 'C':(32,85),
 'D':(45,88), 'E':(45,89), 'F':(41,84), 'G':(42,84), 'H':(45,86),
 'I':(43,84), 'a':(42,86), 'b':(43,86), 'c':(37,79), 'd':(32,81),
 'e':(32,78), 'f':(31,82), 'g':(31,80), 'h':(31,81), 'i':(44,85),
 'l':(31,83), 'm':(31,84), 'n':(31,85), 'o':(32,86), 'p':(32,87),
 'r':(35,89), 's':(36,89), 't':(39,89), 'u':(34,86), 'v':(32,83),
 'w':(37,89), 'x':(44,88), 'y':(43,89), 'z':(45,87)
}

# Two cells at the top and the six on the inside of the bend are ONE
# travelling strand. Each pair is an integer offset from (36,76).
# Positions follow the approved "joined inner highlights" timing study.
RIDGE = [
 '00 01 12 13 24 25 36 37', # resting
 '00 01 12 13 24 35 46 47', # let go of the ground
 '00 01 12 23 34 35 46 57',
 '00 11 12 23 33 44 45 56',
 '10 11 21 22 33 43 54 55',
 '10 11 21 32 42 43 54 64',
 '10 11 21 31 42 52 53 64', # crest
 '10 11 21 32 42 53 54 64',
 '10 11 21 32 43 53 54 65',
 '00 11 22 33 34 44 55 56',
 '00 01 12 23 34 45 46 57',
 '00 01 12 13 24 35 46 47',
 '00 01 12 13 24 25 36 37',
]
RIDGE = [[(36+int(z[0]),76+int(z[1])) for z in row.split()] for row in RIDGE]
assert all(len(set(a))==8 and np.abs(np.diff(a,axis=0)).max()==1 for a in RIDGE)
assert np.abs(np.diff(RIDGE,axis=0)).max()==1

# Independent drawings of the bend as weight rolls off its underside.
# Seven columns, x30..36, y79..89. A dot exposes air. Spaces leave the
# S1 fur behind the tail alone. No resizing, filtering or intermediate hue.
BENDS = {
 'arch':(
  '.gAB7  ','.hd7544','f885544','f887444','lv88677','.l88777',
  '..oBuAA','...BA87','.....67','.......','.......'),
 'toe': (
  '..EB7  ','.gA7544','.hd8544','.f88744','.lv8864','.ml8877',
  '.nCB677','..oBB77','..pAuAA','...6679','.......'),
 'turn':(
  '.gAB7  ','.hd7544','f888544','f887444','lv88677','ml88777',
  '.BBuAAA','.ouA977','...pA76','.....67','.......'),
 'crest':(
  '.gAB7  ','.hd7544','f885544','f887444','lv88677','ml88777',
  '.CBuAAA','..oA977','....676','.......','.......'),
 'roll':(
  '.gAB7  ','.hd8544','f885544','f887444','lv88677','ml88777',
  '.lCBuAA','..oBA97','....876','.......','.......'),
 'fold':(
  '.gAB7  ','.hd8544','f888544','f987444','lv88677','ml88777',
  '.lCB77A','..oBAA9','...p876','....867','.......'),
 'tuck':(
  '.gAB7  ','.hd8544','f888544','f987444','lv88677','ml88777',
  '.lCB77A','..oBAA9','...p876','.....67','.......'),
 'rest':(
  '..EB7  ','.gA7544','.hd8544','lf88744','lv88644','ml88777',
  '.nCB677','..oBBAA','..pAuA9','....679','.......'),
}
# The forepart of the plume, x41..45. The leading tuft I is the same S1
# surface point throughout. Its round corner tips in, then relaxes on return.
# A space is covered by the existing thigh, never by leftover tail ink.
CAPS = {
 'lift': ('BGI  ','568iF','6abFH','BBA9z','B765D','66yxE'),
 'hook': ('FGI  ','68biF','abB9H','BA69z','765xD','66yxE'),
 'roll': (' GI  ','ABbiF','ab99H','B769z','765xD','66yxE'),
 'up':   (' GI  ',' ABiF','ab99H','B769z','765Dx','66yE '),
 'over': ('  IG ',' ABiF','ab99H','BA69z','765Dx','66yE '),
 'down': (' GI  ','68biF','abb9H','BA69z','765xD','66yxE'),
 'land': ('BGI  ','568iF','6abFH','BBA9z','B765D','66yxE'),
}

# The low glint underneath the curve is a different feature from RIDGE.
# It rolls under the end a fraction later. Four columns x37..40, y80..89.
BELLY = {
 'a': ('6444','4444','4345','4996','5546','6745','769B','69BB','ABB7','wwt7'),
 'b': ('6444','4444','4345','4966','5577','679B','79BB','ABB7','8776','w...'),
 'm': ('6444','4444','4345','4966','5577','679B','79BB','ABB7','8776','....'),
 'n': ('6444','4444','4656','6677','7779','79BB','ABB7','8776','....','....'),
 'o': ('6444','4555','4666','7777','779B','9BB7','8876','....','....','....'),
 'c': ('6444','4444','4656','6677','7779','79BB','ABB7','8776','76..','....'),
 'd': ('6444','4555','4666','7777','779B','9BB7','8876','76..','....','....'),
 'e': ('6444','4555','6666','7777','ABB7','8876','776.','....','....','....'),
 'f': ('6444','4455','6666','7777','7ABB','A876','776.','....','....','....'),
 'g': ('6444','4455','4666','7777','779B','ABB7','8976','76..','....','....'),
 'h': ('6444','4444','4556','6677','7779','7ABB','ABB7','8776','76..','....'),
 'i': ('6444','4444','4345','4966','5577','6779','79BB','ABB7','8776','w...'),
}
# Each drawing is built once. The lifted tuft gets a short hold at
# the turning point. The underside and ridge have different paths back.
# Rows choose an exposure for each of the four S1 support heights.
BEND = ['----','----',['toe','turn','arch','arch'],['turn','crest','crest','crest'],
        ['crest']*4, ['crest']*4, ['roll']*4,['fold','roll','roll','roll'],
        ['rest','tuck','arch','arch'],'----','----']
BELT = ['amno','bmno','ccno','dddo','eeee','eeee','ffff','gggo','hhno','imno','amno']
CAP = ['lift','hook','hook','roll','up','up','over','down','down','land','land']
def level(im):
    return int(np.count_nonzero(im[87:90,40,3]==0))

def draw(seated,base,k):
    """Return a single registered tail drawing. All untouched ink is S1."""
    im=base.copy()
    if not k or k==12:return im
    s=seated[0]
    height=level(base)
    bend,belly,cap=BEND[k-1][height],BELT[k-1][height],CAP[k-1]
    # Let the central tuft (I) pivot once per exposure. The root has
    # already lifted on a high S1 entry, so the side of the cap rolls in.
    lift=min(k,12-k)
    def stroke(x,y,rows,w):
        for j,row in enumerate(rows):
            assert len(row)==w,row
            for i,c in enumerate(row):
                if c==' ':continue
                if c=='.':im[y+j,x+i]=0
                else:
                    u,v=INK[c]
                    im[y+j,x+i]=s[v,u]
    if bend!='-':stroke(30,79,BENDS[bend],7)
    stroke(37,80,BELLY[belly],4)
    # No tail drawn behind the rising tuft. Re-expose the S1 underlap
    # using the shaded fur just inside the naturally raised curl.
    for x in range(41,46):
        for y in range(82,90):
            if y>=(87,88,89,90,90)[x-41]:
                im[y,x]=0
            elif y>=85 or im[y,x,2]>55:
                im[y,x]=s[79+(x%3),40+(y%3)]
    # Start with a dark contour at the hidden lower edge of the limb.
    for x,y in [(41,86),(42,87),(43,88),(44,89),(45,89)]:
        im[y,x]=s[80,39]
    # Keep a narrow sliver of shade where the rounded tip overlaps its bend.
    top=84-lift
    stroke(41,top,CAPS[cap],5)
    if lift==1 and height>=2:
        stroke(41,82,('FG   ','abI  ','aB9iF','A69zH','65xDz','6yxE5','    5'),5)
    # The sloping highlight has a distinct beginning and ending. Vacate
    # its previous site only inside the line itself, never the leg behind.
    for x,y in ((36,76),(36,77),(37,78),(37,79),(38,79)):
        if im[y,x,2]>55: im[y,x]=s[75,36] if x==36 else s[80,37]
    for (sx,sy),(x,y) in zip(RIDGE[0],RIDGE[k]):
        im[y,x]=s[sy,sx]
    # Do not manufacture a second end on the original rear edge of a high curl.
    for y in range(86,90):
        for x in range(37,46):
            if not base[y,x,3] and (x>=41 or k<=2 or k>=10):
                im[y,x]=0
    return im

def register(spec,seated):
    # Only rows of the tail are cleared. Right of the cusp the old highlight
    # is covered by the moving tip, never by an empty rectangular cut.
    window=[(36,76,2),(36,77,4),(37,78,9)]+[(30,y,16) for y in range(79,90)]
    spec['tail/area']=[t for run in window for t in run]
    spec['tail/lift']=[level(p) for p in seated]
    # Registration of the existing three tail emitters. Rows 81..87, by
    # starting curl. These are coordinates, independent of tuft highlights.
    # Keep the original animated attachment and every pre-existing launch.
    spec['tail/pins']={
      '1':    [30,30,30,31,[32,32,33,34],[32,34,34,36],[33,34,36,44]],
      '2':    [30,30,30,31,[32,32,33,34],[32,33,35,37],[33,35,37,44]],
      '3':    [30,30,30,31,[32,32,33,34],[33,34,35,39],[34,36,39,44]],
      '4':    [30,30,30,31,[32,33,34,33],[34,35,36,39],[36,37,41,44]],
      '5':    [30,30,30,31,[33,34,34,33],[34,36,37,39],[37,37,42,44]],
      'back4':[30,30,30,31,[32,32,34,34],[33,34,36,38],[34,36,40,44]],
      'back3':[30,30,31,31,[32,32,34,34],[33,34,35,37],[34,35,37,44]],
      'back2':[30,30,31,31,[32,32,33,34],[32,34,34,36],[33,34,36,44]],
      'back1':[30,30,30,31,[32,32,33,33],[32,33,34,35],[33,34,36,44]]
    }
    # Reuse identical cutouts across S1 breath and blink variants.
    atlas=[];index={};lookup=[]
    for k in range(1,12):
        row=[]
        for im in seated:
            art=draw(seated,im,k)
            cells=[[x,y,bytes(art[y,x,:3]).hex()]for x0,y,w in window
                   for x in range(x0,x0+w)if art[y,x,3]]
            key=tuple(map(tuple,cells))
            if key not in index:
                index[key]=len(atlas);atlas.append(cells)
            row.append(index[key])
        lookup.append(row)
    spec['tail/frames']=atlas
    spec['tail/lookup']=lookup

