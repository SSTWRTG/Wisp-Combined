// Test the offline browser entry in its own page. No mocked renderer or server.
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const target=process.argv[2]||'dist/Wisp-Developer.html';
const S1=require('./reference/S1-240.json').map(z=>z.rgba);
const eyes=require('../assets/eye-layer.json');
const features=require('../originals/features.json');
const ids=require('../assets/wisp.json').normalIds;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await p.goto(pathToFileURL(path.resolve(target)).href+'?qa');
  await p.waitForFunction(()=>!!window.WispQA);
  // Replay the 14 legacy hue failures before the normal and motion tests.
  // These are negative fixtures only. Individual highlights never fail this check.
  const negative=await p.evaluate(()=>{
   Wisp.pause(true);const q=WispQA,g=document.querySelector('#cat').getContext('2d');
   q.options.particles=false;
   const stamps=[],bad=[];
   const inspect=t=>{
    q.render(t);const a=g.getImageData(0,0,424,456).data;
    const m=new Map([[0x453555,0],[0x2f233e,0],[0x634c7a,0]]);
    for(let i=0;i<a.length;i+=4){
     if(a[i+3]!==255)continue;
     const rgb=a[i]<<16|a[i+1]<<8|a[i+2];
     if(m.has(rgb))m.set(rgb,m.get(rgb)+1);
    }
    stamps.push(t);
    if(Math.max(...m.values())>=256)bad.push([t,q.pose(t).cel,...m.values()]);
   };
   q.change('review',49200);
   for(const dt of [179,239,319,399,479,559,639])inspect(49200+dt);
   q.change('idle',51200);
   for(const dt of [230,360,490])inspect(51200+dt);
   q.change('review',60428);inspect(60737.9);q.change('working',60738);
   for(const dt of [1,40,100])inspect(60738+dt);
   return {samples:stamps.length,bad};
  });
  if(negative.bad.length)throw Error('Legacy hue clusters '+JSON.stringify(negative.bad));
  await p.reload();await p.waitForFunction(()=>!!window.WispQA);
  const result=await p.evaluate(async({S1,eyes,features,ids})=>{
   Wisp.pause(true);
   const q=WispQA,main=document.querySelector('#cat'),ctx=main.getContext('2d');
   const small=document.createElement('canvas');small.width=106;small.height=114;
   const g=small.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;
   const check=(v,m)=>{if(!v)throw Error(m);};
   const smallBits=c=>{
    g.clearRect(0,0,106,114);g.drawImage(c,0,0,106,114);
    return new Uint32Array(g.getImageData(0,0,106,114).data.buffer);
   };
   const show=(t,dust=false)=>{
    q.options.particles=dust;const f=q.render(t);
    return {pixels:smallBits(main),trace:JSON.stringify(f.list)};
   };
   const equal=(a,b,m)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])throw Error(m+' at '+[i%106,i/106|0])};
   const color=(a,x,y)=>a[106*y+x];
   const bright=v=>(v>>>24)===255&&(v&255)>=193&&(v>>8&255)>=193&&(v>>16&255)>=193;
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),b=>b.toString(16).padStart(2,'0')).join('');
   const summary={idle:0,held:0,blinks:0,white:0,liveStepEyes:0,registeredMasks:0,entry:0,exit:0,protected:0,heart:0,jumps:0,flightSamples:0,rapid:0};
   const outside=(a,b,label)=>{
    for(let i=0;i<a.length;i++){
     if(a[i]===b[i])continue;
     const x=i%106,y=i/106|0;
     if(x<41||x>66||y<24||y>40||a[i]>>>24!==b[i]>>>24)
       throw Error(label+' altered non-eye RGB or alpha at '+[x,y]);
    }
   };
   const base=[];
   const allowedMask=(k,key)=>{
    const points=new Set();
    if(!key||key==='cue/center'||eyes.blink[k]===2)return points;
    const mark=([x,y])=>points.add(106*y+x);
    eyes.erase[ids[k]].forEach(mark);
    if(!eyes.blink[k])eyes.eyes[key].forEach(mark);
    else{
     const angle=Number(key.replace(/^gaze|^cue\/focus/,''))*Math.PI/8;
     for(const [x,y] of eyes.half[ids[k]])
      mark([x+Math.round(Math.sin(angle)),y-Math.round(Math.cos(angle))]);
    }
    return points;
   };
   for(let k=0;k<240;k++){
    const off=show(k*40),on=show(k*40,true);
    check(await sha(ctx.getImageData(0,0,424,456).data)===S1[k],'idle '+k);
    base.push([off,on]);summary.idle++;
   }
   const tick=t=>Math.floor((t%9600)/40+1e-6)%240;
   const compareEyes=(t,label)=>{
    const k=tick(t),[off,on]=base[k];
    const a=show(t),b=show(t,true);
    outside(a.pixels,off.pixels,label);outside(b.pixels,on.pixels,label+' fx');
    check(b.trace===on.trace,label+' particle list');
    const pose=q.pose(t);
    const stencil=allowedMask(k,pose.eye);
    for(let y=24;y<=40;y++)for(let x=41;x<=66;x++){
     const idx=106*y+x;
     if(stencil.has(idx))continue;
     check(a.pixels[idx]===off.pixels[idx]&&b.pixels[idx]===on.pixels[idx],label+' changed fur between eyes');
    }
    summary.registeredMasks++;
    equal(a.pixels,smallBits(q.bitmap(pose).canvas),label+' bitmap');
    let seen=0;
    for(let y=24;y<=40;y++)for(let x=41;x<=66;x++){
     const v=color(a.pixels,x,y);
     if(!bright(v))continue;
     check(color(b.pixels,x,y)===v,label+' cut eye');seen++;
    }
    if(eyes.blink[k]===2){check(!seen,label+' eyelid opened');equal(a.pixels,off.pixels,'closed S1');}
    else check(seen>0,label+' missing eye');
    if(!pose.cel&&pose.n==='gaze'&&!eyes.blink[k]){
     const pair=eyes.eyes['gaze'+pose.k];
     let expected=0;
     for(const [x,y,hex] of pair){
      const v=color(a.pixels,x,y),r=parseInt(hex,16);
      check((v>>>24)===255&&(v&255)===(r>>16)&&(v>>8&255)===(r>>8&255)&&(v>>16&255)===(r&255),label+' wrong white');
      if(bright(v))expected++;
     }
     check(expected===seen,label+' stray eye');
    }
    summary.white+=seen;
    return seen;
   };
   let t=19200;
   for(let dir=0;dir<16;dir++,t+=19200){
    q.look(dir,t-200);
    for(const dt of [-200,-170,-156,-123,-106])compareEyes(t+dt,'onset '+dir+'/'+dt);
    let closed=false;
    for(let k=0;k<244;k++){
     const white=compareEyes(t+k*40,'hold '+dir+'/'+k);
     check(q.pose(t+k*40).k===dir,'wrong direction');
     if(!closed&&!white)summary.blinks++;
     closed=!white;summary.held++;
    }
    q.look(-1,t+9780);
    for(const dt of [0,20,39,76,100,210])compareEyes(t+9780+dt,'neutral '+dir+'/'+dt);
   }
   check(summary.blinks===32,'blink cadence');
   for(const dir of [4,12,3,9,0,2,14,10,15,-1,4,-1]){
    q.look(dir,t);
    for(const dt of [0,8,17,28]){compareEyes(t+dt,'retarget '+dir);summary.rapid++;}
    t+=31;
   }
   const actions=Object.keys(q.routes.enter);
   check(actions.length===8,'missing action');
   const phases=[500,1280,1940,2060,3160,5890,7170,8280,9510];
   const reset=start=>{q.look(-1,start-3200);q.change('idle',start-3000);};
   for(const name of actions)for(const phase of phases){
    t=Math.ceil(t/9600)*9600+9600+phase;reset(t);
    const initial=[show(t),show(t,true)];q.change(name,t);
    for(const j of [0,1]){
     const v=show(t,!!j);outside(initial[j].pixels,v.pixels,'entry '+name+' '+phase);
     check(v.trace===initial[j].trace,'button changed release origin');
    }
    summary.entry++;
    let plan=q.currentPlan(t),stamp=plan.clipAt;
    for(const ms of plan.times){
     const pose=q.pose(stamp+.1),label=name+pose.k;
     check(!pose.cel&&pose.n===name&&q.pose(stamp+ms-.01).k===pose.k,'clip timing '+label);
     const raw=smallBits(q.sourceCel(pose).canvas),a=show(stamp+.1),b=show(stamp+.1,true);
     const mouth=features.mouth[label],lid=features.lids[label];
     const box=(r,x,y)=>r&&x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3];
     for(let i=0;i<raw.length;i++){
      const x=i%106,y=i/106|0;
      const heart=box(mouth,x,y);
      const eye=y<60&&(raw[i]>>>24)>=192&&Math.min(raw[i]&255,raw[i]>>8&255,raw[i]>>16&255)>=128;
      if(!heart&&!eye&&!box(lid,x,y))continue;
      if(eye&&pose.liveEyes){
       // A live blink or the returned foot uses the S1 drawing for this tick.
       const dx=pose.k>=2&&pose.k<=5?(name==='movingLeft'?-1:1):0;
       const ref=base[tick(stamp+.1)][0].pixels;
       check(a.pixels[i]===ref[i-dx]&&b.pixels[i]===ref[i-dx],label+' S1 blink '+[x,y]);
       summary.liveStepEyes++;
      }else{
       const dy=eye?(pose.beat==='meet'?-4:pose.beat==='withdraw'?4:0):0,j=i+dy*106;
       check(a.pixels[j]===raw[i]&&b.pixels[j]===raw[i],label+' eye/lid/heart '+[x,y]);
      }
      if(heart)summary.heart++;summary.protected++;
     }
     if(name==='review')check(!a.pixels.some(bright),'sleep eye');
     if(name==='hop'&&pose.k>=1&&pose.k<=7||name==='review')equal(a.pixels,raw,label+' changed core');
     stamp+=ms;
    }
    if(name==='review'){
     q.look(0,stamp+50);check(q.pose(stamp+2000).n==='review','woke on hover');
     q.change('idle',stamp+2200);plan=q.currentPlan(stamp+2200);
    }
    const a=show(plan.end-.01),b=show(plan.end);
    check(q.pose(plan.end).n==='idle'&&!q.pose(plan.end).cel,'exit '+name);
    equal(a.pixels,b.pixels,'release '+name+' '+phase);
    equal(b.pixels,base[tick(plan.end)][0].pixels,'reset body phase');
    summary.exit++;
   }
   // Test the authored hop unchanged, including compression, lift, apex,
   // touchdown and rebound, even if the latest button arrives mid-air.
   const triggers=[210,296,320,370,438,497,568,616,654,695];
   for(const cancel of ['idle','greeting','review'])for(const delay of triggers){
    t+=10000;reset(t);q.change('hop',t);
    const plan=q.currentPlan(t);
    const times=[delay,delay+.1,...Array.from({length:Math.ceil((plan.exitAt-t-delay)/9)},(_,j)=>delay+9*j)].filter(d=>t+d<plan.exitAt);
    const expected=times.map(d=>({k:q.pose(t+d).k,...show(t+d,true)}));
    q.change('working',t+delay);
    q.change('waiting',t+delay+2);q.change(cancel,t+delay+4);
    for(const [i,d] of times.entries()){
     const actual=show(t+d,true),z=q.pose(t+d),ref=expected[i];
     check(z.n==='hop'&&!z.cel&&z.k===ref.k,'airborne jump cut');
     equal(actual.pixels,ref.pixels,'landing pose');check(actual.trace===ref.trace,'flight');
     summary.flightSamples++;
    }
    const dest=q.currentPlan(plan.exitAt);
    check(dest.n===cancel&&q.pose(dest.clipAt+1).n===cancel,'stale action');
    summary.jumps++;
   }
   return summary;
  },{S1,eyes,features,ids});
  result.legacyColor=negative;
  if(errors.length)throw Error(errors.join('\n'));
  console.log(JSON.stringify(result,null,2));if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
