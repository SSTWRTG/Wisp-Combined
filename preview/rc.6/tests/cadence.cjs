// Real time, real controls. No ?qa, clock override or calls to the renderer.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const [target='dist/Wisp-Developer.html',file,full]=process.argv.slice(2);
const sequences={
 greeting:'breath alert greeting0 greeting1 greeting2 halfMouth tip greeting3 nod quiet',
 working:'left nod working0 unweight elbow working1 meet working2 working3 nuzzle drawIn withdraw swing working4 pad working5 nod breath',
 movingRight:'right plantRight movingRight0 movingRight1 movingRight2 movingRight3 movingRight4 movingRight5 movingRightLand movingRight6 movingRight7 plantLeft settle',
 movingLeft:'left plantLeft movingLeft0 movingLeft1 movingLeft2 movingLeft3 movingLeft4 movingLeft5 movingLeftLand movingLeft6 movingLeft7 plantRight settle',
 hop:'alert quiet hop0 hop1 hop2 hop3 hop4 hop5 hop6 hop7 hop8 nod breath',
 waiting:'listen left waiting0 waiting1 waiting2 waiting3 waiting4 waiting5 left quiet',
 sad:'blink nod sad0 sad1 sad2 sad3 sad4 sad5 sad6 sad7 blink listen',
 review:'listen press brace elbows shoulders foldLeft foldRight chin lower rest sigh review0',
 idle:'stir raise peek prop lift straighten sitBack alert quiet'
};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 const rows=[];
 try{
 for(const motion of ['no-preference','reduce']){
  const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,reducedMotion:motion});
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await p.goto(pathToFileURL(path.resolve(target)).href);await p.waitForFunction(()=>!!window.Wisp);
  await p.evaluate(()=>{
   if(window.WispQA)throw Error('expected normal mode');
   const cat=Wisp.canvas,c=document.createElement('canvas');c.width=106;c.height=114;
   const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;
   window.fingerprint=()=>{
    g.clearRect(0,0,106,114);g.drawImage(cat,0,0,106,114);
    const bytes=new Uint32Array(g.getImageData(0,0,106,114).data.buffer);
    let h=2166136261;
    for(const v of bytes)h=Math.imul(v^h,16777619);
    return (h>>>0).toString(16);
   };
   window.samples=[];window.draws=0;
   const watcher=new MutationObserver(()=>{
    draws++;
    const {state,phase,pose}=cat.dataset;
    if(samples.at(-1)?.pose!==pose)samples.push({pose,phase,state,ms:Math.round(performance.now()-window.epoch),hash:fingerprint()});
   });
   watcher.observe(cat,{attributes:true,attributeFilter:['data-pose']});
   window.startTest=()=>{window.draws=0;window.epoch=performance.now();window.samples=[];};
   document.querySelector('#keys').addEventListener('click',()=>startTest(),true);
   startTest();
  });
  const low=p.locator('#low'),tap=selector=>p.locator(selector).tap();
  assert.equal(await low.isChecked(),motion==='reduce');
  await p.evaluate(()=>startTest());await p.waitForTimeout(800);
  const ambient=await p.evaluate(()=>draws);
  const list=full?Object.keys(sequences):['greeting','working'];
  for(const n of list){
   await tap('[data-action="'+n+'"]');
   await p.waitForFunction(n=>samples.length>0&&Wisp.canvas.dataset.phase==='clip'&&
    Wisp.canvas.dataset.state===(n==='review'?'review':'idle'),n,{timeout:3900});
   const info=await p.evaluate(()=>({samples,draws,low:document.querySelector('#low').checked}));
   const expected=sequences[n].split(' '),seen=info.samples.map(r=>r.pose),missed=expected.filter(id=>!seen.includes(id));
   const order=seen.slice(0,expected.length).join(' ')===sequences[n];
   rows.push({motion,n,ambient,...info,missed,order,errors});
   if(n==='review'){
    await p.evaluate(()=>startTest());await p.waitForTimeout(900);
    const d=await p.evaluate(()=>draws);
    rows.at(-1).sleepDraws=d;
   }
  }
  await tap('[data-action=working]');
  await p.waitForTimeout(365);await tap('#pause');
  const freeze=await p.evaluate(()=>[fingerprint(),Wisp.canvas.dataset.pose,draws]);
  await p.waitForTimeout(360);
  const frozen=await p.evaluate(()=>[fingerprint(),Wisp.canvas.dataset.pose,draws]);
  await tap('#pause');
  await p.waitForFunction(()=>Wisp.canvas.dataset.state==='idle'&&Wisp.canvas.dataset.phase==='clip',null,{timeout:2500});
  const resumed=await p.evaluate(()=>samples.map(x=>x.pose));
  const pausedOK=JSON.stringify(freeze)===JSON.stringify(frozen)&&resumed.slice(0,sequences.working.split(' ').length).join(' ')===sequences.working;
  await tap('#low');
  await tap('[data-action=greeting]');
  await p.waitForFunction(()=>samples.length&&Wisp.canvas.dataset.state==='idle'&&Wisp.canvas.dataset.phase==='clip',null,{timeout:2300});
  const manual=await p.evaluate(()=>({checked:document.querySelector('#low').checked,seen:samples.map(s=>s.pose)}));
  const toggleOK=manual.checked===(motion!=='reduce')&&manual.seen.slice(0,sequences.greeting.split(' ').length).join(' ')===sequences.greeting;
  rows.push({motion,n:'pause+toggle',freeze,frozen,pausedOK,resumed,manual,toggleOK});
  await p.close();
 }
 const result={failures:rows.filter(r=>r.n==='pause+toggle'?!r.pausedOK||!r.toggleOK:
    !r.order||r.errors.length||r.missed.length||r.low!==(r.motion==='reduce')||
    (r.low&&(r.ambient>5||r.sleepDraws>5))).map(r=>({motion:r.motion,n:r.n,missing:r.missed})),rows};
 if(file)fs.writeFileSync(file,JSON.stringify(result,null,2));
 console.log(JSON.stringify({tested:rows.length,ambient:rows.filter(r=>r.n==='greeting').map(r=>r.ambient),failures:result.failures}));
 if(result.failures.length)process.exitCode=1;
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
