// All transitions are held cels. The head travels first, paws settle last.
// Copy horizontal pixel strips so ears and paws keep their own proportions.
const poseCache=new Map();
const bridgeCache=new WeakMap();
function surface(){const c=document.createElement('canvas');c.width=W;c.height=H;return c;}
function bounds(c){
 const pixels=c.getContext('2d').getImageData(0,0,W,H).data;
 let top=H,bottom=0;
 const edges=[];
 for(let y=0;y<H;y+=G){
  let left=W,right=-1;
  for(let x=0;x<W;x++)if(pixels[((y+2)*W+x)*4+3]>=115){left=Math.min(left,x);right=x;}
  if(right>=0){edges[y]=[grid(left),grid(right)];top=Math.min(top,y);bottom=y;}
 }
 return {top,bottom,edges};
}
function bitmap(p){
 if(p.snapshot)return p.snapshot;
 const key=p.mix?null:[p.n,p.k,p.dy].join('/');
 const bridgeKey=p.mix?[p.n,p.k,p.dy,p.mix.k,p.mix.count].join("/"):null;
 const cache=p.mix?bridgeCache.get(p.mix.from):null;
 if(cache?.has(bridgeKey))return cache.get(bridgeKey);
 if(key&&poseCache.has(key))return poseCache.get(key);
 const canvas=surface(),g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
 if(p.mix){
  const {from,to,k,count}=p.mix, a=bitmap(from),b=bitmap(to);
  const f=(k+1)/(count+1),snap=v=>Math.round(v/G)*G;
  // Delayed change of support. The head, chest and paws change drawings
  // independently, with the feet remaining at the interpolated ground line.
  const parts=[[0,.53,.49],[.53,.84,.62],[.84,1,.74]];
  const edge=(v,s)=>snap(v.top+(v.bottom+G-v.top)*s);
  for(const [lo,hi,switchAt] of parts){
   const source=f<switchAt?a:b;
   const y0=edge(source,lo),y1=edge(source,hi);
   const dest=snap(edge(a,lo)*(1-f)+edge(b,lo)*f);
   const limit=snap(edge(a,hi)*(1-f)+edge(b,hi)*f);
   const stride=Math.max(G,limit-dest);
   for(let y=dest;y<limit;y+=G){
    const sy=Math.min(y1-G,y0+G*Math.floor((y-dest)*(y1-y0)/stride/G));
    const dx=lo===0&&k===0?-G:lo>=.84&&k===count-1?G:0;
    const ra=a.edges[Math.min(a.bottom,edge(a,lo)+snap((y-dest)/stride*(edge(a,hi)-edge(a,lo))))];
    const rb=b.edges[Math.min(b.bottom,edge(b,lo)+snap((y-dest)/stride*(edge(b,hi)-edge(b,lo))))];
    const actual=source.edges[sy];
    if(!ra||!rb||!actual){g.drawImage(source.canvas,0,sy,W,G,dx,y,W,G);continue;}
    const left=snap(ra[0]*(1-f)+rb[0]*f),right=snap(ra[1]*(1-f)+rb[1]*f);
    // Register individual four-pixel columns to the two silhouettes.
    // Each band follows its local outline; the planted paws have their own band.
    for(let x=left;x<=right;x+=G){
     const ratio=(x-left)/Math.max(G,right-left);
     const sx=snap(actual[0]+ratio*(actual[1]-actual[0]));
     g.drawImage(source.canvas,sx,sy,G,G,x+dx,y,G,G);
    }
   }
  }
 }else if(p.n==='idle'){
  const id=D.normalIds[p.k],[w,h,c]=D.normalCell;
  g.drawImage(idleImage,id%c*w,Math.floor(id/c)*h,w,h,0,0,W,H);
 }else{
  const w=D.layout.frameWidth,h=D.layout.frameHeight,[x,y,dw,dh]=D.stage.workRect;
  g.drawImage(p.n==="gaze"?gazeImage:petImage,p.col*w,(p.n==="gaze"?p.row-9:p.row)*h,w,h,x,y+p.dy,dw,dh);
 }
 const result={canvas,...bounds(canvas)};
 if(p.mix){const group=cache||new Map();if(group.size>=24)group.clear();group.set(bridgeKey,result);bridgeCache.set(p.mix.from,group);}
 if(key){if(poseCache.size>=96)poseCache.delete(poseCache.keys().next().value);poseCache.set(key,result);}
 return result;
}
function freezePose(p){return p.mix?{n:p.n,k:p.k,snapshot:bitmap(p)}:p;}
function art(p){ctx.clearRect(0,0,W,H);ctx.drawImage(bitmap(p).canvas,0,0);}
function anchor(i,p){
 if(p.n==='idle'&&!p.mix&&!p.snapshot)return D.anchors[p.k][i];
 const e=D.events[i],b=bitmap(p);
 let y=p.mix||p.snapshot?grid(b.top+(b.bottom-b.top)*clamps((e.ref_y-65)/300)):
 D.workAnchors[p.row+','+p.col][i][1]+grid(p.dy+2);
 y=Math.max(b.top,Math.min(y,b.bottom));
 while(!b.edges[y]&&y<b.bottom)y+=G;
 return [b.edges[y][e.s<0?0:1],y];
}
