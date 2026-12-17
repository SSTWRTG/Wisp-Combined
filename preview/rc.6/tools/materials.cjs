// Input values describe Work's local structure; output inks are sampled, never blended.
// Normal's first drawing is the stable resting reference. Source coordinates in logical pixels.
const {PNG}=require('pngjs'), fs=require('node:fs');
const normal=PNG.sync.read(fs.readFileSync('assets/normal.png'));
const ref=(x,y)=>normal.data.readUInt32BE(4*(normal.width*y+x));
const blue=c=>c>>>8&255;
const rgb=c=>[c>>>24,c>>>16&255,blue(c)];
const histogram=new Map();
for(let y=0;y<114;y++)for(let x=0;x<106;x++){
 const c=ref(x,y),[r,g,b]=rgb(c);
 if((c&255)===255&&b>=r&&b>g&&b<=140)histogram.set(c,(histogram.get(c)||0)+1);
}
const modes=[];
for(const [c,count] of histogram){
 const b=blue(c);
 if(!modes[b]||count>histogram.get(modes[b]))modes[b]=c;
}
const ramp=modes.filter(c=>c&&histogram.get(c)>=3);
const ink=level=>ramp.reduce((a,b)=>Math.abs(blue(a)-level)<=Math.abs(blue(b)-level)?a:b);
const steps=Array.from({length:256},(_,level)=>ink(level));
// Preserve variation among Normal highlights at the same value instead of a flat ramp.
const variants=new Map();
for(const [c,count] of histogram){
 const [r,g,b]=rgb(c);
 if(count<4||b<49||r<g||b-r<7||b-g<14)continue;
 if(!variants.has(b))variants.set(b,[]);
 variants.get(b).push(c);
}
function shade(level,r,g,b,neutral){
 const base=steps[Math.max(35,Math.round(level))],target=blue(base);
 const options=variants.get(target);
 if(!options||neutral)return base;
 const distance=c=>{
  const [red,green]=rgb(c);
  return Math.abs((red-green)-(r-g)*target/b)+Math.abs((target-red)-(b-r)*target/b)*.7;
 };
 return options.reduce((a,c)=>distance(c)<distance(a)?c:a,base);
}
const sample=(x,y,base)=>ref(48+(x>>2)%11,base+(y>>2)%5);
const paints={
 coat:(x,y)=>sample(x,y,23),charcoal:(x,y)=>sample(x,y,49),
 shadow:ink(63),rim:ink(77),light:ink(105)
};
// Feature rectangles follow the authored eyes and tongue, including the notch and dim fringe.
// No global "red" heuristic is used to decide which fur pixels to leave alone.
const drawnInks=new Set([paints.shadow,paints.rim,paints.light]);
const boxes=require('../originals/features.json');
const inside=(box,x,y)=>box&&x>=box[0]&&x<=box[2]&&y>=box[1]&&y<=box[3];
const heart=(name,x,y)=>inside(boxes.mouth[name],x,y);
function expression(name,x,y,c,old,index){
 const [r,g,b]=rgb(c);
 if(heart(name,x,y))return 'heart';
 if(inside(boxes.lids[name],x,y))return 'closed';
 if(Math.min(r,g,b)>=128)return 'white';
 let besideWhite=false,interior=true;
 for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
  const i=index+(j*106+k)*4;
  if(old[i+3]<115)interior=false;
  if(old[i+3]>=128&&Math.min(old[i],old[i+1],old[i+2])>=128)besideWhite=true;
 }
 // The outer matte can touch the eye in extreme directions. It belongs to the body.
 const low=Math.min(r,g,b),high=Math.max(r,g,b);
 if(besideWhite&&(interior||high<20||low>=36&&high-low<=14))return 'eyeEdge';
 return null;
}
const roles=['empty','coat','tip','innerEar','rim','bodyLight','paw','tail','fringe','white','eyeEdge','heart','closed'];
function materialize(name,pixels,mask){
 const old=Buffer.from(pixels),pitch=106;
 let top=114,bottom=0;
 for(let i=3;i<old.length;i+=4)if(old[i]>=115){
  const y=Math.floor(i/4/pitch);top=Math.min(y,top);bottom=Math.max(y,bottom);
 }
 for(let i=0;i<old.length;i+=4){
  const a=old[i+3];if(!a)continue;
  const x=(i/4)%pitch,y=Math.floor(i/4/pitch),base=old.readUInt32BE(i);
  const protectedRole=expression(name,x,y,base,old,i);
  if(protectedRole){mask[i/4]=roles.indexOf(protectedRole);continue;}
  // A stroke drawn directly with an S1 ink is already on the target scale.
  // Reapplying the Work value curve here would crush the breast line.
  if(name.startsWith('cue/')&&drawnInks.has(base)){
   mask[i/4]=roles.indexOf('bodyLight');continue;
  }
  const c=pixels.readUInt32BE(i),[r,g,b]=rgb(c);
  const d=y-top,h=bottom-y;
  const side=[-4,4,-4*pitch,4*pitch].some(k=>old[i+k+3]<115);
  const warm=r>b+5||g>r+6;
  // A brown matte can be as bright as the violet rim, but has an anomalously low blue channel.
  const signal=warm?Math.max(b,r):b;
  const head=d<30, ear=d<=5, feet=h<=7, tail=x<45&&h<=17;
  let color;
  if(signal<=37){
   // Reuse the actual Normal coat texture only on a corresponding dark patch.
   // Never borrow an outline or expression from the reference.
   const sy=head?d+16:Math.max(47,90-h),sx=x;
   const original=ref(sx,sy);
   const mid=signal>=24&&signal<=33&&(original&255)===255&&blue(original)>=21&&blue(original)<=35;
   color=mid?original:steps[signal<=23?21:signal>=34?35:28];
  }else{
   // Opaque tip, inner ear, undercoat, paw and side lights have separate value ranges.
   // Preserve thin shadows and the order of the highlights, even on moving legs.
   let level;
   if(ear)level=side?Math.min(119,signal*.54+53):d<=2?Math.min(112,signal*.72+28):signal*.87;
   else if(head)level=signal*(side?.91:.82);
   else if(feet||tail)level=signal*(feet?.76:.80);
   else level=signal*(side?.92:.84);
   if(a<115)level=Math.min(98,Math.max(35,level));
   color=shade(level,r,g,b,warm||a<115);
  }
  const role=a<115?'fringe':signal<=37?'coat':ear?'tip':side?'rim':
     head?'innerEar':feet?'paw':tail?'tail':'bodyLight';
  mask[i/4]=roles.indexOf(role);
  pixels.writeUInt32BE(((color&0xffffff00)|a)>>>0,i);
 }
 return pixels;
}
module.exports={paints,materialize,roles,expression,ref,heart,ramp};
