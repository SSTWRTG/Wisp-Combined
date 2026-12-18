// Real browser instances. Count the active observers, listener signals and
// animation callbacks installed by this page, including very early removal.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const src=path.resolve('dist/Wisp-Kit/web');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:860,height:760}});
  const bad=[];p.on('pageerror',e=>bad.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))bad.push(r.url());});
  await p.goto(pathToFileURL(path.join(src,'index.html')).href);
  await p.waitForFunction(()=>document.querySelectorAll('[data-ready=yes]').length===2);
  const [a,b]=[p.locator('section').nth(0),p.locator('section').nth(1)];
  await a.getByText('舔爪',{exact:true}).click();
  await b.getByText('小跳',{exact:true}).click();
  await p.waitForFunction(()=>[...document.querySelectorAll('output')].every(el=>el.textContent.includes('已完成')));
  await a.getByText('暂停',{exact:true}).click();await b.getByText('开粒子',{exact:true}).click();
  await p.waitForFunction(()=>+document.querySelectorAll('canvas')[1].dataset.tiles>0);
  await a.getByText('卸载',{exact:true}).click();assert.equal(await p.locator('canvas').count(),1);
  await b.getByText('小跳',{exact:true}).click();await b.locator('[data-state=hop]').waitFor();
  await a.getByText('挂载',{exact:true}).click();await a.locator('[data-ready=yes]').waitFor();
  if(process.argv[2])await p.screenshot({path:process.argv[2],fullPage:true});
  await p.goto('about:blank');
  await p.setContent('<div id="one" style="width:106px"></div><div id="two" style="width:212px"></div>');
  await p.addScriptTag({path:path.join(src,'wisp.js')});
  const result=await p.evaluate(async()=>{
   const raf=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window);
   const listeners=[],timers=new Set(),observers=new Set(),errors=[];
   window.requestAnimationFrame=fn=>{const id=raf(t=>{timers.delete(id);fn(t);});timers.add(id);return id;};
   window.cancelAnimationFrame=id=>{timers.delete(id);cancel(id);};
   const on=EventTarget.prototype.addEventListener;
   EventTarget.prototype.addEventListener=function(type,fn,opts){
    if(opts?.signal)listeners.push(opts.signal);
    return on.call(this,type,fn,opts);
   };
   const Native=window.ResizeObserver;
   window.ResizeObserver=class extends Native{
    observe(...args){observers.add(this);super.observe(...args);}
    disconnect(){observers.delete(this);super.disconnect();}
   };
   const counts=()=>[document.querySelectorAll('canvas').length,observers.size,timers.size,listeners.filter(s=>!s.aborted).length];
   const wait=ms=>new Promise(r=>setTimeout(r,ms));
   async function until(fn,label){
    for(let i=0;i<200;i++){if(fn())return;await wait(20);}
    throw Error(label);
   }
   const one=document.getElementById('one'),two=document.getElementById('two');
   const log={events:[],completed:[]},hooks=key=>({
    onStateChange:(now,was)=>log.events.push([key,now,was]),
    onComplete:name=>log.completed.push([key,name])
   });
   const first=WispKit.mount(one,{...hooks('a'),particles:false});
   const second=WispKit.mount(two,{...hooks('b'),follow:false});
   await Promise.all([first.ready,second.ready]);
   log.both=counts();log.widths=[first,second].map(it=>it.canvas.getBoundingClientRect().width);
   // Pointer input changes only the first instance.
   const move=c=>{
    const r=c.getBoundingClientRect();
    c.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:r.x+r.width*.94,clientY:r.y+139*r.width/424}));
   };
   move(first.canvas);move(second.canvas);
   await until(()=>first.pose().n==='gaze'&&!first.pose().cel,'no follow');
   if(first.pose().k!==4||second.pose().n!=='idle'||Number(first.canvas.dataset.tiles))throw Error('cross-instance state');
   first.setFollow(false);second.look(12);
   await until(()=>first.pose().n==='idle'&&!first.pose().cel&&second.pose().n==='gaze'&&!second.pose().cel,'reset');
   second.look(null);first.pause(true);
   const frozen=first.canvas.toDataURL();
   second.play('working');await wait(240);
   if(first.canvas.toDataURL()!==frozen||timers.size!==1)throw Error('pause leak');
   second.play('greeting');
   await until(()=>log.completed.length===1,'no completion');
   first.setParticles(true);first.pause(false);first.play('hop');await wait(375);
   first.play('review');first.play('movingRight');
   await until(()=>log.completed.length===2,'no deferred completion');
   if(JSON.stringify(log.completed)!==JSON.stringify([['b','greeting'],['a','movingRight']]))throw Error('callback '+JSON.stringify(log.completed));
   if(log.events.some(row=>row[1]==='review'))throw Error('stale pending sleep');
   try{first.play('walk');throw Error('accepted unknown action');}catch(e){if(!(e instanceof RangeError))throw e;}
   first.destroy();first.destroy();first.pause(false);first.play('hop');
   log.onlyB=counts();
   second.play('review');await wait(1180);second.look(3);
   if(second.pose().n!=='review'||second.pose().cel)throw Error('slept incorrectly');
   second.destroy();log.none=counts();
   const fast=WispKit.mount(one);fast.destroy();await fast.ready;
   const self=WispKit.mount(two,{onStateChange:()=>self.destroy()});await self.ready;
   await wait(80);log.earlyAndSelf=counts();
   if(window.WispQA||window.Wisp)throw Error('studio leaked');
   return log;
  });
  assert.deepEqual(result.widths,[106,212]);assert.deepEqual(result.both,[2,2,2,18]);
  assert.deepEqual(result.onlyB,[1,1,1,9]);
  assert.deepEqual(result.none,[0,0,0,0]);assert.deepEqual(result.earlyAndSelf,result.none);
  assert.deepEqual(bad,[]);
  console.log(JSON.stringify({...result,bad}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
