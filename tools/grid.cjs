// Build stage-aligned render cels. Original transparent art and the LUT are inputs only.
// Registration runs on the original geometry and contrast. Material assignment follows registration.
const {materialize,roles,ramp,paints}=require('./materials.cjs');
const {PNG}=require('pngjs');
const fs=require('node:fs');
const load=name=>PNG.sync.read(fs.readFileSync('assets/'+name));
const config=require('../assets/wisp.json');
const bridges=require('../assets/bridges.json');
const work=load(config.workTexture),gaze=load(config.gazeTexture),poses=load(bridges.texture);
const [left,top,width,height]=config.stage.workRect;
const side=4,cols=12,w=106,h=114;
const names=[],data=[];
function texel(im,x,y){
 return im.data.readUInt32BE(4*(y*im.width+x));
}
function choose(samples,name,x,y){
 // Keep the two light peaks and the notch of each tiny tongue. Both values
 // are picked from the same source block as the destination pixel.
 if(name==='greeting1' && y===152 && x>=208 && x<=220 ||
    name==='greeting2' && y===152 && x>=216 && x<=232){
  const notch=name==='greeting1'?(x===212||x===216):x===224;
  return samples.reduce((a,b)=>((a>>>24)>(b>>>24))!==notch?a:b);
 }
 // The scan starts in the centre, so ties stay inside the local stroke.
 let coverage=0,bright=0,pink=0,rim=0;
 for(const c of samples) {
  const a=c&255,r=c>>>24,g=c>>>16&255,b=c>>>8&255;
  coverage+=a;
  if(b>=65&&b-r>=12&&b-g>=14)rim+=a;
  if(Math.min(r,g,b)>150)bright+=a;
  if(r>=81&&r-g>=18&&r-b>=7)pink+=a;
 }
 if(coverage===0)return 0;
 const target=coverage/16;
 let bestScore=-Infinity,chosen=0;
 for(const c of samples){
  const a=c&255,r=c>>>24,g=c>>>16&255,b=c>>>8&255;
  const eye=Math.min(r,g,b)>150;
  const tongue=r>=81&&r-g>=18&&r-b>=7;
  const score= -Math.abs(a-(target>=128?255:target*.18))
      + (eye?(bright>=1440?220+Math.min(r,g,b)*.16:-230):0)
      + (tongue?(pink>=1020?100:-95):0)
      - (bright>0&&bright<1440&&!eye?Math.min(r,g,b)*.15:0)
      + (bright===0&&pink===0&&rim>=1275&&b>=65&&b-r>=12&&b-g>=14?12:0);
  if(score>bestScore){bestScore=score;chosen=c;}
 }
 return chosen;
}
function add(name,read){
 names.push(name);
 const pixels=Buffer.alloc(w*h*4);
 const samples=new Array(16);
 for(let v=32;v<376;v+=side)for(let u=92;u<336;u+=side){
  let i=0;
  for(const y of [2,1,3,0])for(const x of [2,1,3,0])samples[i++]=read(u+x,v+y);
  pixels.writeUInt32BE(choose(samples,name,u,v),(v/4*w+u/4)*4);
 }
 data.push(pixels);
}
function cell(name,src,row,col,dy=0){
 add(name,(x,y)=>{
  const u=x-left,v=y-top-dy;
  if(u<0||u>=width||v<0||v>=height)return 0;
  return texel(src,col*192+Math.floor((u+.5)*192/width),row*208+Math.floor((v+.5)*208/height));
 });
}
for(const [n,def] of Object.entries(config.layout.animationRows)){
 if(n==='idle')continue;
 if(n==='hop'){
  for(const [i,[col,dy]] of config.hop.entries())cell(n+i,work,def.row,col,dy);
 }else def.durationsMs.forEach((_,i)=>cell(n+i,work,def.row,i));
}
for(let i=0;i<16;i++)cell('gaze'+i,gaze,i>>3,i%8);
for(const [i,name] of bridges.names.entries()){
 add('cue/'+name,(x,y)=>{
  if(y<bridges.y||x<bridges.x||x>=bridges.x+bridges.cellWidth)return 0;
  return texel(poses,(i%bridges.cols)*bridges.cellWidth+x-bridges.x,
   Math.floor(i/bridges.cols)*bridges.cellHeight+y-bridges.y);
 });
}
// Use the identical fur outline through every eye turn. Keep one coat cell
// between the exposed background and the extreme directional eyes.
const neutral=data[names.indexOf('cue/center')];
for(let k=0;k<16;k++){
 const eye=data[names.indexOf('gaze'+k)];
 for(let y=20;y<48;y++)for(let x=30;x<76;x++){
  const i=4*(y*w+x);
  const rim=[0,-4,4,-w*4,w*4].some(offset=>neutral[i+offset+3]<128);
  if(rim || eye[i+3]!==neutral[i+3])neutral.copy(eye,i,i,i+4);
 }
}
// Finish the weight transfer before identifying the eyes or applying S1 inks.
require('./descent.cjs')(key=>data[names.indexOf('cue/'+key)]);
// Authored collision coordinates are separate from pigment. Keep every existing cut.
const geometry=require('../originals/cut-geometry.json');
const guards=[],masks=[];
const directions=names.flatMap((name,i)=>/^(gaze[0-9]+|cue\/(center|focus[0-9]+))$/.test(name)?[i]:[]);
const registered=new Map(directions.map(i=>[i,Buffer.from(data[i])]));
for(const [i,buf] of data.entries()){
 const mask=Buffer.alloc(w*h);
 materialize(names[i],buf,mask);
 const preset=geometry[names[i]];
 if(preset)guards.push(preset);
 else{
  const cut=new Set();
  for(let k=0;k<mask.length;k++)if(['white','eyeEdge','heart'].includes(roles[mask[k]]))
    for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)cut.add(k+y*w+x);
  guards.push([...cut].sort((a,b)=>a-b));
 }
 masks.push(mask);
}
// When the same underlying texel is exposed in another direction, keep the
// contact ring's identical source ink. No tint may chase the eyes on static fur.
const ring=roles.indexOf('eyeEdge');
for(let k=0;k<w*h;k++){
 const held=new Set();
 for(const i of directions)if(masks[i][k]===ring)held.add(registered.get(i).readUInt32BE(k*4));
 if(!held.size)continue;
 for(const i of directions){
  const raw=registered.get(i).readUInt32BE(k*4);
  if(held.has(raw)){data[i].writeUInt32BE(raw,k*4);masks[i][k]=ring;}
 }
}
// At the end of the tuck the tip is in front of the near paw. Carry
// the narrow crease on the tail side only. Use this pose's own shadow
// and rim samples so the six breathing drawings keep their light changes.
// No alpha, paw, toe, head, eye or contact-line texel is replaced.
for(const name of ['cue/lower','cue/rest','cue/sigh','review0','review1',
                   'review2','review3','review4','review5','cue/stir','cue/raise']){
 const pixels=data[names.indexOf(name)];
 const at=(x,y)=>(y*w+x)*4;
 const shade=(x,y,u,v)=>{
  const a=at(x,y),b=at(u,v);
  if(pixels[a+3]!==255||pixels[b+3]!==255)throw Error('Unexpected tail coverage '+name);
  pixels.copy(pixels,a,b,b+3);
 };
 shade(44,84,43,87);
 shade(43,85,43,87);
 shade(42,86,43,87);
 shade(43,84,41,83);
 shade(42,85,40,84);
}
fs.writeFileSync('assets/guards.json',JSON.stringify(guards));
const color=c=>c.toString(16).padStart(8,'0').slice(0,6);
fs.writeFileSync('assets/materials.json',JSON.stringify({source:'S1',roles,ramp:ramp.map(color),
 strokes:['shadow','rim','light'].map(key=>[key,color(paints[key])])},null,2));
const result=new PNG({width:w*cols,height:h*Math.ceil(names.length/cols)});
for(const [i,pixels] of data.entries()){
 const destX=(i%cols)*w,destY=Math.floor(i/cols)*h;
 for(let y=0;y<h;y++) pixels.copy(result.data,4*((destY+y)*result.width+destX),4*y*w,4*(y+1)*w);
}
const roleMap=new PNG({width:result.width,height:result.height});
for(const [i,mask] of masks.entries()){
 for(let j=0;j<mask.length;j++){
  const x=(i%cols)*w+j%w,y=Math.floor(i/cols)*h+Math.floor(j/w);
  roleMap.data.writeUInt32BE(((mask[j]<<24)|255)>>>0,(roleMap.width*y+x)*4);
 }
}
fs.writeFileSync('assets/roles.png',PNG.sync.write(roleMap));
fs.writeFileSync('assets/grid.png',PNG.sync.write(result));
fs.writeFileSync('assets/grid.json',JSON.stringify({texture:'grid.png',width:w,height:h,columns:cols,names},null,2));
