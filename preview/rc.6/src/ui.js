const poseLabel=p=>p.beat||p.cel||p.n+p.k;
let painted=null;
function render(t){
 const p=pose(t);
 const body=p.eye||p.liveRest?{n:'idle',k:p.s1,dy:0}:p;
 art(body);out.clearRect(0,0,W,H);
 const set=options.particles?particles(t,body):{list:[],count:0};
 if(body.n==='idle'&&!body.cel&&set.upstream){
  // Unmixed Normal releases come straight from the approved full loop.
  out.clearRect(0,0,W,H);out.imageSmoothingEnabled=false;
  out.drawImage(normalCycle,body.k%16*106,Math.floor(body.k/16)*114,106,114,0,0,W,H);
 }else out.drawImage(S,0,0);
 if(p.eye)drawEyes(out,p.s1,p.eye);

 painted=p;
 Object.assign(C.dataset,{state:p.n,frame:p.k,phase:p.phase||'clip',step:p.step??-1,
   tiles:set.count,fragments:set.list.length,pose:poseLabel(p)});
 present?.(p);
 if(previous!==p.n){
  const before=previous;
  previous=p.n;
  config.onStateChange?.(p.n,before);
 }
 return set;
}
