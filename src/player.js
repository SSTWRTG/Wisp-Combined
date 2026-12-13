const prefs=matchMedia('(prefers-reduced-motion: reduce)');
const options={follow:true,particles:true,low:prefs.matches};
const controller=new AbortController(),signal=controller.signal;
let paused=false,raf=0,alive=true;
function animate(now){
 const dt=last?Math.max(0,now-last):0;last=now;
 if(!document.hidden&&!paused){
  const old=clock;clock+=dt;
  if(playAt!==null)auto(clock);
  if(!options.low||Math.floor(clock/240)!==Math.floor(old/240))render(clock);
 }
 if(alive)raf=requestAnimationFrame(animate);
}
document.addEventListener('visibilitychange',()=>{last=0},{signal});
function select(n){playAt=null;playStep=-1;point=null;look(-1);change(n);render(clock);}
for(const [n,s] of Object.entries(N)){
 if(n==='gaze')continue;
 const b=document.createElement('button');b.textContent=s;b.dataset.action=n;b.setAttribute('aria-pressed','false');
 b.addEventListener('click',()=>{select(n);$('#hint').textContent=n==='review'?'趴睡中，点其他动作叫醒它。':s+'。';},{signal});
 $('#keys').append(b);
}
function on(id,event,fn){$(id).addEventListener(event,fn,{signal});}
function pause(value){paused=Boolean(value);$('#pause').textContent=paused?'继续':'暂停';last=0;}
on('#pause','click',()=>pause(!paused));
on('#play','click',()=>{if(playAt===null){playAt=clock;playStep=-1;}else select('idle');});
on('#next','click',()=>{playAt=null;change('idle');rotateLook(mod(face+1,16));render(clock);});
on('#track','change',e=>{options.follow=e.target.checked;if(!options.follow){look(-1);point=null;}render(clock);});
on('#dust','change',e=>{options.particles=e.target.checked;render(clock);});
on('#bg','click',()=>{const s=$('.stage'),colors=['#aebbbd','#353740','#f3e7db'];s.dataset.bg=(Number(s.dataset.bg||0)+1)%3;s.style.background=colors[s.dataset.bg];});
$('#low').checked=options.low;
on('#low','change',e=>{options.low=e.target.checked;});
prefs.addEventListener('change',e=>{$('#low').checked=options.low=e.matches;},{signal});
const detach=attachInput();
function destroy(){alive=false;cancelAnimationFrame(raf);controller.abort();detach();poseCache.clear();}
const image=(im,url)=>new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject;im.src=url;});
const normalCycle=new Image(),gazeImage=new Image();
Promise.all([image(gazeImage,D.gazeTexture),image(normalCycle,D.normalCycle),image(idleImage,D.normalTexture),image(petImage,D.workTexture)]).then(()=>{
 if(!alive)return;
 C.dataset.ready='yes';render(0);raf=requestAnimationFrame(animate);
 window.Wisp={play:select,pause,destroy,pose:()=>pose(clock)};
 if(new URLSearchParams(location.search).has('qa'))window.WispQA={pose,render,change,look,rows:R,chain,select,clock:()=>clock,bitmap,options};
},()=>{badge.textContent='素材加载失败';});
