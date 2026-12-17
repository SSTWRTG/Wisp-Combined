// Authoring tool, not part of the player. Each drawing is a transparent full pose.
// Parts are translated in stage pixels. No resampling of the head or body between poses.
const fs=require('node:fs');
const {PNG}=require('pngjs');
const read=file=>PNG.sync.read(fs.readFileSync('assets/'+file));
const sheet=read('actions.png'),eyes=read('gaze.png');
const W=424,H=456;
const blank=()=>new PNG({width:W,height:H});
const copy=src=>{const im=blank();src.data.copy(im.data);return im;};
const at=(im,x,y)=>4*(y*im.width+x);
const dot=(im,x,y,color)=>im.data.writeUInt32BE(color,at(im,x,y));
const pixel=(im,x,y)=>im.data.readUInt32BE(at(im,x,y));
function source(row,col=0){
 const im=blank(),atlas=row===9?eyes:sheet;
 for(let y=0;y<320;y++)for(let x=0;x<296;x++){
  const u=col*192+Math.floor((x+.5)*192/296);
  const v=(row===9?0:row*208)+Math.floor((y+.5)*208/320);
  dot(im,x+62,y+52,pixel(atlas,u,v));
 }
 return im;
}
function stamp(im,src,x0,y0,x1,y1,dx=0,dy=0,mask=null){
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const ink=pixel(src,x,y);
  if(!(ink&255)||(mask&&!mask(x,y)))continue;
  const back=pixel(im,x+dx,y+dy);
  if((ink&255)===255||!(back&255))dot(im,x+dx,y+dy,ink);
  else{
   const alpha=(ink&255)/255;
   const kept=(back&255)/255*(1-alpha);
   // Union coverage is unchanged. Pick one actual ink, never blend two rim hues.
   const front=alpha>=kept?ink:back;
   dot(im,x+dx,y+dy,((front&0xffffff00)|Math.round(255*(alpha+kept)))>>>0);
  }
 }
}
// Fill integer pixel cells bounded by hand-placed silhouette vertices.
function shape(im,points,ink,step=4){
 const ys=points.map(p=>p[1]);
 for(let y=Math.min(...ys);y<Math.max(...ys);y+=step){
  const edges=[];
  for(let i=0;i<points.length;i++){
   const [ax,ay]=points[i],[bx,by]=points[(i+1)%points.length];
   if((ay>y+step/2)!==(by>y+step/2))edges.push(ax+(bx-ax)*(y+step/2-ay)/(by-ay));
  }
  edges.sort((a,b)=>a-b);
  for(let i=0;i<edges.length;i+=2){
   for(let x=Math.round(edges[i]/step)*step;x<edges[i+1];x+=step)
    for(let v=y;v<y+step;v++)for(let u=x;u<x+step;u++)
     dot(im,u,v,typeof ink==='function'?ink(u,v):ink);
  }
 }
}
const sit=source(0),sleep=source(8),gaze=source(9);
const {coat,charcoal,rim,shadow,light}=require('./materials.cjs').paints;
function patch(im,x,y,w,h,ink=coat){
 for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)dot(im,u,v,typeof ink==='function'?ink(u,v):ink);
}
// The blink and direction stamps include the original Work eye underpaint.
// Only the eye and its one-pixel contact ring retain this in the final stage.
const eyeGround=(x,y)=>pixel(sit,192+x%44,148+y%24);
function face(im,lid,dx=0,dy=0){
 for(const x of [192,240]){
  patch(im,x-16+dx,108+dy,32,40,eyeGround);
  if(lid==='closed'){
   const src=x===192?198:256;
   stamp(im,sleep,src-16,296,src+16,312,x-src+dx,dy-168);
  }else{
   const top={open:108,soft:118,half:126,slit:132}[lid];
   stamp(im,sit,x-15,top,x+15,144,dx,dy);
  }
 }
}
function head(im,dx,dy,lid,ear=0){
 // One rigid head drawing. A separate ear-tip layer twitches before settling.
 stamp(im,sit,136,56,296,182,dx,dy,(x,y)=>!(x<208&&y<84&&ear));
 if(ear){
  stamp(im,sit,136,56,208,84,dx-4,dy+4);
  patch(im,164+dx,84+dy,16,4,shadow);
 }
 shape(im,[[180+dx,180+dy],[252+dx,180+dy],[236+dx,192+dy],[196+dx,192+dy]],coat);
 if(lid!=='open')face(im,lid,dx,dy);
}
function sleepingHead(im,yOffset){
 // Trace the cheek line separately from the curled tail behind it.
 const left=[156,156,156,152,148,144,140,144,148,144,148,152,156,160,164,168,172,176,180,188,192,196];
 stamp(im,sleep,136,196,316,342,0,yOffset,(x,y)=>{
  if(y<252)return x>=152;
  const lo=left[Math.min(left.length-1,Math.floor((y-252)/4))];
  return x>=lo&&x<=456-lo&&y<332;
 });
}
function haunch(im,left,right,down){
 // Rear legs settle at different instants. The ground line is always y=360.
 const side=(flip,spread)=>{
  const mirror=pts=>pts.map(([x,y])=>[flip?432-x:x,y]);
  const x=140-spread*4,y=248+spread*8;
  const border=[[208,212+8*spread],[168-4*spread,216+8*spread],[x+8,y],[x,y+24],[x,316],[x+8,340],[x+16,356],[212,360]];
  shape(im,mirror(border),rim);
  shape(im,mirror([[212,216+8*spread],[172-4*spread,220+8*spread],[x+12,y],[x+4,y+24],[x+4,316],[x+16,344],[x+24,356],[216,356]]),charcoal);
  if(spread<3){
   const shift=spread*4*(flip?1:-1);
   stamp(im,sit,flip?235:132,224,flip?302:200,360,shift,0,(u,v)=>{
    const local=flip?432-u:u;
    return local<=Math.min(190,168+(v-235)*.24)&&local>=140&&v>=234+4*spread;
   });
  }
  if(!down)shape(im,mirror([[x+4,y+16],[x+16,y+4],[x+36,y+4],[196,y+28],[x+32,y+8],[x+16,y+8]]),rim);
 };
 side(false,left);side(true,right);
}
function chest(im,drop,lean,bend){
 const shoulder=204+drop;
 const ax=172+lean,bx=260+lean;

 // Collar and breast cover the top of each thigh. Elbows fold laterally while
 // the weight shifts to the planted forepaws.
 // The elbows swing out, while both wrists keep pointing to their
 // support patches. The tuck starts on the near side one pose sooner.
 const collar=shoulder-8;
 const elbowY=Math.min(312,272+Math.floor(drop/8)*4);
 const lx=184-bend+Math.min(0,lean);
 const rx=248+bend+Math.max(0,lean);
 const elbowLeft=elbowY+(lean<0?8:0);
 const elbowRight=elbowY+(lean>0?8:0);
 shape(im,[[ax+8,collar-28],[bx-8,collar-28],[bx+4,collar+20],
           [rx+4,elbowRight],[260,344],[184,344],[lx-4,elbowLeft],[ax-4,collar+20]],charcoal);
 function stroke(points,ink,size=4){
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[u,v]=points[i];
   const steps=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))/size);
   for(let k=0;k<=steps;k++){
    patch(im,x+size*Math.round((u-x)*k/steps/size),y+size*Math.round((v-y)*k/steps/size),size,size,ink);
   }
  }
 }
 stroke([[ax,collar],[ax-4,collar+16],[lx-4,elbowLeft-12],[lx-4,elbowLeft],
         [lx+4,elbowLeft+12],[188,340]],rim);
 stroke([[bx-4,collar],[bx,collar+16],[rx,elbowRight-12],[rx,elbowRight],
         [rx-4,elbowRight+12],[256,340]],rim);
 stroke([[lx-4,elbowLeft],[lx+4,elbowLeft+12],[188,340]],light,2);
 stroke([[rx,elbowRight],[rx-4,elbowRight+12],[256,340]],light,2);
 const split=216+lean;
 const splitY=Math.min(324,shoulder+36);
 stroke([[split-12,splitY-12],[split,splitY],[split+12,splitY-12]],shadow);
 stroke([[split,splitY],[216,344]],shadow);
}
function paws(im,stage){
 for(const [a,b] of [[174,225],[225,280]]){
  const rise = stage===0 ? 8 : stage===1 ? 4 : stage===2 ? 2 : 0;
  // The toes stay on the floor. Reveal the knuckle as the wrist folds back.
  stamp(im,sleep,a,334,b,361,0,0,(x,y)=>{
   const border=stage===0?6:stage===1?3:0;
   return y>=334+rise&&x>=a+border&&x<b-border&&(y>343||x>a+6&&x<b-6);
  });
  if(rise){
   const inset=stage===0?10:6;
   patch(im,a+inset,336+rise,b-a-2*inset,3,light);
  }
 }
}
function tail(im,stage){
 if(stage>=3){
  stamp(im,sleep,92,284,184,361,0,0,(x,y)=>x<=132+Math.max(0,y-296)*.88);
 }else{
  if(stage){
   shape(im,[[136-stage*8,308],[148,304],[172,332],[180,348],[156,348],[132-stage*8,324]],rim,2);
   shape(im,[[136-stage*8,312],[146,310],[168,334],[176,346],[156,346],[134-stage*8,324]],charcoal,2);
  }
  stamp(im,sit,108,298,188,364,-stage*8,0,(x,y)=>x<142+Math.max(0,y-304)*1.04&&y<361);
 }
}
function crouch({dx,dy,lid,drop,lean=0,legs=[0,0],fold=0,paw=0,curl=0,down=false}){
 const im=blank();
 // Body sits behind the chin, elbows and tail. Never expose the backplate
 // between cheek and shoulder, even on the asymmetric weight transfer.
 shape(im,[[184,184+drop],[252,184+drop],[276,232+legs[1]*8],[288,320],[264,356],[152,356],[140,284],[152,228+legs[0]*8]],charcoal);
 if(dy>=36){
  shape(im,[[176,152+dy],[252,152+dy],[276,184+dy],[268,316],[152,316],[156,184+dy]],charcoal);
  if(dy>=76)shape(im,[[168,148+dy],[260,148+dy],[280,184+dy],[256,324],[148,324],[148,180+dy]],charcoal);
 }
 haunch(im,...legs,down);
 if(!down)chest(im,drop,lean,fold);
 if(!down||curl<2)tail(im,curl);
 // Descent uses separate native-cell forefeet, cheek, ear and tail cutouts.
 if(down){
  if(dy<=76)head(im,dx,dy,lid);
  return im;
 }
 if(dy>=108){
  // The lift keeps the original prone support and curled tail.
  stamp(im,sleep,88,244,336,364,0,0,(x,y)=>x<156||x>292||y>=332);
  shape(im,[[156,268],[292,264],[300,312],[268,336],[188,336],[144,316]],charcoal);
 }
 if(dy<108)head(im,dx,dy,lid);
 else sleepingHead(im,dy-136);
 paws(im,paw);
 return im;
}
function sitCue(dx,dy,lid='open',ear=0,base=sit){
 const im=copy(base);
 im.data.fill(0,0,W*182*4);
 if(dy<0)patch(im,184,176,64,12);
 head(im,dx,dy,lid,ear);
 return im;
}
const drawings=new Map();
const add=(name,im)=>drawings.set(name,im);
add('listen',sitCue(0,0,'soft',1));
add('press',sitCue(0,4,'half'));
add('brace',sitCue(0,8,'half'));
add('elbows',crouch({down:true,dx:0,dy:20,lid:'half',drop:24}));
add('shoulders',crouch({down:true,dx:4,dy:36,lid:'slit',drop:40,curl:.5}));
add('foldLeft',crouch({down:true,dx:4,dy:56,lid:'slit',drop:56,legs:[2,0],curl:1}));
add('foldRight',crouch({down:true,dx:8,dy:76,lid:'closed',drop:72,legs:[3,2],curl:2}));
add('chin',crouch({down:true,dy:92,drop:84,legs:[4,3],curl:2}));
add('lower',crouch({down:true,dy:108,drop:88,legs:[4,3],curl:2}));
add('rest',crouch({down:true,dy:124,drop:88,legs:[4,3],curl:2}));
add('sigh',source(8,1));
add('stir',source(8,4));
add('raise',crouch({dy:116,drop:88,legs:[4,3],fold:16,paw:3,curl:3}));
add('peek',crouch({dx:8,dy:96,lid:'slit',drop:84,legs:[4,3],fold:16,paw:3,curl:3}));
add('prop',crouch({dx:8,dy:72,lid:'half',drop:72,legs:[3,3],fold:12,paw:3,curl:2}));
add('lift',crouch({dx:4,dy:48,lid:'soft',drop:56,lean:4,legs:[3,2],fold:8,paw:2,curl:2}));
add('straighten',crouch({dx:0,dy:24,lid:'open',drop:32,lean:4,legs:[2,1],fold:4,paw:1,curl:1}));
add('sitBack',crouch({dx:0,dy:8,lid:'open',drop:12,legs:[1,0],fold:0,paw:0}));
add('alert',sitCue(0,-4,'open',1));
add('quiet',sitCue(0,0));
add('nod',sitCue(0,4));
add('left',sitCue(-4,0));
add('right',sitCue(4,0));
add('blink',sitCue(0,0,'half'));
// A soft bend above the wrist before stepping. The feet stay on the seat line.
function weight(side){
 const im=sitCue(0,0,'open',side<0?1:0);
 const x=side<0?200:232;
 shape(im,[[x-8,304],[x+8,304],[x+8,340],[x+4,348],[x-8,348]],charcoal);
 shape(im,[[x-8,308],[x-4,332],[x+8,336],[x+12,344],[x+8,348],[x+4,340],[x-8,336]],rim);
 return im;
}
add('plantLeft',weight(-1));
add('plantRight',weight(1));
add('lowerPaw',source(7,4));
add('level',source(6,1));
function lifted(k,dy){
 const im=blank();
 stamp(im,source(4,k),96,50,336,364,0,dy);
 return im;
}
add('descend',lifted(3,-8));
add('land',lifted(3,4));
add('catch',lifted(1,10));
add('breath',source(0,1));
add('settle',source(0,4));
function eyeCue(dx,dy){
 const im=copy(gaze);
 patch(im,172,94,92,44,eyeGround);
 for(const x of [192,240])stamp(im,sit,x-14,110,x+14,144,dx,dy);
 return im;
}
add('center',eyeCue(0,0));
for(let i=0;i<16;i++){
 const angle=i*Math.PI/8;
 add('focus'+i,eyeCue(4*Math.round(4*Math.sin(angle)),-4*Math.round(3*Math.cos(angle))));
}
const cellWidth=240,cellHeight=336,cols=4;
const atlas=new PNG({width:cols*cellWidth,height:Math.ceil(drawings.size/cols)*cellHeight});
const names=[...drawings.keys()];
for(const [i,name] of names.entries()){
 const im=drawings.get(name);
 PNG.bitblt(im,atlas,96,40,cellWidth,cellHeight,(i%cols)*cellWidth,Math.floor(i/cols)*cellHeight);
}
fs.writeFileSync('assets/bridges.png',PNG.sync.write(atlas));
fs.writeFileSync('assets/bridges.json',JSON.stringify({texture:'bridges.png',x:96,y:40,cellWidth,cellHeight,cols,names},null,2));
