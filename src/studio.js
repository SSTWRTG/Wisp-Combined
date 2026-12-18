// Only the single-file playground binds page controls or exposes the diagnostic API.
function bindStudio(){
 const $=s=>document.querySelector(s),badge=$('#badge'),dir=$('#dir');
 const scene=$('.stage'),sceneButton=$('#bg');
 const room=$('.cat-scene'),sprite=$('#cat');
 // The player snaps the sprite to device pixels. Use that same box for the room grid.
 const alignRoom=()=>{
  const box=sprite.getBoundingClientRect(), origin=room.getBoundingClientRect();
  room.style.setProperty('--room-left',`${box.left-origin.left}px`);
  room.style.setProperty('--room-width',`${box.width}px`);
 };
 const roomResize=new ResizeObserver(alignRoom);
 roomResize.observe(room);
 roomResize.observe(sprite);
 alignRoom();
 const demo=[['idle',0],['movingLeft',960],['movingRight',2480],['greeting',4000],['working',5200],['hop',6520],['waiting',7720],['sad',9200],['review',10900],['idle',14300],['gaze',15400],['idle',19100]];

 present=p=>{
  const short=p.n==='gaze'?'视线：'+A[p.k]:'移动指针或拖动手指';
 if(badge.textContent!==N[p.n]){badge.textContent=N[p.n];document.querySelectorAll('[data-action]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===p.n)));}
 if(dir.textContent!==short)dir.textContent=short;

 };
 setting=()=>{$('#pause').textContent=paused?'继续':'暂停';$('#low').checked=options.low;scene.dataset.still=String(paused||options.low);};
 auto=t=>{
 const spent=t-playAt;if(spent>19600){playAt=null;playStep=-1;look(-1);change('idle');$('#hint').textContent='全动作演示完毕。';return}
 let k=0;while(k<demo.length-1&&spent>=demo[k+1][1])k++;
 const n=demo[k][0];
 if(k!==playStep){playStep=k;look(-1);change(n==='gaze'?'idle':n);$('#hint').textContent='演示中：'+N[n];}
 if(n==='gaze'){const g=Math.min(15,Math.floor((spent-demo[k][1])/230));rotateLook(g);}
};
function rotateLook(i){look(i);}
for(const [n,s] of Object.entries(N)){
 if(n==='gaze')continue;
 const b=document.createElement('button');b.textContent=s;b.dataset.action=n;b.setAttribute('aria-pressed','false');
 b.addEventListener('click',()=>{select(n);$('#hint').textContent=n==='review'?'趴睡中，点其他动作叫醒它。':s+'。';},{signal});
 $('#keys').append(b);
}
function on(id,event,fn){$(id).addEventListener(event,fn,{signal});}
on('#pause','click',()=>pause(!paused));
on('#play','click',()=>{if(playAt===null){playAt=clock;playStep=-1;requestedUntil=-Infinity;}else select('idle');});
on('#next','click',()=>{
 playAt=null;
 const direction=mod(face+1,16);
 if(pose(clock).n==='review'){
  change('idle');
  const plan=history.at(-1);
  face=direction;
  const gaze=actionPlan('idle',plan.end,[['center',40],['focus'+direction,48]]);
  gaze.direction=direction;gaze.pointer=true;
  history.push(gaze);
 }else rotateLook(direction);
 requestDrawings(history.at(-1));
 render(clock);
});
on('#track','change',e=>{api.setFollow(e.target.checked);});
on('#dust','change',e=>{api.setParticles(e.target.checked);});
function setScene(solid){
 scene.dataset.scene=solid?'solid':'room';
 sceneButton.textContent=solid?'背景：纯色':'背景：夜间房间';
}
on('#bg','click',()=>setScene(scene.dataset.scene!=='solid'));
setScene(false);
setting();
on('#low','change',e=>{api.setLowMotion(e.target.checked);});

 api.ready.then(()=>{
  if(!alive)return;
  window.Wisp=api;
  if(new URLSearchParams(location.search).has('qa')){
   window.WispQA={pose,render,change,look,rows:R,chain,select,clock:()=>clock,
    bitmap,sourceCel,options,anchor,currentPlan,routes};
  }
 },()=>{badge.textContent='素材加载失败';});
}
bindStudio();
