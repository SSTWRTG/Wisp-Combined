// Guard local key poses without trusting the generated masks as a baseline.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path');
const beats=require('../assets/beats.json');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  const p=await browser.newPage();
  await p.goto(pathToFileURL(path.resolve('dist/Wisp-Developer.html')).href+'?qa');
  await p.waitForFunction(()=>!!window.WispQA);
  const result=await p.evaluate(beats=>{
   Wisp.pause(true);
   const q=WispQA,g=document.querySelector('#cat').getContext('2d');
   function pixels(c){
    const a=new Uint32Array(c.getImageData(0,0,424,456).data.buffer),v=new Uint32Array(106*114);
    for(let y=0;y<114;y++)for(let x=0;x<106;x++)v[y*106+x]=a[(y*4+2)*424+4*x+2];
    return v;
   }
   const sample=(t,fx=false)=>{q.options.particles=fx;q.render(t);return pixels(g);};
   const src=p=>pixels(q.sourceCel(p).canvas.getContext('2d'));
   const bright=v=>(v>>>24)>=192&&Math.min(v&255,v>>>8&255,v>>>16&255)>=193;
   const guard=(ok,label)=>{if(!ok)throw Error(label);};
   const counts={phases:0,holds:0,changedCells:{},eyeCells:0,heartCells:0,checked:0};
   let start=0;
   const heartColor=new Set();
   for(const [n,x,y] of [[1,52,38],[1,55,38],[1,51,39],[1,54,39],[1,53,40],[1,53,41],[2,55,36]]){
    heartColor.add(src({n:'greeting',k:n,dy:0})[y*106+x]);
   }
   for(const name of ['greeting','working'])for(const phase of [0,360,760,1430,1580,1800,1900,2010,3290,5460,6690,6870,7000,7250,9470]){
    start+=19200;const t=start+phase;
    q.change('idle',t-3500);q.change(name,t);counts.phases++;
    const plan=q.currentPlan(t);
    let at=plan.clipAt;
    for(const [k,ms] of plan.times.entries()){
     const tags=beats[name+k]||[];
     for(const [i,[offset,id]] of tags.entries()){
      if(!id)continue;
      const stamp=at+offset,end=at+(tags[i+1]?.[0]??ms);
      const z=q.pose(stamp),raw=src(z),a=sample(stamp),b=sample(end-.01),on=sample(stamp,true);
      // Isolate the mouth on the same tail drawing. The complete live
      // swing, with every extremum and contact, is tested in occlusion.cjs.
      const other=name==='greeting'
       ?pixels(q.bitmap({...z,beat:null,partName:'greeting3'}).canvas.getContext('2d'))
       :sample(offset===0?end:at);
      guard(z.beat===id&&q.pose(end-.01).beat===id,'missing pose '+id);
      let changed=0,eyes=0;
      const shift=({meet:-4,withdraw:4,drawIn:-2,swing:2})[id]||0;
      const headDy=({meet:2,withdraw:2,drawIn:3,swing:1})[id]||0;
      const normal=src({n:'idle',k:z.s1,dy:0});
      for(let j=0;j<a.length;j++){
       const x=j%106,y=j/106|0,v=a[j];
       guard(a[j]===b[j],id+' redrew inside hold '+j);
       if(y<50&&bright(v)){
        guard(v===on[j]&&v===raw[j-106*shift],id+' eye ghost or particle '+j);eyes++;
       }
       if(y<50&&bright(raw[j]))guard(a[j+106*shift]===raw[j],id+' missing eye '+j);
       if(shift&&y>=headDy&&y<46+headDy&&(y<24||y>44||x<39||x>69)){
        guard(v===normal[j-headDy*106],id+' deformed head '+j);
       }
       if(v===other[j])continue;
       if(id==='nuzzle')guard(x>=45&&x<=55&&y>=55&&y<=63&&(a[j]>>>24)===255,'contact spill '+[x,y]);
       if(name==='greeting'){
        // Compare against the same last drawing with the mouth fully tucked.
        guard(x>=53&&x<=57&&y>=38&&y<=42&&heartColor.has(v)&&on[j]===v,'mouth spill '+[id,x,y]);
        counts.heartCells++;
       }else{
        const paw=x>=37&&x<=55&&y>=49&&y<=90,head=shift&&y<=49;
        guard(paw||head,'changed support leg, ear or tail '+[id,x,y]);
       }
       changed++;
      }
      guard(eyes>0&&changed>0,'empty pose '+id);
      if(name==='greeting')guard(changed===(id==='tip'?6:18),'heart size '+changed);
      const prior=counts.changedCells[id]||[changed,changed];
      counts.changedCells[id]=[Math.min(prior[0],changed),Math.max(prior[1],changed)];
      counts.holds++;counts.eyeCells+=eyes;
     }
     at+=ms;
    }
    const last=sample(plan.exitAt-.01);
    if(name==='greeting')for(let y=36;y<=43;y++)for(let x=51;x<=59;x++){
     guard(!heartColor.has(last[y*106+x]),'heart left behind');
    }
   }
   for(const n of Object.keys(q.routes.enter)){
    const t=(start+=19200);q.change('idle',t-3800);q.change(n,t);
    const plan=q.currentPlan(t);let end=plan.end;
    if(n==='review'){q.change('idle',t+3540);end=q.currentPlan(t+3540).end;}
    for(let s=t;s<end;s+=20)for(const fx of [false,true]){
     const data=sample(s,fx);
     for(const v of data){
      const r=v&255,gr=v>>>8&255,b=v>>>16&255;
      guard(!(v>>>24)||gr-r<8||b-r<8,'cyan outlier '+n+' '+s);
     }
     counts.checked++;
    }
   }
   return counts;
  },beats);
  console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

