// Run on the shipped offline entry. Passing an older Play.html is a negative
// control, never a source for the build. All positions below are native cells.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  const page=await b.newPage();
  await page.goto(pathToFileURL(path.resolve(process.argv[2]||'dist/Wisp-Developer.html')).href+'?qa');
  await page.waitForFunction(()=>!!window.WispQA);
  const result=await page.evaluate(()=>{
   Wisp.pause(true);
   const q=WispQA,ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
   ctx.canvas.width=106;ctx.canvas.height=114;ctx.imageSmoothingEnabled=false;
   const errors={},issues=[],profile={},phases={open:0,half:0,closed:0};
   function check(ok,id,where){
    if(!ok){errors[id]=(errors[id]||0)+1;if(issues.length<6)issues.push([id,where]);}
   }
   function frame(t,fx=false){
    q.options.particles=fx;q.render(t);ctx.clearRect(0,0,106,114);
    ctx.drawImage(Wisp.canvas,0,0,106,114);
    return new Uint32Array(ctx.getImageData(0,0,106,114).data.buffer);
   }
   const solid=v=>(v>>>24)>=128;
   const bright=v=>solid(v)&&Math.min(v&255,v>>>8&255,v>>>16&255)>160;
   function body(img,id){
    let l=106,r=-1,top=114,area=0,bottom=-1;
    for(let i=0;i<img.length;i++)if(solid(img[i])){
     const x=i%106,y=Math.floor(i/106);
     l=Math.min(x,l);r=Math.max(x,r);top=Math.min(y,top);bottom=y;area++;
    }
    // Forefoot contacts straddle the centerline. Neither may float.
    for(const x of [48,57])check(img.subarray(89*106+x,89*106+x+4).every(solid),'contact',id);
    check(bottom>=89&&bottom<=90,'floor',id);
    // Count the connected body and enclosed holes independently of its width.
    const seen=new Uint8Array(img.length);
    function flood(i){
     let n=0;const open=[i],fg=solid(img[i]);seen[i]=1;
     while(open.length){
      const j=open.pop();n++;
      for(const k of [j-106,j+106,j-1,j+1])if(k>=0&&k<img.length&&!seen[k]&&
        Math.abs(k%106-j%106)<=1&&solid(img[k])===fg){seen[k]=1;open.push(k);}
     }
     return n;
    }
    check(flood(img.findIndex(solid))===area,'disconnected',id);
    check(flood(0)===img.length-area,'hole',id);
    const p={width:r-l+1,area,top,bottom};
    if(['foldRight','chin','lower','rest','sigh'].includes(id)){
     // This window moves with the skull. The left and right lid signatures
     // must descend together, without the old full mask swap.
     const rows=[[],[]];
     for(let y=top+14;y<top+28;y++)for(let x=46;x<68;x++){
      const v=img[y*106+x];
      if(solid(v)&&(v>>>16&255)>=60)rows[Number(x>=56)].push(y);
     }
     check(rows.every(a=>a.length>=6),'missingLid',id);
     p.eyes=rows.map(a=>Number((a.reduce((s,y)=>s+y,0)/a.length).toFixed(2)));
    }
    return p;
   }
   const enter=q.routes.enter.review,exit=q.routes.exit.review;
   const total=steps=>steps.reduce((a,z)=>a+z[1],0);
   let time=0,inputs=0,pairs=0,holds=0;
   function reset(offset){
    const at=(time+=19200)+offset;
    q.change('idle',at-3500);q.change('review',at);return at;
   }
   for(let i=0;i<240;i++){
    const at=reset(i*40);let t=at,last=Infinity;
    for(const [id,ms] of enter){
     const z=frame(t),fx=frame(t,true);
     const count=z.reduce((s,v,j)=>{
      if(bright(v)){check(v===fx[j],'erasedEye',[i,id]);return s+1;}
      return s;
     },0);
     if(id==='listen')phases[count===0?'closed':count<30?'half':'open']++;
     check(count<=last,'reopened',[i,id,last,count]);last=count;
     if(i===0)profile[id]=body(z,id);
     else if(['press','brace','elbows'].includes(id))body(z,id);
     if(i===0||i===51||i===183){
      const end=frame(t+ms-.01);
      check(z.every((v,k)=>v===end[k]),'redraw',[i,id]);holds++;
     }
     t+=ms;pairs++;
    }
    check(!last&&t===q.currentPlan(at).clipAt,'clipStart',i);
    q.look(3,t+4);
    for(const d of [20,1325,9721])check(!frame(t+d,true).some(bright)&&q.pose(t+d).n==='review','sleep',[i,d]);
   }
   const ids=['foldRight','chin','lower','rest','sigh'];
   for(let k=1;k<ids.length;k++){
    const a=profile[ids[k-1]],z=profile[ids[k]];
    check(Math.abs(z.width-a.width)<=3,'widthPop',ids[k]);
    // A little overlap is healthy. Reject a one-beat expansion of a
    // whole flank and a blink which moves much further than the ear.
    check(z.area-a.area<=55,'swell',ids[k]);
    for(let j=0;j<2;j++)check(Math.abs(z.eyes[j]-a.eyes[j]-(z.top-a.top))<=3,'lidDrop',ids[k]);
   }
   for(const [i,[id,ms]] of enter.entries()){
    const from=total(enter.slice(0,i));
    for(const dest of ['idle',...Object.keys(q.routes.enter)])for(const phase of [0,2060,7150]){
     const at=reset(phase),cut=at+from+ms/2,boundary=at+from+ms;
     const before=frame(cut);q.change(dest,cut);const after=frame(boundary-.01);
     check(before.every((v,j)=>v===after[j]),'interruptHold',[id,dest]);
     if(dest==='review'){
      check(q.currentPlan(boundary).clipAt===at+total(enter),'restart',id);
     }else{
      const seq=q.routes.cancel[id],finish=boundary+total(seq)+total(q.routes.enter[dest]||[]);
      check(q.pose(boundary).cel===seq[0][0]&&!q.pose(finish).cel&&q.pose(finish).n===dest,'cancel',[id,dest]);
     }
     inputs++;
    }
   }
   for(const [i,[id,ms]] of exit.entries()){
    const at=reset(320),wake=at+2900;
    q.change('idle',wake);const atCel=wake+total(exit.slice(0,i));
    check(q.pose(atCel).cel===id,'wake',id);
    q.change('review',atCel+ms/2);q.change('review',atCel+ms/2+1);
    const end=q.currentPlan(atCel+ms).clipAt;
    check(q.pose(end).n==='review'&&!q.pose(end).cel&&!frame(end,true).some(bright),'return',id);
   }
   return {phases,pairs,inputs,holds,entryMs:total(enter),wake:exit.length,profile,errors,issues};
  });
  console.log(JSON.stringify(result));
  if(Object.keys(result.errors).length)process.exitCode=1;
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
