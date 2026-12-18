const poseCache=new Map();
const cellIndex=new Map(D.grid.names.map((name,index)=>[name,index]));
function surface(){
 const canvas=document.createElement('canvas');
 canvas.width=W;
 canvas.height=H;
 canvas.getContext('2d',{willReadFrequently:true});
 return canvas;
}
// Every cached drawing consists of flat G × G cells. Scan a tile once,
// keeping all geometry in the original stage coordinates for the emitter.
const sampleGrid=document.createElement('canvas');
sampleGrid.width=W/G;sampleGrid.height=H/G;
const readGrid=sampleGrid.getContext('2d',{willReadFrequently:true});
readGrid.imageSmoothingEnabled=false;
function bounds(c){
 const w=W/G,h=H/G;
 readGrid.clearRect(0,0,w,h);
 readGrid.drawImage(c,0,0,w,h);
 const pixels=readGrid.getImageData(0,0,w,h).data;
 const edges=[],protectedTiles=new Set(),repair=new Uint32Array(w*h),lut=D.repairRGB;
 let top=H,bottom=0;
 for(let row=0;row<h;row++){
  const y=row*G;
  let left=W,right=-1;
  for(let col=0;col<w;col++){
   const idx=row*w+col,i=idx*4,alpha=pixels[i+3];
   if(!alpha)continue;
   const x=col*G,r=pixels[i],green=pixels[i+1],b=pixels[i+2];
   if(alpha>=115){left=Math.min(left,x);right=x;}
   repair[idx]=(lut[0][r]<<16)|(lut[1][green]<<8)|lut[2][b];
   if(Math.min(r,green,b)>=105 || (r>=81 && r-green>=18 && r-b>=7)){
    for(let dy=-G;dy<=G;dy+=G)for(let dx=-G;dx<=G;dx+=G)
     protectedTiles.add((y+dy)*W+x+dx);
   }
  }
  if(right>=0){edges[y]=[left,right];top=Math.min(top,y);bottom=y;}
 }
 return {top,bottom,edges,protectedTiles,repair};
}
function bitmap(p){
 if(p.eye)return gazeBitmap(p);
 const base=p.layer?actionBitmap(p):sourceCel(p);
 return p.closingTick===undefined?base:closingBitmap(p,base);
}
function sourceCel(p){
 // A stop combines local cuts, not a row of its own on the upstream sheet.
 // Keep the public diagnostic source lookup valid on those drawings too.
 if(p.partName?.startsWith('stop/')){
  const art=D.parts[p.partName].art;
  return sourceCel(art?cell(...art):{n:'idle',k:p.s1,dy:0});
 }
 const key=p.cel||[p.n,p.n==='idle'?D.normalIds[p.k]:p.k,p.dy].join('/');
 if(poseCache.has(key))return poseCache.get(key);
 const canvas=surface(),g=canvas.getContext('2d');
 g.imageSmoothingEnabled=false;
 // Source selection is the only difference between the two sheets.
 // Both are rendered once with the same integer pixel pitch.
 const idle=p.n==='idle'&&!p.cel;
 const directional=p.cel?.startsWith('turn');
 const keyName=directional?'gaze'+p.k:p.cel?'cue/'+p.cel:p.n+p.k;
 const id=idle?D.normalIds[p.k]:cellIndex.get(keyName);
 const [w,h,c]=idle?D.normalCell:[D.grid.width,D.grid.height,D.grid.columns];
 g.drawImage(idle?idleImage:gridImage,id%c*w,Math.floor(id/c)*h,w,h,0,0,W,H);
 const result={canvas,...bounds(canvas)};
 // Particle cuts follow the registered action's geometry, independent of the new coat hue.
 if(!idle)result.protectedTiles=new Set(D.guards[id].map(k=>Math.floor(k/w)*G*W+(k%w)*G));
 if(poseCache.size>=80)poseCache.delete(poseCache.keys().next().value);
 poseCache.set(key,result);
 return result;
}
function art(p){ctx.clearRect(0,0,W,H);ctx.drawImage(bitmap(p).canvas,0,0);}
function anchor(i,p){
 if(p.eye||p.still)return D.anchors[p.s1][i];
 if(p.n==='idle'&&!p.cel)return D.anchors[p.k][i];
 const e=D.events[i],b=bitmap(p);
 let y=p.cel?grid(b.top+(b.bottom-b.top)*clamps((e.ref_y-65)/300)):
  D.workAnchors[p.row+','+p.col][i][1]+grid(p.dy+2);
 if(p.layer){
  y=D.anchors[p.s1][i][1];
  if(y<46*G)y+=D.parts[p.partName].head[1]*G;
 }
 y=Math.max(b.top,Math.min(y,b.bottom));
 while(!b.edges[y]&&y<b.bottom)y+=G;
 const pin=e.tail&&e.s<0?b.tailPins?.[y/G-81]:undefined;
 return [pin??b.edges[y][e.s<0?0:1],y];
}
