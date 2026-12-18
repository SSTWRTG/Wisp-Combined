// One pixel = one cell of the Normal grid. Only fully covered face pixels
// may be touched. The build checks all 240 phases including particle repairs.
function eyeKey(p){
 if(!p.cel)return p.n==='gaze'?'gaze'+p.k:null;
 if(p.cel==='center'||p.cel.startsWith('focus'))return 'cue/'+p.cel;
 if(p.cel.startsWith('turn'))return 'gaze'+p.cel.slice(4);
 return null;
}
function inkCells(g,pixels,dx=0,dy=0){
 for(const [x,y,hex] of pixels){
  g.fillStyle='#'+hex;
  g.fillRect((x+dx)*G,(y+dy)*G,G,G);
 }
}
function drawEyes(g,tick,key){
 const set=D.eyes, id=D.normalIds[tick], lid=set.blink[tick];
 if(lid===2||key==='cue/center')return;
 inkCells(g,set.erase[id]);
 if(lid===1){
  const d=Number(key.replace(/^gaze|^cue\/focus/,''))*Math.PI/8;
  inkCells(g,set.half[id],Math.round(Math.sin(d)),-Math.round(Math.cos(d)));
 }else inkCells(g,set.eyes[key]);
}
function keepBitmap(key,canvas){
 const result={canvas,...bounds(canvas)};
 if(poseCache.size>=80)poseCache.delete(poseCache.keys().next().value);
 poseCache.set(key,result);return result;
}
function gazeBitmap(p){
 const key='S1/'+D.normalIds[p.s1]+'/'+p.eye;
 if(poseCache.has(key))return poseCache.get(key);
 const c=surface(),g=c.getContext('2d');
 g.drawImage(sourceCel({n:'idle',k:p.s1,dy:0}).canvas,0,0);
 drawEyes(g,p.s1,p.eye);
 return keepBitmap(key,c);
}

// Image identity is decided at each pose boundary. Sampling the live phase at
// entry and the upcoming phase at release avoids jumping to Normal cell 0.
const glance={working:[-1,1],greeting:[0,-1],movingLeft:[-1,0],movingRight:[1,0],
 waiting:[-1,0],sad:[0,1],hop:[0,-1],review:[0,1]};
function tailAt(key,elapsed){
 let value=0;
 for(const [at,tip] of routes.tail[key]||[])if(at<=elapsed)value=tip;
 return value;
}
// The contact pins keep the previous release clock. The raised strand
// has its own drawings, after the first mouth opening. Sampling an S1
// curl at the start of each exposure keeps every in-between fully held.
function tipExposure(p,key,start,t,from){
 let frame=from?.tip||0, base=from?.tipBase;
 for(const [delta,index] of routes.tip[key]||[]){
  if(t<start+delta)break;
  frame=index;
  base=normalTick(start+delta);
 }
 p.tip=frame;
 p.tipBase=base;
}
function registerParts(p,plan,t){
 if(plan.returning){
  const from=plan.from, step=from.n==='movingLeft'||from.n==='movingRight';
  const partName='stop/'+p.cel, atRest=step&&!D.parts[partName].cut;
  // The high note first closes the mouth alone. Other releases start
  // tucking the tip on their first drawing.
  if(from.n==='greeting'){
   const depth=Math.min(from.tip,12-from.tip);
   tipExposure(p,'return'+depth,plan.at,t,from);
   const height=from.tail||0;
   const key='stop'+from.k+'_'+height;
   // The mouth finishes on its own clock. Let the free end tuck through
   // neighbouring drawings during the existing, bounded release.
   p.tail=routes.tail[key]?tailAt(key,t-plan.at):Math.max(0,height-p.step-1);
   p.recoil=p.tail<height||from.recoil;
   if(p.tail<=1&&plan.end>=from.stroke+140)p.curlTick=normalTick(from.stroke+140);
  }
  return {...p,partName,layer:true,liveEyes:step,s1:step?normalTick(t):from.s1,
          still:!D.parts[partName].cut,liveRest:atRest,restore:atRest};
 }
 if(!p.cel&&p.n==='idle')return p;
 // On a blink, keep the eyelid the cat was wearing at 'listen'. A shortened
 // return during wake has no seated pickup and uses its own drawings.
 if(plan.n==='review' && p.part==='entry' && plan.entry.length>=routes.enter.review.length){
  const slot=D.parts['lids/'+p.cel];
  if(slot){
   const tick=normalTick(plan.clipAt-duration(routes.enter.review));
   const lid=D.eyes.blink[tick];
   if(lid===2||lid===1&&!slot.slit)p={...p,closingTick:tick};
  }
 }
 let part=p.cel?'cue/'+p.cel+(p.variant?'/'+p.variant:''):p.n+p.k;
 const start=!p.cel?plan.clipAt+sum(plan.times.slice(0,p.k)):null;
 if(routes.tail[part]){
  // Never start a new flick during the short hold after a click.
  const stop=history.find(h=>h.tailStop<=t&&t<h.at);
  const hold=history.find(h=>(h.from?.tipCut??h.tailStop)<=t&&t<h.at);
  if(hold){
   p.tip=hold.from.tip;p.tipBase=hold.from.tipBase;
   p.tipCut=hold.from.tipCut??hold.tailStop;
  }else{
   tipExposure(p,part,start,t);
  }
  p.tail=stop?stop.from.tail:tailAt(part,t-start);
  p.recoil=stop?stop.from.recoil:p.k===3||p.k===2&&t-start>=84;
  p.stroke=start;
  // The last face lasts 280 ms. Sample the loose curl again as the
  // mouth closes, or it would miss a whole S1 tail drawing at release.
  if(p.k===3&&p.tail<=1)p.curlTick=normalTick(start+140);
 }
 let beat=null;
 for(const [at,name] of D.beats[part]||[]){
  if(t<start+at)break;
  beat=name;
 }
 if(beat)part='local/'+beat;
 const cut=D.parts[part];
 if(!cut)return p;
 let stamp,pickup=null,restore=false,half=false;
 if(p.cel){
  const steps=plan[p.part];
  stamp=p.until-steps[p.step][1];
  const first=plan.entry.length-(routes.enter[plan.n]?.length||0);
  if(p.part==='entry'&&p.step===first&&p.cel===routes.enter[plan.n]?.[0][0]){
   pickup=glance[plan.n];
  }
  restore=(p.part==='exit'||plan.n==='idle')&&p.step===steps.length-1;
  if(restore)stamp=p.until;
  // Don't jump straight from a sealed S1 eyelid to a wide-open eye, or
  // vice versa. Use the original half-shut S1 drawing for the intervening beat.
  if(!pickup&&!restore&&!cut.cut){
   const nextClosed=p.step===steps.length-2 && (p.part==='exit'||plan.n==='idle')
    && D.eyes.blink[normalTick(p.until+steps.at(-1)[1])]===2;
   const fromClosed=p.part==='entry'&&p.step===first+1&&first>=0
    && D.eyes.blink[normalTick(stamp-steps[first][1])]===2;
   half=nextClosed||fromClosed;
  }
 }else{
  stamp=start;
 }
 // 'plant' can be a preparation, an interrupted raised wrist or the
 // ordinary exit. The last one used to paste a wrist for exactly 55 ms.
 const step=p.n==='movingLeft'||p.n==='movingRight';
 const belongsToExit=p.cel&&(p.part==='exit'||p.step<plan.entry.length-(routes.enter[plan.n]?.length||0));
 const planting=p.cel==='plantLeft'||p.cel==='plantRight';
 const stepReturn=p.cel==='settle'||(planting&&belongsToExit);
 const atRest=(stepReturn&&!p.variant)||(step&&!p.cel&&p.k>=6&&!beat);
 const liveStep=stepReturn||step&&(!p.cel||planting||pickup);
 let liveEyes=false;
 if(liveStep){
  // A closing eye never jumps ahead to a future phase or reopens on a
  // different step. The blink and breath are sampled on the same clock.
  const tick=normalTick(t);
  liveEyes=!!D.eyes.blink[tick]||stepReturn||(!p.cel&&p.k>=6);
  stamp=t;
  if(atRest)restore=true;
  half=false;
 }
 const s1=normalTick(stamp);
 return {...p,s1,partName:part,layer:true,beat,liveEyes,liveRest:atRest,pickup,restore,half,still:atRest||!cut.cut};
}
function copyRuns(g,image,runs,dx=0,dy=0){
 g.save();g.beginPath();
 for(let i=0;i<runs.length;i+=3)g.rect(runs[i]*G,runs[i+1]*G,runs[i+2]*G,G);
 g.clip();g.clearRect(0,0,W,H);if(image)g.drawImage(image,dx*G,dy*G);g.restore();
}
function closingBitmap(p,base){
 const key=['closing',p.cel,D.normalIds[p.s1],D.normalIds[p.closingTick]].join('/');
 if(poseCache.has(key))return poseCache.get(key);
 const c=surface(),g=c.getContext('2d'),part=D.parts['lids/'+p.cel];
 g.drawImage(base.canvas,0,0);
 const source=sourceCel({n:'idle',k:p.closingTick,dy:0});
 copyRuns(g,source.canvas,part.mask,...part.head);
 return keepBitmap(key,c);
}
function actionBitmap(p){
 const id=D.normalIds[p.s1],part=D.parts[p.partName];
 const curlId=D.normalIds[p.curlTick]??id;
 const tipId=D.normalIds[p.tipBase]??id;
 const key=['layer',p.partName,id,p.pickup,p.restore,p.half,p.liveEyes,p.tail,curlId,p.recoil,p.tip,tipId].join('/');
 if(poseCache.has(key))return poseCache.get(key);
 const base=sourceCel({n:'idle',k:p.s1,dy:0}).canvas;
 if(p.restore)return sourceCel({n:'idle',k:p.s1,dy:0});
 const c=surface(),g=c.getContext('2d');
 g.imageSmoothingEnabled=false;
 g.drawImage(base,0,0);
 const under=D.eyes.erase[id];
 if(p.pickup){
  // The only movement at button-down is the seated cat's own small glance.
  if(!D.eyes.blink[p.s1]){
   inkCells(g,under);
   const [dx,dy]=p.pickup;
   for(const [x,y] of under)g.drawImage(base,x*G,y*G,G,G,(x+dx)*G,(y+dy)*G,G,G);
  }
 }else{
  if(!p.liveEyes)inkCells(g,under);
  const [dx,dy]=part.head;
  if(dx||dy){
   // Translate the head as a single rigid drawing, ending inside the collar.
   const h=46*G;
   g.clearRect(0,0,W,h+dy*G);
   g.drawImage(base,0,0,W,h,dx*G,dy*G,W,h);
   if(!p.liveEyes)inkCells(g,under,dx,dy);
  }
  if(p.half)inkCells(g,D.eyes.half[D.eyes.halfId]);
  else{
   const runs=p.liveEyes?part.limb:part.mask;
   if(part.home)copyRuns(g,base,part.home);
   if(runs?.length)copyRuns(g,sourceCel(p).canvas,runs,0,part.eyeDy||0);
   if(part.detail){
    const {n,k,dx,dy,runs,clear}=part.detail;
    if(clear)copyRuns(g,null,clear);
    copyRuns(g,sourceCel(cell(n,k)).canvas,runs,dx,dy);
   }
   if(part.paint)inkCells(g,part.paint);
   if(p.tip){
    // One mask, one drawing. The S1 source is exposed again as the
    // rounded end touches down, with the correct current curl.
    const runs=D.parts['tail/area'];
    if(p.tip===12)copyRuns(g,sourceCel({n:'idle',k:p.tipBase,dy:0}).canvas,runs);
    else{
     const frame=D.parts['tail/lookup'][p.tip-1][tipId];
     copyRuns(g,null,runs);
     inkCells(g,D.parts['tail/frames'][frame]);
    }
   }
  }
 }
 const result=keepBitmap(key,c);
 if(p.tail&&!p.still){
  // Only the attachment coordinates are registered. Visible contours,
  // colour recovery and existing airborne trajectories are independent.
  const pins=D.parts['tail/pins'][(p.recoil?'back':'')+p.tail];
  const height=D.parts['tail/lift'][curlId];
  result.tailPins=pins.map(row=>G*(Array.isArray(row)?row[height]:row));
 }
 return result;
}

