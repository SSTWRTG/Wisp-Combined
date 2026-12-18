// All mutable state, inputs, observers, caches and timers live in this instance.
const prefs=matchMedia('(prefers-reduced-motion: reduce)');
const options={follow:config.follow??true,particles:config.particles??true,low:config.low??prefs.matches};
const controller=new AbortController(),signal=controller.signal;
let paused=!!config.paused,raf=0,alive=true,loaded=false,previous=null,completion=null;
let present=null,setting=null,auto=null;
function queue(){
 if(alive&&loaded&&!paused&&!raf)raf=requestAnimationFrame(animate);
}
function repaint(){
 if(alive&&loaded)render(clock);
}
// Only the finite, requested gesture needs every drawing. The same clock
// continues to sample ambient motion and sustained sleep at the user rate.
let requestedUntil=-Infinity;
function requestDrawings(plan){
 requestedUntil=plan.n==='review'?plan.clipAt:plan.end;
}
function needsPaint(old,t){
 if(!options.low||Math.floor(t/240)!==Math.floor(old/240))return true;
 if(old>=requestedUntil)return false;
 if(t>=requestedUntil||!painted)return true;
 const p=pose(t);
 return p.n!==painted.n||poseLabel(p)!==poseLabel(painted)||p.variant!==painted.variant||p.tail!==painted.tail||p.tip!==painted.tip;
}
function animate(now){
 raf=0;
 const dt=last?Math.max(0,now-last):0;last=now;
 if(!alive||paused)return;
 if(!document.hidden){
  const old=clock;clock+=dt;
  if(playAt!==null)auto?.(clock);
  const finished=completion&&clock>=completion.end?completion:null;
  if(finished)completion=null;
  if(finished||needsPaint(old,clock))render(clock);
  if(alive&&finished)config.onComplete?.(finished.n);
 }
 queue();
}
document.addEventListener('visibilitychange',()=>{last=0;},{signal});
function select(n){
 if(!alive)return;
 if(n!=='idle'&&!Object.hasOwn(routes.enter,n))throw RangeError('Unknown Wisp action '+n);
 playAt=null;playStep=-1;
 change(n);
 const next=history.at(-1);
 requestDrawings(next);
 completion=n!=='idle'&&Number.isFinite(next.end)?next:null;
 repaint();
}
function pause(value=true){
 if(!alive)return;
 paused=Boolean(value);last=0;
 if(paused){cancelAnimationFrame(raf);raf=0;}else queue();
 setting?.();
}
prefs.addEventListener('change',e=>{
 if(config.low===undefined){options.low=e.matches;setting?.();}
},{signal});
const detach=attachInput();
function fit(){
 if(!alive)return;
 const dpr=window.devicePixelRatio||1;
 const available=Math.min(stage.clientWidth,W);
 let units=Math.floor((available*dpr+0.01)/106);
 // Some mobile compositors first snap the CSS box, and only then convert
 // to physical pixels. Use an exact pitch on both grids where possible.
 const snap=!owned&&getComputedStyle(stage).getPropertyValue('--snap-grid').trim()==='1';
 if(snap&&Number.isInteger(dpr)){
  while(units>dpr&&(units*106)%dpr)units--;
 }
 const width=units>0?units*106/dpr:available;
 if(!owned)C.style.marginLeft=snap?Math.round((stage.clientWidth-width)/2)+'px':'';
 C.style.width=width+'px';
 C.style.height=width*H/W+'px';
}
const resize=new ResizeObserver(fit);
resize.observe(stage);
window.addEventListener('resize',fit,{signal});
fit();
function destroy(){
 if(!alive)return;
 alive=false;completion=null;
 resize.disconnect();cancelAnimationFrame(raf);controller.abort();detach();
 poseCache.clear();history.length=1;
 if(owned)C.remove();
}
const image=(im,url)=>new Promise((resolve,reject)=>{
 im.onload=()=>resolve();im.onerror=()=>reject(Error('Wisp texture decode failed'));im.src=url;
});
const normalCycle=new Image();
const api={
 canvas:C,play:select,pause,destroy,
 pose:()=>alive?pose(clock):null,
 look(direction=-1){
  if(!alive)return;
  if(direction==null)direction=-1;
  if(!Number.isInteger(direction)||direction< -1||direction>15)throw RangeError('Use -1 or 0..15');
  look(direction);repaint();
 },
 setFollow(v){if(alive){options.follow=!!v;if(!v)look(-1);repaint();}},
 setParticles(v){if(alive){options.particles=!!v;repaint();}},
 setLowMotion(v){if(alive){options.low=!!v;setting?.();repaint();}}
};
api.ready=Promise.all([image(normalCycle,D.normalCycle),image(idleImage,D.normalTexture),image(gridImage,D.gridTexture)]).then(()=>{
 if(!alive)return api;
 loaded=true;
 C.dataset.ready='yes';repaint();queue();
 return api;
},e=>{destroy();throw e;});
