// Store decisions on the same absolute clock as the particle releases. The only
// mutable part of a plan is the queue of future commands, never a displayed cel.
const routes = D.routes;
const history = [{n:'idle', at:-Infinity, direction:-1, end:-Infinity}];
const hopTimes = D.hop.map(step=>step[2]);
const sum = times=>times.reduce((a,b)=>a+b,0);
const duration = steps=>sum(steps.map(step=>step[1]));
function currentPlan(t) {
 for(let i=history.length-1; i>0; i--) if(history[i].at<=t) return history[i];
 return history[0];
}
function schedule(plan, now) {
 while(history.length>1 && history.at(-1).at>now) history.pop();
 history.push(plan);
 // Maximum release age in the authored events is under 2.56 seconds.
 while(history.length>1 && history[1].at<now-3800) history.shift();
}
const normalTick=t=>Math.floor(mod(t,9600)/40+1e-6)%240;
function resting(t, direction=-1) {
 if(direction>=0) return {n:'gaze',row:9+(direction>>3),col:direction%8,dy:0,k:direction};
 return {n:'idle',k:normalTick(t),dy:0};
}
function cell(n,k) {
 const hop=n==='hop';
 return {n,row:R[n].row,col:hop?chain[k][0]:k,dy:hop?chain[k][1]:0,k};
}
function held(plan,steps,start,t,part) {
 let until=start;
 for(const [step,[cel,ms]] of steps.entries()) {
  until+=ms;
  if(t<until) {
   const gaze=plan.direction>=0;
   return {variant:steps[step][2],n:gaze?'gaze':plan.n,k:gaze?plan.direction:step,cel,step,until,
           phase:'bridge',part,dy:0};
  }
 }
}
function plannedPose(t,plan) {
 if(t>=plan.end) return resting(t,plan.direction);
 if(t<plan.clipAt) return held(plan,plan.entry,plan.at,t,'entry');
 if(t<plan.exitAt) return cell(plan.n,frame(plan.times,t-plan.clipAt,plan.n==='review'));
 return held(plan,plan.exit,plan.exitAt,t,'exit');
}
function pose(t) {
 const plan=currentPlan(t), p=plannedPose(t,plan);
 // A pointer request selects an eye pair only. Body time is independent of
 // the held pair, including the journey back to center before a button action.
 const gaze=eyeKey(p);
 if(gaze) return {...p,eye:gaze,s1:normalTick(t)};
 return registerParts(p,plan,t);
}
function actionPlan(n,at,entry) {
 const clipAt=at+duration(entry);
 const times=n==='idle'?[]:n==='hop'?hopTimes:R[n].durationsMs;
 const exitAt=n==='review'?Infinity:clipAt+sum(times);
 const exit=n==='review'?[]:routes.exit[n]||[];
 return {n,at,entry,times,clipAt,exitAt,exit,end:exitAt+duration(exit),direction:-1};
}
function recovery(p,n) {
 if(p.cel) {
  // A held turn contains the complete directional eye drawing. Finish the
  // return through the same two existing poses used by a settled look.
  if(p.cel.startsWith('turn'))return [['focus'+p.cel.slice(4),38],['center',42]];
  if(p.cel.startsWith('focus'))return [['center',42]];
  const wakeIndex=routes.exit.review.findIndex(([name])=>name===p.cel);
  if(wakeIndex>=0 && wakeIndex<7) {
   if(n==='review') return [];
   return routes.exit.review.slice(wakeIndex+1);
  }
  if(p.n==='review' && routes.cancel[p.cel]) return routes.cancel[p.cel];
  return [];
 }
 if(p.n==='review') return routes.exit.review;
 if(p.n==='gaze') return [['focus'+p.k,38],['center',42]];
 // Once compression has begun we keep the original jump through its
 // landing and rebound. The following action already has its own pickup.
 if(p.n==='hop' && p.k>=1)return n==='idle'?routes.exit.hop.slice(-1):[];
 return routes.exit[p.n]||[];
}
// Releasing a gesture is a bounded, non-looping piece of the *old* action.
// A new intent can only replace its destination. The release never restarts.
function releaseSteps(p){
 const key=p.beat||p.n+p.k;
 if(Object.hasOwn(routes.release,key))return routes.release[key];
 if(p.n==='movingLeft'||p.n==='movingRight'){
  const steps=[];
  if([1,2,4,5].includes(p.k))steps.push([p.n+'Toe'+p.k,52]);
  if(p.k>=2&&p.k<=5)steps.push([p.n+'Ears',46],[p.n+'Balance',40]);
  return steps;
 }
 if(p.n==='waiting'){
  const steps=[];
  if(p.k===2||p.k===3)steps.push(['incline',46]);
  if(p.k>=1&&p.k<=4)steps.push(['perk',48]);
  return [...steps,['steady',50]];
 }
 if(p.n==='sad')return p.k>=2&&p.k<=5?[['soften',58]]:[];
 return [];
}
function startRelease(p,n,t){
 const plan=currentPlan(t),key=p.n+p.k;
 const start=plan.clipAt+sum(plan.times.slice(0,p.k));
 const limit=D.beats[key]?.find(([offset])=>start+offset>t)?.[0]??plan.times[p.k];
 // Keep the current drawing on the input frame. A late click must not
 // advance through the next scheduled drawing before beginning to settle.
 const at=Math.min(t+32,start+limit);
 const steps=releaseSteps(p);
 const back=actionPlan('idle',at,steps);
 back.n=p.n;back.returning=true;back.from=p;
 if(p.n==='greeting')back.tailStop=t;
 if(steps.length)schedule(back,t);
 const next=actionPlan(n,back.end,routes.enter[n]||[]);
 // A click before the first lift has no release drawing of its own.
 // Keep the clicked curl through the input hold, even on that path.
 if(!steps.length&&p.n==='greeting'){next.tailStop=t;next.from=p;}
 schedule(next,steps.length?at:t);
}
function change(n,t=clock) {
 if(n!=='idle' && !R[n]) throw Error('Unknown action '+n);
 const p=pose(t);
 const back=history.find(x=>x.returning&&t<x.end);
 if(back){
  face=-1;
  schedule(actionPlan(n,back.end,routes.enter[n]||[]),Math.max(t,back.at));
  return;
 }
 if(!p.cel&&['working','greeting','movingLeft','movingRight','waiting','sad'].includes(p.n)){
  face=-1;
  startRelease(p,n,t);
  return;
 }
 if(n==='review' && p.n==='review') {
  while(history.at(-1).at>t)history.pop();
  return;
 }
 // Pending destinations share the original landing deadline. A second click
 // replaces only that future command, never a pose already in flight.
 const airborne=!p.cel&&p.n==='hop'&&p.k>=1;
 const start=airborne?currentPlan(t).exitAt:(p.until??t);
 let entry=routes.enter[n]||[];
 if(p.cel && n==='review') {
  const backToSleep={stir:9,raise:9,peek:8,prop:7,lift:5,straighten:4,sitBack:3};
  entry=entry.slice(backToSleep[p.cel]??0);
 }
 const steps=[...recovery(p,n),...entry];
 if(!steps.length && n==='idle' && p.cel && !p.cel.startsWith('focus')) steps.push(['quiet',58]);
 face=-1;
 schedule(actionPlan(n,start,steps),t);
}
function look(direction,t=clock) {
 if(direction===face) return;
 // A queued stop can contain the landing or wake. Only a previous pointer
 // request may be replaced by the new direction, never a queued button.
 const pending=history.find(item=>item.at>t && !item.pointer && !item.returning);
 const plan=pending||currentPlan(t);
 if(plan.n==='review') return;
 face=direction;
 const p=pose(t);
 // During a wake or landing, the pointer is queued behind the support
 // poses. It can only retarget the eyes at the next eye boundary.
 const waiting=!!pending || t<plan.end && (plan.n!=='idle' || (p.cel && !p.cel.startsWith('focus') && !p.cel.startsWith('turn') && p.cel!=='center'));
 const start=waiting?plan.end:(p.until??t);
 const from=waiting?-1:plan.direction;
 const cues=[];
 if(direction<0) {
  if(from>=0 && p.cel!=='center') cues.push(['focus'+from,38]);
  if(from>=0) cues.push(['center',50]);
 } else {
  const distance=from<0?8:Math.abs(mod(direction-from+8,16)-8);
  if(distance>=5 && p.cel!=='center') cues.push(['center',40]);
  if(distance===1)cues.push(['turn'+direction,48]);
  else if(distance>=2 || p.cel) cues.push(['focus'+direction,48]);
 }
 const next=actionPlan('idle',start,cues);
 next.direction=direction;next.pointer=true;
 schedule(next,pending?pending.at:t);
}

