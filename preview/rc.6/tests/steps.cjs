// Reproduce the symmetric RC3.1 wrist flash. Compare with live S1, not a
// fixed pose. Cover individual holds and both sides of every support change.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const target=process.argv[2]||'dist/Wisp-Developer.html';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3});
  await page.goto(pathToFileURL(path.resolve(target)).href+'?qa');
  await page.waitForFunction(()=>!!window.WispQA);
  const report=await page.evaluate(blink=>{
   Wisp.pause(true);
   const q=WispQA,g=document.querySelector('#cat').getContext('2d');
   const names=['movingLeft','movingRight'],out={phases:0,prepared:0,landing:0,rest:0,
    phaseEdges:0,flightPairs:0,blinkSamples:0,rapid:0,failures:0,first:[]};
   const assert=(ok,reason,context)=>{if(!ok){out.failures++;if(out.first.length<6)out.first.push({reason,context});}};
   const frame=(t,fx=false)=>{
    q.options.particles=fx;
    const set=q.render(t),a=new Uint32Array(g.getImageData(0,0,424,456).data.buffer);
    const v=new Uint32Array(106*114);
    for(let y=0;y<114;y++)for(let x=0;x<106;x++)v[y*106+x]=a[(y*4+2)*424+x*4+2];
    return {v,list:set.list};
   };
   function diff(a,b,except){
    let d=0;
    for(let i=0;i<a.length;i++)if(a[i]!==b[i]&&(!except||!except(i%106,i/106|0)))d++;
    return d;
   }
   const base=Array.from({length:240},(_,i)=>frame(i*40).v);
   const tick=t=>Math.floor((t%9600)/40+1e-6)%240;
   const eye=(x,y)=>x>=39&&x<=69&&y>=22&&y<=43;
   const wrist=(x,y)=>x>=54&&x<=65&&y>=73&&y<=91;
   let t=0;
   for(const name of names)for(let phase=0;phase<240;phase++){
    t+=19200;t=t-t%9600+phase*40;
    q.change('idle',t-3100);q.change(name,t);
    out.phases++;
    const plan=q.currentPlan(t),a=plan.exitAt-t,b=a+plan.exit[0][1],e=plan.end-t;
    const land=plan.clipAt-t+plan.times.slice(0,6).reduce((a,b)=>a+b,0),contact=land+52;
    const id=[name,phase*40];
    for(const dt of [0,59,60,114,115,180,234]){
     const n=diff(frame(t+dt).v,base[tick(t+dt)],eye);
     assert(!n,'sticker before lifting',[...id,dt,n]);out.prepared++;
    }
    for(const dt of [land,land+18,land+40,contact-.1]){
     const v=frame(t+dt).v,r=base[tick(t+dt)];
     const outside=diff(v,r,wrist),local=diff(v,r);
     assert(!outside&&local>0,'descent must be local',[...id,dt,outside,local]);out.landing++;
    }
    const stamps=new Set([contact,a-1,a,a+1,b-1,b,b+1,e-1,e,e+1,e+60]);
    for(let dt=Math.ceil(contact/40)*40;dt<e+80;dt+=40){stamps.add(dt-.01);stamps.add(dt);}
    for(const dt of stamps){
     const n=diff(frame(t+dt).v,base[tick(t+dt)]);
     assert(n===0,'after contact vs live S1',[...id,dt,n]);out.rest++;
    }
    // The lids may change on a 40ms tick, even inside the held action.
    for(let dt=0;dt<e;dt+=20){
     const m=t+dt,idx=tick(m);
     if(!blink[idx])continue;
     const {v}=frame(m),p=q.pose(m),dx=(!p.cel&&p.k>=2&&p.k<=5)?(name===names[0]?-1:1):0;
     let bad=0;
     for(let y=24;y<=40;y++)for(let x=41;x<=66;x++){
      if(v[y*106+x+dx]!==base[idx][y*106+x])bad++;
     }
     assert(!bad,'mis-timed eyelid',[...id,dt,bad]);out.blinkSamples++;
    }
    for(const dt of [a,b,e]){
     const before=frame(t+dt-.01,true),after=frame(t+dt,true);
     const d=diff(before.v,after.v);
     assert(!d&&JSON.stringify(before.list)===JSON.stringify(after.list),'within-tick pop with FX',[...id,dt,d]);
     out.flightPairs+=after.list.length;out.phaseEdges++;
    }
   }
   for(const name of names)for(const lag of [5,59,93,123,245,362,488,596,737,835,871,916,1175,1200,1231,1309]){
    for(const dest of [names[1-names.indexOf(name)],name,'idle','working','greeting','hop']){
     t+=19200;q.change('idle',t-3200);q.change(name,t);
     const a=frame(t+lag,true);
     q.change(dest,t+lag);
     const b=frame(t+lag,true);
     assert(JSON.stringify(a.list)===JSON.stringify(b.list),'interrupted release',[name,dest,lag]);
     q.change('waiting',t+lag+13);q.change(dest,t+lag+22);
     const z=q.currentPlan(t+lag+800);
     assert(z.n===dest&&q.pose(t+lag+3000).n==='idle','stale intent',[name,dest,lag,z.n]);out.rapid++;
    }
   }
   return out;
  },require('../assets/eye-layer.json').blink);
  if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  if(report.failures)process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
